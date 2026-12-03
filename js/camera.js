/* Virtual Camera Rig: Escala 16:9 (#stage), cámara rAF parabólica en #world, foco #visor, cursor #cur y tipeo real */
(function () {
  window.KL = window.KL || {};

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  class CameraRig {
    constructor(stageEl, worldEl, visorEl, cursorEl) {
      this.stage = stageEl;
      this.world = worldEl;
      this.visor = visorEl;
      this.cursor = cursorEl;
      this.stageScale = 1;
      this.cam = { x: 960, y: 540, s: 1 };
      this.speed = 1;
      this.reducedMotion = false;
      this.activeRunId = 0;
      this.skipMode = false;
      this.rafId = null;
      this.cancelFlight = null;

      this.fitStage = this.fitStage.bind(this);
      window.addEventListener('resize', this.fitStage);
      this.fitStage();
      this.applyCamImmediate(960, 540, 1);
    }

    fitStage() {
      const vw = window.innerWidth || 1920;
      const vh = window.innerHeight || 1080;
      this.stageScale = Math.min(vw / 1920, vh / 1080);
      this.stage.style.transform = `translate(-50%, -50%) scale(${this.stageScale.toFixed(6)})`;
    }

    prefersReducedMotion() {
      return Boolean(this.reducedMotion);
    }

    newRun() {
      this.activeRunId += 1;
      this.skipMode = false;
      return this.activeRunId;
    }

    isRunValid(runId) {
      return runId === this.activeRunId;
    }

    abortFlight() {
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.cancelFlight) {
        const cancel = this.cancelFlight;
        this.cancelFlight = null;
        cancel();
      }
    }

    finishAnimations() {
      this.skipMode = true;
      this.abortFlight();
    }

    applyCamImmediate(x, y, s) {
      const targetCenterY = 540;
      this.world.style.transform = `translate(${(960 - x * s).toFixed(2)}px, ${(targetCenterY - y * s).toFixed(2)}px) scale(${s.toFixed(5)})`;
      this.cam = { x, y, s };
      this.cursor.style.transform = `scale(${(1 / Math.max(0.5, s)).toFixed(3)})`;
    }

    sleep(ms, runId) {
      if (this.skipMode || this.prefersReducedMotion()) {
        return Promise.resolve(runId === undefined || this.isRunValid(runId));
      }
      const scaledMs = Math.max(16, ms / (this.speed || 1));
      return new Promise((resolve) => {
        const start = performance.now();
        const check = () => {
          if (runId !== undefined && !this.isRunValid(runId)) {
            resolve(false);
            return;
          }
          if (this.skipMode || performance.now() - start >= scaledMs) {
            resolve(true);
            return;
          }
          window.requestAnimationFrame(check);
        };
        window.requestAnimationFrame(check);
      });
    }

    /* Parabolic requestAnimationFrame camera transition (zoom-out -> pan -> zoom-in) */
    setCam(targetX, targetY, targetS, ms = 1550, runId, opts = {}) {
      this.abortFlight();

      if (this.skipMode || this.prefersReducedMotion() || ms <= 0) {
        this.applyCamImmediate(targetX, targetY, targetS);
        return Promise.resolve(runId === undefined || this.isRunValid(runId));
      }

      const startX = this.cam.x;
      const startY = this.cam.y;
      const startS = this.cam.s;
      const dist = Math.hypot(targetX - startX, targetY - startY);

      let dip = 0;
      if (dist > 1400) {
        dip = Math.min(startS, targetS) * (dist > 3200 ? 0.5 : 0.4);
      } else if (dist > 200) {
        dip = Math.min(startS, targetS) * 0.14;
      } else if (opts.forceZoomArc) {
        dip = Math.min(startS, targetS) * 0.1;
      }

      const effectiveMs = Math.max(260, ms / Math.sqrt(Math.max(0.5, this.speed || 1)));

      return new Promise((resolve) => {
        let settled = false;
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          this.rafId = null;
          this.cancelFlight = null;
          resolve(ok);
        };

        this.cancelFlight = () => finish(false);
        const startTime = performance.now();

        const step = (now) => {
          if (settled) return;
          if (runId !== undefined && !this.isRunValid(runId)) {
            finish(false);
            return;
          }
          if (this.skipMode) {
            this.applyCamImmediate(targetX, targetY, targetS);
            finish(true);
            return;
          }

          const p = Math.min(1, (now - startTime) / effectiveMs);
          const e = easeInOutCubic(p);
          const curS = Math.max(0.32, startS + (targetS - startS) * e - Math.sin(Math.PI * e) * dip);
          const curX = startX + (targetX - startX) * e;
          const curY = startY + (targetY - startY) * e;

          this.applyCamImmediate(curX, curY, curS);

          if (p >= 1) {
            this.applyCamImmediate(targetX, targetY, targetS);
            finish(true);
            return;
          }
          this.rafId = window.requestAnimationFrame(step);
        };

        this.rafId = window.requestAnimationFrame(step);
      });
    }

    moveToStation(stationIndex, ms = 1550, runId, forceZoomArc = false) {
      const wx = stationIndex * 2400;
      this.hideVisor();
      this.hideCursor();
      return this.setCam(wx + 960, 540, 1, ms, runId, { forceZoomArc });
    }

    /* Invariant coordinate calculation immune to mid-flight world transform */
    getBox(stationEl, targetEl) {
      const wx = Number(stationEl.dataset.wx || 0);
      if (!targetEl || targetEl === stationEl) {
        return { x: wx, y: 0, w: 1920, h: 1080 };
      }
      const stRect = stationEl.getBoundingClientRect();
      const elRect = targetEl.getBoundingClientRect();
      const totalScale = stRect.width / 1920;
      if (!totalScale) return { x: wx, y: 0, w: 1920, h: 1080 };

      return {
        x: wx + (elRect.left - stRect.left) / totalScale,
        y: (elRect.top - stRect.top) / totalScale,
        w: elRect.width / totalScale,
        h: elRect.height / totalScale,
      };
    }

    fitScale(box, preferredZoom = 1.45) {
      const maxSafeW = 1660 / (box.w + 56);
      const maxSafeH = 720 / (box.h + 56);
      return Math.max(0.88, Math.min(preferredZoom, maxSafeW, maxSafeH));
    }

    aim(stationEl, targetEl, opts = {}) {
      const {
        zoom = 1.45,
        pad = 12,
        cursor = false,
        ms = 1450,
        yBias = 28,
        runId,
        visor = true,
        forceZoomArc = false,
      } = opts;
      const box = this.getBox(stationEl, targetEl);
      if (!box) return Promise.resolve(false);

      if (visor) {
        this.visor.style.left = `${(box.x - pad).toFixed(1)}px`;
        this.visor.style.top = `${(box.y - pad).toFixed(1)}px`;
        this.visor.style.width = `${(box.w + pad * 2).toFixed(1)}px`;
        this.visor.style.height = `${(box.h + pad * 2).toFixed(1)}px`;
        this.visor.classList.add('is-on');
      } else {
        this.hideVisor();
      }

      if (cursor) {
        this.cursor.style.left = `${(box.x + box.w * 0.55).toFixed(1)}px`;
        this.cursor.style.top = `${(box.y + box.h * 0.55).toFixed(1)}px`;
        this.cursor.classList.add('is-on');
      }

      const s = this.fitScale(box, zoom);
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2 + yBias;
      return this.setCam(cx, cy, s, ms, runId, { forceZoomArc });
    }

    pulseTabZoom(stationEl, targetEl, opts = {}) {
      if (document.body.classList.contains('explore-mode')) {
        return Promise.resolve(false);
      }
      return this.aim(stationEl, targetEl || stationEl, {
        zoom: opts.zoom || 1.04,
        ms: opts.ms || 720,
        yBias: opts.yBias !== undefined ? opts.yBias : 14,
        visor: Boolean(opts.visor),
        forceZoomArc: true,
        runId: opts.runId !== undefined ? opts.runId : this.activeRunId,
      });
    }

    hideVisor() {
      this.visor.classList.remove('is-on');
    }

    hideCursor() {
      this.cursor.classList.remove('is-on');
    }

    spawnRipple(wx, wy) {
      if (this.skipMode) return;
      const rip = document.createElement('div');
      rip.className = 'rip';
      rip.style.left = `${wx}px`;
      rip.style.top = `${wy}px`;
      this.world.appendChild(rip);
      window.setTimeout(() => rip.remove(), 680);
    }

    async moveCursorTo(stationEl, targetEl, runId, opts = {}) {
      const { click = true, waitAfterMs = 360 } = opts;
      if (!this.isRunValid(runId) || !targetEl) return false;
      const box = this.getBox(stationEl, targetEl);
      if (!box) return false;

      const wx = box.x + Math.min(box.w * 0.52, 240);
      const wy = box.y + box.h * 0.56;
      this.cursor.style.left = `${wx.toFixed(1)}px`;
      this.cursor.style.top = `${wy.toFixed(1)}px`;
      this.cursor.classList.add('is-on');

      if (!(await this.sleep(820, runId))) return false;

      if (click) {
        this.spawnRipple(wx, wy);
        targetEl.style.transform = 'scale(0.95)';
        await this.sleep(200, runId);
        targetEl.style.transform = '';
        if (!(await this.sleep(waitAfterMs, runId))) return false;
      }
      return true;
    }

    async typeInto(inputEl, text, runId, charMs = 55) {
      if (!this.isRunValid(runId) || !inputEl) return false;
      inputEl.classList.add('fx');
      inputEl.value = '';
      if (this.skipMode || this.prefersReducedMotion()) {
        inputEl.value = text;
        return true;
      }
      for (const ch of text) {
        if (!this.isRunValid(runId)) return false;
        if (this.skipMode) {
          inputEl.value = text;
          return true;
        }
        inputEl.value += ch;
        await this.sleep(charMs, runId);
      }
      return true;
    }

    async backspaceInput(inputEl, runId, charMs = 30) {
      if (!this.isRunValid(runId) || !inputEl) return false;
      if (this.skipMode || this.prefersReducedMotion()) {
        inputEl.value = '';
        return true;
      }
      while (inputEl.value.length > 0) {
        if (!this.isRunValid(runId)) return false;
        if (this.skipMode) {
          inputEl.value = '';
          return true;
        }
        inputEl.value = inputEl.value.slice(0, -1);
        await this.sleep(charMs, runId);
      }
      return true;
    }
  }

  window.KL.CameraRig = CameraRig;
})();
