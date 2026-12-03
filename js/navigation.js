/* Navigation Controller: Máquina de estados unificada (sceneIndex, stepIndex) para Manual ←/→ y Auto-Play */
(function () {
  window.KL = window.KL || {};

  class NavigationController {
    constructor(opts) {
      this.scenes = opts.scenes || [];
      this.stations = opts.stations || [];
      this.camera = opts.camera;
      this.onBeforeScene = opts.onBeforeScene;
      this.onSceneChanged = opts.onSceneChanged;
      this.onStateChanged = opts.onStateChanged;
      this.onAutoProgress = opts.onAutoProgress;

      this.currentIndex = 0;
      this.currentStepIndex = 0;
      this.mode = 'manual'; // 'manual' | 'auto' | 'explore'
      this.prevPlayMode = 'manual';
      this.isPlaying = false;
      this.isBusy = false;
      this.phase = 'idle'; // 'flight' | 'choreo' | 'hold' | 'idle'
      this.speed = 1;
      this.holdElapsedMs = 0;
      this.choreoStart = 0;
      this.tickId = null;
      this.lastTick = 0;
    }

    getSceneSteps(scene) {
      if (scene && Array.isArray(scene.steps) && scene.steps.length > 0) {
        return scene.steps;
      }
      return [
        {
          label: (scene && scene.title) || '',
          run: scene && scene.onEnter,
        },
      ];
    }

    getHoldDurationMs(scene) {
      if (this.currentIndex === 0) {
        return 1500 / this.speed;
      }
      const steps = this.getSceneSteps(scene);
      const curStep = steps[this.currentStepIndex];
      if (curStep && curStep.holdMs) {
        return curStep.holdMs / this.speed;
      }
      if (this.currentStepIndex < steps.length - 1) {
        return 2900 / this.speed;
      }
      return 3600 / this.speed;
    }

    notifySceneAndStep() {
      const scene = this.scenes[this.currentIndex];
      const steps = this.getSceneSteps(scene);
      if (typeof this.onSceneChanged === 'function') {
        this.onSceneChanged(scene, this.currentIndex, this.currentStepIndex, steps);
      }
    }

    async goTo(index, opts = {}) {
      const clamped = Math.max(0, Math.min(this.scenes.length - 1, index));
      const prevScene = this.scenes[this.currentIndex];
      const prevStIdx = prevScene ? prevScene.stationIndex : -1;
      if (prevScene && clamped !== this.currentIndex && typeof prevScene.onExit === 'function') {
        prevScene.onExit();
      }

      const scene = this.scenes[clamped];
      const steps = this.getSceneSteps(scene);
      let targetStep = 0;
      if (opts.stepIndex === 'last') {
        targetStep = steps.length - 1;
      } else if (typeof opts.stepIndex === 'number') {
        targetStep = Math.max(0, Math.min(steps.length - 1, opts.stepIndex));
      }

      this.currentIndex = clamped;
      this.currentStepIndex = targetStep;
      this.holdElapsedMs = 0;
      this.lastTick = performance.now();

      const stIdx = scene.stationIndex;
      const stationEl = this.stations[stIdx];

      if (typeof this.onBeforeScene === 'function') {
        this.onBeforeScene(scene, clamped, targetStep);
      }

      const enteringNewStation = stIdx !== prevStIdx || Boolean(opts.initial);
      this.stations.forEach((st, i) => {
        st.classList.toggle('is-visible', i === stIdx);
        st.classList.remove('is-entering');
      });
      if (stationEl && enteringNewStation) {
        void stationEl.offsetWidth;
        stationEl.classList.add('is-entering');
      }

      const runId = this.camera.newRun();
      this.camera.speed = this.speed;
      this.isBusy = true;
      this.phase = 'flight';

      this.notifySceneAndStep();
      if (this.isPlaying && typeof this.onAutoProgress === 'function') {
        this.onAutoProgress(18, 'flight');
      }
      this.emitState();

      const sameSt = prevStIdx === stIdx && !opts.initial;
      const flightMs = opts.initial ? 0 : sameSt ? 900 : 1550;
      const ok = await this.camera.moveToStation(stIdx, flightMs, runId, sameSt);
      if (!ok || !this.camera.isRunValid(runId)) return;

      await this.runCurrentStep(stationEl, scene, runId, {
        fromSceneFlight: true,
        direction: opts.direction || 'direct',
      });
    }

    async goToStep(stepIndex, opts = {}) {
      const scene = this.scenes[this.currentIndex];
      if (!scene) return;
      const steps = this.getSceneSteps(scene);
      const clampedStep = Math.max(0, Math.min(steps.length - 1, stepIndex));
      const direction = opts.direction || (clampedStep >= this.currentStepIndex ? 'next' : 'prev');

      this.currentStepIndex = clampedStep;
      this.holdElapsedMs = 0;
      this.lastTick = performance.now();

      const stationEl = this.stations[scene.stationIndex];
      const runId = this.camera.newRun();
      this.camera.speed = this.speed;
      this.isBusy = true;

      this.notifySceneAndStep();
      this.emitState();

      await this.runCurrentStep(stationEl, scene, runId, {
        fromSceneFlight: false,
        direction,
      });
    }

    async runCurrentStep(stationEl, scene, runId, meta = {}) {
      this.phase = 'choreo';
      this.choreoStart = performance.now();
      this.emitState();

      const steps = this.getSceneSteps(scene);
      const stepObj = steps[this.currentStepIndex];

      try {
        if (stepObj && typeof stepObj.run === 'function') {
          await stepObj.run(stationEl, this.camera, runId, meta);
        }
      } catch (err) {
        console.error('Error during scene step:', err);
      } finally {
        if (this.camera.isRunValid(runId)) {
          this.isBusy = false;
          this.phase = this.isPlaying ? 'hold' : 'idle';
          this.holdElapsedMs = 0;
          this.lastTick = performance.now();
          this.emitState();
        }
      }
    }

    next() {
      if (this.mode === 'explore') {
        this.exitExplore();
      }
      const scene = this.scenes[this.currentIndex];
      const steps = this.getSceneSteps(scene);
      if (this.currentStepIndex < steps.length - 1) {
        this.goToStep(this.currentStepIndex + 1, { direction: 'next' });
      } else if (this.currentIndex < this.scenes.length - 1) {
        this.goTo(this.currentIndex + 1, { stepIndex: 0, direction: 'next' });
      } else if (this.isPlaying) {
        this.pause();
      }
    }

    prev() {
      if (this.mode === 'explore') {
        this.exitExplore();
      }
      if (this.currentStepIndex > 0) {
        this.goToStep(this.currentStepIndex - 1, { direction: 'prev' });
      } else if (this.currentIndex > 0) {
        this.goTo(this.currentIndex - 1, { stepIndex: 'last', direction: 'prev' });
      }
    }

    nextScene() {
      if (this.mode === 'explore') {
        this.exitExplore();
      }
      if (this.currentIndex < this.scenes.length - 1) {
        this.goTo(this.currentIndex + 1, { stepIndex: 0, direction: 'next' });
      } else if (this.isPlaying) {
        this.pause();
      }
    }

    prevScene() {
      if (this.mode === 'explore') {
        this.exitExplore();
      }
      if (this.currentIndex > 0) {
        this.goTo(this.currentIndex - 1, { stepIndex: 0, direction: 'prev' });
      }
    }

    startPresentation() {
      this.mode = 'auto';
      this.isPlaying = true;
      this.holdElapsedMs = 0;
      this.lastTick = performance.now();
      this.startLoop();
      this.emitState();
      this.goTo(1, { stepIndex: 0, direction: 'next' });
    }

    startAuto(fromStart = false) {
      this.mode = 'auto';
      this.isPlaying = true;
      this.holdElapsedMs = 0;
      this.lastTick = performance.now();
      if (!this.isBusy) {
        this.phase = 'hold';
      }
      this.startLoop();
      this.emitState();
      if (fromStart) {
        this.goTo(this.currentIndex === 0 ? 1 : 0, { stepIndex: 0, direction: 'next' });
      }
    }

    pause() {
      this.isPlaying = false;
      if (this.mode === 'auto') this.mode = 'manual';
      if (!this.isBusy) this.phase = 'idle';
      this.stopLoop();
      if (typeof this.onAutoProgress === 'function') {
        this.onAutoProgress(0, 'idle');
      }
      this.emitState();
    }

    togglePlayPause() {
      if (this.mode === 'explore') {
        this.exitExplore();
        return;
      }
      if (this.isPlaying) {
        this.pause();
      } else {
        this.startAuto(false);
      }
    }

    enterExplore() {
      if (this.mode !== 'explore') {
        this.prevPlayMode = this.isPlaying ? 'auto' : 'manual';
      }
      this.mode = 'explore';
      this.isPlaying = false;
      this.phase = 'idle';
      this.stopLoop();
      if (typeof this.onAutoProgress === 'function') {
        this.onAutoProgress(0, 'idle');
      }
      const runId = this.camera.newRun();
      this.isBusy = false;
      const stIdx = this.scenes[this.currentIndex].stationIndex;
      this.camera.moveToStation(stIdx, 900, runId, true);
      this.emitState();
    }

    exitExplore() {
      if (this.mode !== 'explore') return;
      const stIdx = this.scenes[this.currentIndex].stationIndex;
      const runId = this.camera.newRun();
      this.camera.moveToStation(stIdx, 900, runId, true);
      if (this.prevPlayMode === 'auto') {
        this.startAuto(false);
      } else {
        this.mode = 'manual';
        this.emitState();
      }
    }

    toggleExplore() {
      if (this.mode === 'explore') {
        this.exitExplore();
      } else {
        this.enterExplore();
      }
    }

    cycleSpeed() {
      const order = [1, 1.5, 2];
      const idx = order.indexOf(this.speed);
      this.setSpeed(order[(idx + 1) % order.length]);
    }

    setSpeed(mult) {
      this.speed = Number(mult) || 1;
      if (this.camera) {
        this.camera.speed = this.speed;
      }
      this.emitState();
    }

    startLoop() {
      this.stopLoop();
      this.tickId = window.setInterval(() => this.tick(), 60);
    }

    stopLoop() {
      if (this.tickId !== null) {
        window.clearInterval(this.tickId);
        this.tickId = null;
      }
    }

    tick() {
      if (!this.isPlaying || this.mode !== 'auto') return;
      const now = performance.now();
      const dt = now - this.lastTick;
      this.lastTick = now;

      const scene = this.scenes[this.currentIndex];
      if (!scene) return;

      const steps = this.getSceneSteps(scene);
      const curStep = steps[this.currentStepIndex];

      let pct = 0;
      if (this.phase === 'flight') {
        pct = 18;
      } else if (this.phase === 'choreo' || this.isBusy) {
        const choreoEl = Math.max(0, now - (this.choreoStart || now));
        const expected = (curStep && curStep.expectedChoreoMs) || scene.expectedChoreoMs || 2800;
        pct = 22 + 40 * Math.min(1, (choreoEl * this.speed) / expected);
      } else {
        this.holdElapsedMs += dt;
        const holdDur = this.getHoldDurationMs(scene);
        pct = 62 + 38 * Math.min(1, this.holdElapsedMs / holdDur);
        if (typeof this.onAutoProgress === 'function') {
          this.onAutoProgress(pct, this.phase);
        }
        if (this.holdElapsedMs >= holdDur) {
          this.next();
          return;
        }
      }

      if (typeof this.onAutoProgress === 'function') {
        this.onAutoProgress(pct, this.phase);
      }
    }

    emitState() {
      const scene = this.scenes[this.currentIndex];
      const steps = this.getSceneSteps(scene);
      const curStep = steps[this.currentStepIndex];
      if (typeof this.onStateChanged === 'function') {
        this.onStateChanged({
          index: this.currentIndex,
          total: this.scenes.length,
          stepIndex: this.currentStepIndex,
          stepCount: steps.length,
          stepLabel: (curStep && curStep.label) || '',
          mode: this.mode,
          isPlaying: this.isPlaying,
          phase: this.phase,
          speed: this.speed,
          scene,
        });
      }
    }
  }

  window.KL.NavigationController = NavigationController;
})();
