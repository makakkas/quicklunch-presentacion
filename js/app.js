/* Bootstrap de QUICKLUNCH — Experiencia Cinematográfica 1920x1080 Pulida */
(function () {
  window.KL = window.KL || {};

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const CHAPTERS = [
    { name: 'Inicio y Contexto', start: 0, count: 2 },
    { name: 'Arquitectura 4+1', start: 2, count: 2 },
    { name: 'Operación Cocina', start: 4, count: 8 },
    { name: 'Consolidado y Auditoría', start: 12, count: 5 },
    { name: 'Validación y Cierre', start: 17, count: 3 },
  ];

  async function initApp() {
    const data = await window.KL.loadProjectData();
    const sim = new window.KL.CocinaSimulator(data);

    const stageEl = document.getElementById('stage');
    const loadEl = document.getElementById('load');
    const worldEl = document.getElementById('world');
    const visorEl = document.getElementById('visor');
    const curEl = document.getElementById('cur');
    const topEl = document.getElementById('top');
    const capEye = document.getElementById('cap-eye');
    const capReq = document.getElementById('cap-req');
    const capStep = document.getElementById('cap-step');
    const capTitle = document.getElementById('cap-title');
    const capDesc = document.getElementById('cap-desc');
    const capAutoFill = document.getElementById('cap-auto-fill');
    const cntSteps = document.getElementById('cnt-steps');
    const cntNum = document.getElementById('cnt-num');

    const btnAuto = document.getElementById('hud-btn-auto');
    const btnSpeed = document.getElementById('hud-btn-speed');
    const btnExplore = document.getElementById('hud-btn-explore');
    const btnIndex = document.getElementById('hud-btn-index');
    const btnFull = document.getElementById('hud-btn-full');
    const btnPrev = document.getElementById('hud-btn-prev');
    const btnNext = document.getElementById('hud-btn-next');

    const modalIndex = document.getElementById('modal-index');
    const indexGrid = document.getElementById('index-grid');
    const modalExplore = document.getElementById('modal-explore');
    const exploreModalBody = document.getElementById('explore-modal-body');
    const modalDiagram = document.getElementById('modal-diagram');
    const diagModalTitle = document.getElementById('diag-modal-title');
    const diagModalBody = document.getElementById('diag-modal-body');
    const diagModalImg = document.getElementById('diag-modal-img');
    const btnToggleDiagZoom = document.getElementById('btn-toggle-diag-zoom');

    const state = {
      presentationDate: (data.meta && data.meta.defaultPresentationDate) || '2026-12-03',
    };

    const camera = new window.KL.CameraRig(stageEl, worldEl, visorEl, curEl);

    const ctx = {
      data,
      sim,
      state,
      camera,
      controller: null,
      openIndex,
      openExploreModal,
      openDiagramLightbox,
    };

    const part1 = window.KL.createStationsPart1(ctx);
    const part2 = window.KL.createStationsPart2(ctx);
    const stationDefs = [...part1.stations, ...part2.stations];
    const scenes = [...part1.scenesPart1, ...part2.scenesPart2];

    // Mount 16 physical stations along #world (spaced every 2400px)
    const stations = stationDefs.map((def, i) => {
      const st = document.createElement('section');
      st.className = 'station';
      st.style.left = `${i * 2400}px`;
      st.dataset.wx = String(i * 2400);
      def.render(st);
      worldEl.appendChild(st);
      return st;
    });

    // Build top 5-segment chapter progress bar
    topEl.innerHTML = CHAPTERS.map(
      (ch, idx) => `
      <button type="button" class="seg" style="--w:${ch.count};" data-chapter="${idx}">
        <div class="seg-track"><div class="seg-fill" data-seg-fill="${idx}"></div></div>
        <div class="seg-label">${esc(ch.name)}</div>
      </button>`
    ).join('');

    topEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const seg = e.target.closest('[data-chapter]');
      if (!seg) return;
      const ch = CHAPTERS[Number(seg.dataset.chapter)];
      if (ch) controller.goTo(ch.start);
    });

    /* Replay determinista del simulador cuando se salta directamente a escenas posteriores */
    function syncStateForScene(idx) {
      if (idx < 9) {
        sim.reset();
      } else if (idx >= 10) {
        sim.reset();
        sim.cambiarEstadoPedido(101, 'en_preparacion');
        sim.cambiarEstadoPedido(102, 'pendiente', 'Falta guarnición caliente');
      }
    }

    const controller = new window.KL.NavigationController({
      scenes,
      stations,
      camera,
      onBeforeScene(_scene, idx) {
        syncStateForScene(idx);
      },
      onSceneChanged(scene, idx, stepIdx = 0, steps = []) {
        document.body.classList.toggle('dark-scene', Boolean(scene.dark));
        document.body.classList.toggle('hide-cap', Boolean(scene.hideCap));
        capEye.textContent = scene.eye;
        if (scene.req) {
          capReq.textContent = scene.req;
          capReq.classList.remove('hidden');
        } else {
          capReq.classList.add('hidden');
        }

        const totalSteps = steps.length || 1;
        if (capStep) {
          if (totalSteps > 1) {
            capStep.textContent = `Paso ${stepIdx + 1} / ${totalSteps}`;
            capStep.classList.remove('hidden');
          } else {
            capStep.classList.add('hidden');
          }
        }

        if (cntSteps) {
          if (totalSteps > 1) {
            const curLabel = (steps[stepIdx] && steps[stepIdx].label) || '';
            cntSteps.innerHTML =
              steps
                .map(
                  (s, si) =>
                    `<button type="button" class="cnt-step-dot ${si === stepIdx ? 'is-active' : ''}" data-step-jump="${si}" title="${esc(s.label || `Paso ${si + 1}`)}">${si + 1}</button>`
                )
                .join('') + `<span class="cnt-step-name">${esc(curLabel)}</span>`;
            cntSteps.classList.remove('hidden');
          } else {
            cntSteps.innerHTML = '';
            cntSteps.classList.add('hidden');
          }
        }

        capTitle.textContent = scene.title;
        capDesc.textContent = scene.desc;
        cntNum.innerHTML = `${scene.id} <span>/ ${String(scenes.length).padStart(2, '0')}</span>`;

        CHAPTERS.forEach((ch, ci) => {
          const segBtn = topEl.querySelector(`[data-chapter="${ci}"]`);
          const fill = topEl.querySelector(`[data-seg-fill="${ci}"]`);
          const end = ch.start + ch.count - 1;
          let pct = 0;
          if (idx > end) pct = 100;
          else if (idx >= ch.start) {
            pct = ((idx - ch.start + (stepIdx + 1) / totalSteps) / ch.count) * 100;
          }
          fill.style.width = `${pct.toFixed(1)}%`;
          segBtn.classList.toggle('is-active', idx >= ch.start && idx <= end);
        });
      },
      onStateChanged(st) {
        document.body.classList.toggle('explore-mode', st.mode === 'explore');
        document.body.classList.toggle('is-auto-playing', st.isPlaying);
        if (!st.isPlaying && capAutoFill) {
          capAutoFill.style.width = '0%';
        }
        btnAuto.classList.toggle('is-active', st.isPlaying);
        btnAuto.textContent = st.isPlaying ? '⏸ Pausar' : '▶ Auto';
        if (btnSpeed) {
          btnSpeed.textContent = `${st.speed}x`;
          btnSpeed.classList.toggle('is-active', st.speed !== 1);
        }
        btnExplore.classList.toggle('is-active', st.mode === 'explore');
        btnExplore.textContent = st.mode === 'explore' ? '✓ Explorando' : 'Explorar';
        btnPrev.disabled = st.index === 0 && st.stepIndex === 0;
        btnNext.disabled = st.index === st.total - 1 && st.stepIndex === st.stepCount - 1;
        ['cc07', 'cc09', 'cc11', 'cc14', 'cc17'].forEach((k) => {
          if (state[k] && typeof state[k].syncPlayButton === 'function') {
            state[k].syncPlayButton(st.isPlaying);
          }
        });
      },
      onAutoProgress(pct) {
        if (capAutoFill) {
          capAutoFill.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
        }
      },
    });

    ctx.controller = controller;

    function openIndex() {
      indexGrid.innerHTML = scenes
        .map(
          (s, i) => `
          <button type="button" class="index-item ${i === controller.currentIndex ? 'is-active' : ''}" data-jump="${i}">
            <span class="index-num">${s.id}</span>
            <div>
              <div style="font-weight:800;font-size:16px;color:var(--ink);">${esc(s.title)}</div>
              <div style="font-size:13px;color:var(--ink-muted);">${esc(s.eye)}</div>
            </div>
          </button>`
        )
        .join('');
      modalIndex.classList.remove('hidden');
    }

    function openDiagramLightbox(src, title = 'Diagrama 4+1') {
      if (!modalDiagram || !diagModalImg) return;
      diagModalImg.src = src;
      if (diagModalTitle) diagModalTitle.textContent = title;
      if (diagModalBody) diagModalBody.classList.remove('is-zoomed');
      if (btnToggleDiagZoom) btnToggleDiagZoom.textContent = 'Zoom 165%';
      modalDiagram.classList.remove('hidden');
    }

    function openExploreModal(tab = 'code') {
      controller.enterExplore();
      modalExplore.classList.remove('hidden');
      renderExploreModalTab(tab);
    }

    function renderExploreModalTab(tab) {
      modalExplore.querySelectorAll('[data-exp-tab]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.expTab === tab);
      });
      exploreModalBody.classList.remove('tab-zoom-swap');
      void exploreModalBody.offsetWidth;
      exploreModalBody.classList.add('tab-zoom-swap');

      if (tab === 'code') {
        const files = Object.keys(data.sourceFiles || {});
        exploreModalBody.innerHTML = `
          <div style="height:680px;display:flex;flex-direction:column;">
            <div id="exp-cinema-host" style="flex:1;min-height:0;display:flex;flex-direction:column;"></div>
          </div>`;
        new window.KL.CodeCinema(exploreModalBody.querySelector('#exp-cinema-host'), {
          fontSize: 18,
          defaultFile: files[0],
          stops: [
            { label: 'services.py', file: 'Cocinaapp/services.py', lines: [[1, 72]], scrollTo: 1, explain: 'Reglas de negocio y consultas ORM del Módulo C.' },
            { label: 'views.py', file: 'Cocinaapp/views.py', lines: [[1, 158]], scrollTo: 1, explain: 'Vistas HTTP, validaciones y mensajes.' },
            { label: 'models.py', file: 'Cocinaapp/models.py', lines: [[1, 103]], scrollTo: 1, explain: 'Modelos relacionales y restricciones.' },
            { label: 'tests.py', file: 'Cocinaapp/tests.py', lines: [[1, 311]], scrollTo: 1, explain: 'Suite de 9 pruebas automatizadas.' },
          ],
        });
      } else {
        exploreModalBody.innerHTML = `
          <p style="font-size:16px;color:var(--ink-soft);margin-bottom:16px;">
            Capturas reales renderizadas ejecutando el proyecto original <code>QuickLunch v1.0-EV3</code> en Django 5.2.19:
          </p>
          <div class="shots-grid">
            ${(data.screenshots || [])
              .map(
                (s) => `
              <div class="shot-card">
                <img src="${s.file}" alt="${esc(s.title)}" loading="lazy" />
                <div class="shot-card-meta">
                  <strong style="display:block;font-size:15px;">${esc(s.title)}</strong>
                  <span style="font-size:13.5px;color:var(--ink-muted);">${esc(s.caption)}</span>
                </div>
              </div>`
              )
              .join('')}
          </div>`;
      }
    }

    // Bind HUD Controls
    btnPrev.addEventListener('click', (e) => { e.stopPropagation(); controller.prev(); });
    btnNext.addEventListener('click', (e) => { e.stopPropagation(); controller.next(); });
    if (cntSteps) {
      cntSteps.addEventListener('click', (e) => {
        e.stopPropagation();
        const dot = e.target.closest('[data-step-jump]');
        if (dot) controller.goToStep(Number(dot.dataset.stepJump));
      });
    }
    btnAuto.addEventListener('click', (e) => { e.stopPropagation(); controller.togglePlayPause(); });
    if (btnSpeed) {
      btnSpeed.addEventListener('click', (e) => { e.stopPropagation(); controller.cycleSpeed(); });
    }
    btnExplore.addEventListener('click', (e) => { e.stopPropagation(); controller.toggleExplore(); });
    btnIndex.addEventListener('click', (e) => { e.stopPropagation(); openIndex(); });

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
    btnFull.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });

    // Click on stage advances (when not in Explore mode and not clicking interactive elements)
    stageEl.addEventListener('click', (e) => {
      if (controller.mode === 'explore') return;
      if (e.target.closest('button, a, input, select, .cons-step, #hud')) return;
      controller.next();
    });

    // Explore mode: drag-to-pan and wheel-to-zoom (just like Presentacion-27-pi)
    let dragStart = null;
    stageEl.addEventListener('mousedown', (e) => {
      if (controller.mode !== 'explore') return;
      if (e.target.closest('button, input, select, a, .dev-viewport, .code-cinema-body, .clean-table-wrap')) return;
      dragStart = [e.clientX, e.clientY];
      document.body.classList.add('is-dragging');
    });
    window.addEventListener('mouseup', () => {
      dragStart = null;
      document.body.classList.remove('is-dragging');
    });
    window.addEventListener('mousemove', (e) => {
      if (controller.mode !== 'explore' || !dragStart) return;
      const k = camera.stageScale || 1;
      const nx = camera.cam.x - (e.clientX - dragStart[0]) / k / camera.cam.s;
      const ny = camera.cam.y - (e.clientY - dragStart[1]) / k / camera.cam.s;
      camera.setCam(nx, ny, camera.cam.s, 0);
      dragStart = [e.clientX, e.clientY];
    });
    stageEl.addEventListener(
      'wheel',
      (e) => {
        if (controller.mode !== 'explore') return;
        if (e.target.closest('.dev-viewport, .code-cinema-body, .clean-table-wrap, .cons-list')) return;
        e.preventDefault();
        const nextS = Math.max(0.45, Math.min(2.4, camera.cam.s * Math.exp(-e.deltaY * 0.0014)));
        camera.setCam(camera.cam.x, camera.cam.y, nextS, 0);
      },
      { passive: false }
    );

    // Modals
    document.getElementById('btn-close-index').addEventListener('click', () => modalIndex.classList.add('hidden'));
    modalIndex.addEventListener('click', (e) => {
      if (e.target === modalIndex) modalIndex.classList.add('hidden');
      const item = e.target.closest('[data-jump]');
      if (item) {
        modalIndex.classList.add('hidden');
        controller.goTo(Number(item.dataset.jump));
      }
    });

    document.getElementById('btn-close-explore').addEventListener('click', () => {
      modalExplore.classList.add('hidden');
      controller.exitExplore();
    });
    modalExplore.addEventListener('click', (e) => {
      if (e.target === modalExplore) {
        modalExplore.classList.add('hidden');
        controller.exitExplore();
      }
      const tab = e.target.closest('[data-exp-tab]');
      if (tab) renderExploreModalTab(tab.dataset.expTab);
    });

    if (modalDiagram) {
      document.getElementById('btn-close-diagram').addEventListener('click', () => modalDiagram.classList.add('hidden'));
      btnToggleDiagZoom.addEventListener('click', () => {
        const z = diagModalBody.classList.toggle('is-zoomed');
        btnToggleDiagZoom.textContent = z ? 'Ajustar a pantalla' : 'Zoom 165%';
      });
      modalDiagram.addEventListener('click', (e) => {
        if (e.target === modalDiagram) modalDiagram.classList.add('hidden');
      });
    }

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.shiftKey) controller.nextScene();
        else controller.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (e.shiftKey) controller.prevScene();
        else controller.prev();
      } else if (e.key === ' ') {
        e.preventDefault();
        controller.togglePlayPause();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        controller.togglePlayPause();
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (controller.isPlaying) controller.pause();
        else controller.startAuto(false);
      } else if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        controller.toggleExplore();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        openIndex();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        if (modalDiagram && !modalDiagram.classList.contains('hidden')) {
          modalDiagram.classList.add('hidden');
        } else if (!modalIndex.classList.contains('hidden')) {
          modalIndex.classList.add('hidden');
        } else if (!modalExplore.classList.contains('hidden')) {
          modalExplore.classList.add('hidden');
          controller.exitExplore();
        } else if (controller.mode === 'explore') {
          controller.exitExplore();
        } else if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      }
    });

    // Wait briefly for display fonts, fade out curtain, start Scene 01
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => window.setTimeout(r, 600)),
      ]);
    }
    controller.goTo(0, { initial: true });
    if (loadEl) {
      loadEl.style.opacity = '0';
      window.setTimeout(() => loadEl.remove(), 600);
    }
  }

  document.addEventListener('DOMContentLoaded', initApp);
})();
