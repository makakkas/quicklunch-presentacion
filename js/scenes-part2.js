/* Estaciones 8..15 y Escenas 11..20 */
(function () {
  window.KL = window.KL || {};

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function triggerTabSwap(node) {
    if (!node) return;
    node.classList.remove('tab-zoom-swap');
    void node.offsetWidth;
    node.classList.add('tab-zoom-swap');
  }

  window.KL.createStationsPart2 = function (ctx) {
    const data = ctx.data;
    const sim = ctx.sim;

    const stations = [
      /* STATION 8: ESCENA ESTRELLA — CONSOLIDADO DE COCINA */
      {
        render(el) {
          let curDate = '2026-11-22';
          let curStage = 4;
          let counterTimer = null;

          el.innerHTML = `
            <div class="panel panel--cap-clear">
              <div class="rise">
                <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;">
                  <div>
                    <div class="eye">ESCENA ESTRELLA · AGREGACIÓN ORM</div>
                    <h2 style="margin-bottom:4px;">Consolidado de <span>Cocina</span></h2>
                  </div>
                  <div style="display:flex;align-items:center;gap:12px;">
                    <span class="pill-badge pill-sim">Cálculo dinámico JS sobre project-data.json</span>
                    <select id="s13-date" class="btn-editorial" style="padding:10px 16px;">
                      <option value="2026-11-22" selected>22/11/2026 (base.sql · 10 porciones)</option>
                      <option value="2026-11-23">23/11/2026 (base.sql · 3 porciones)</option>
                      <option value="2026-12-03">03/12/2026 (demo día 1 · 20 porciones)</option>
                      <option value="2026-12-04">04/12/2026 (demo día 2 · 9 porciones)</option>
                      <option value="2026-11-30">30/11/2026 (sin pedidos)</option>
                    </select>
                  </div>
                </div>

                <div class="cons-flow-bar" id="s13-steps">
                  <div class="cons-step" data-st="0"><span>PASO 1</span><strong>Pedidos del día</strong></div>
                  <div class="cons-step" data-st="1"><span>PASO 2</span><strong>Excluye cancelados</strong></div>
                  <div class="cons-step" data-st="2"><span>PASO 3</span><strong>Extrae DetallePedido</strong></div>
                  <div class="cons-step" data-st="3"><span>PASO 4</span><strong>Agrupa &amp; SUM()</strong></div>
                  <div class="cons-step is-active" data-st="4"><span>PASO 5</span><strong>Consolidado Final</strong></div>
                </div>

                <div class="cons-arena">
                  <div class="cons-box">
                    <div class="cons-box-head">
                      <h3>Origen: Pedidos registrados</h3>
                      <span id="s13-left-sub" style="color:var(--ink-muted);font-weight:700;"></span>
                    </div>
                    <div class="cons-list" id="s13-orders-list"></div>
                  </div>
                  <div class="cons-box">
                    <div class="cons-box-head">
                      <h3>Salida: Porciones por producto</h3>
                      <span id="s13-right-sub" style="color:var(--accent);font-weight:700;"></span>
                    </div>
                    <div class="cons-list" id="s13-prod-list"></div>
                    <div class="cons-total-banner">
                      <span>TOTAL DE PORCIONES A PREPARAR</span>
                      <strong id="s13-total-num">0</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>`;

          function paint(animateBars = true, animateSwap = false) {
            const allDay = sim.getAllOrdersForDate(curDate);
            const cancelledCount = allDay.filter((o) => o.estado === 'cancelado').length;
            const confirmedCount = allDay.length - cancelledCount;
            const { items, totalPorciones } = sim.getConsolidado(curDate);
            const maxVal = items.reduce((m, x) => Math.max(m, x.total), 1);

            el.querySelectorAll('[data-st]').forEach((s) => {
              s.classList.toggle('is-active', Number(s.dataset.st) === curStage);
            });

            el.querySelector('#s13-left-sub').textContent = `${confirmedCount} confirmados · ${cancelledCount} cancelados`;
            el.querySelector('#s13-right-sub').textContent = `${items.length} productos`;

            const totalEl = el.querySelector('#s13-total-num');
            if (counterTimer !== null) {
              window.clearInterval(counterTimer);
              counterTimer = null;
            }
            if (!animateBars || ctx.camera.skipMode) {
              totalEl.textContent = String(totalPorciones);
            } else {
              let n = 0;
              const step = Math.max(1, Math.ceil(totalPorciones / 10));
              const activeRun = ctx.camera.activeRunId;
              counterTimer = window.setInterval(() => {
                if (!ctx.camera.isRunValid(activeRun)) {
                  window.clearInterval(counterTimer);
                  counterTimer = null;
                  return;
                }
                n = Math.min(totalPorciones, n + step);
                totalEl.textContent = String(n);
                if (n >= totalPorciones) {
                  window.clearInterval(counterTimer);
                  counterTimer = null;
                }
              }, 45);
            }

            const leftList = el.querySelector('#s13-orders-list');
            const visibleOrders = curStage >= 2 ? allDay.filter((o) => o.estado === 'confirmado') : allDay;
            leftList.innerHTML = visibleOrders.length
              ? visibleOrders
                  .map(
                    (o) => `
                  <div class="cons-item ${o.estado === 'cancelado' && curStage >= 1 ? 'is-cancelled' : ''}">
                    <div>
                      <strong>#${o.id}</strong> · ${esc(o.trabajador_nombre)}
                      <div style="font-size:14.5px;color:var(--ink-soft);">
                        ${o.detalles.map((d) => `${esc(d.producto_nombre)} × ${d.cantidad}`).join(' + ')}
                      </div>
                    </div>
                    <span class="pill-badge ${o.estado === 'confirmado' ? 'pill-ok' : 'pill-warn'}">${
                      o.estado === 'cancelado' && curStage >= 1 ? 'EXCLUIDO (RN04)' : o.estado
                    }</span>
                  </div>`
                  )
                  .join('')
              : `<div style="padding:36px;text-align:center;color:var(--ink-muted);font-size:18px;">Sin pedidos registrados en ${window.KL.formatDateCL(curDate)}.</div>`;

            const rightList = el.querySelector('#s13-prod-list');
            rightList.innerHTML = items.length
              ? items
                  .map((it) => {
                    const pct = Math.round((it.total / maxVal) * 100);
                    return `
                      <div class="cons-bar-row">
                        <div class="cons-bar-fill" data-target-pct="${pct}%" style="width:${animateBars ? '0%' : pct + '%'};"></div>
                        <strong>${esc(it.producto__nombre)}</strong>
                        <span style="font-family:var(--font-display);font-size:26px;font-weight:800;color:var(--accent);">${it.total}</span>
                      </div>`;
                  })
                  .join('')
              : `<div style="padding:36px;text-align:center;color:var(--ink-muted);font-size:18px;">No hay pedidos confirmados para esta fecha.</div>`;

            if (animateBars) {
              window.requestAnimationFrame(() => {
                rightList.querySelectorAll('.cons-bar-fill').forEach((bar) => {
                  bar.style.width = bar.dataset.targetPct;
                });
              });
            }
            if (animateSwap) {
              triggerTabSwap(leftList);
              triggerTabSwap(rightList);
            }
          }

          el.querySelector('#s13-date').addEventListener('change', (e) => {
            e.stopPropagation();
            if (ctx.controller && ctx.controller.currentIndex === 12 && e.target.value === '2026-12-03') {
              ctx.controller.goToStep(5);
              return;
            }
            curDate = e.target.value;
            paint(true, true);
            ctx.camera.pulseTabZoom(el, el.querySelector('.cons-arena'), { zoom: 1.04 });
          });
          el.querySelectorAll('[data-st]').forEach((s) => {
            s.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 12) {
                ctx.controller.goToStep(Number(s.dataset.st));
                return;
              }
              curStage = Number(s.dataset.st);
              paint(false, true);
              ctx.camera.pulseTabZoom(el, el.querySelector('.cons-arena'), { zoom: 1.04 });
            });
          });
          paint(false, false);
          ctx.state.s13SetState = ({ date = '2026-11-22', stage = 4, anim = false } = {}) => {
            curDate = date;
            const sel = el.querySelector('#s13-date');
            if (sel) sel.value = curDate;
            curStage = stage;
            paint(anim, true);
          };
          ctx.state.s13SetStage = (st, anim = false) => {
            curStage = st;
            paint(anim, true);
          };
        },
      },

      /* STATION 9: CODE CINEMA #4 — OBTENER_CONSOLIDADO + CONSOLIDADO.HTML */
      {
        render(el) {
          el.innerHTML = `<div class="code-stage" id="cc-14"></div>`;
          ctx.state.cc14 = new window.KL.CodeCinema(el.querySelector('#cc-14'), {
            fontSize: 22,
            onSelectStop: (k) => ctx.controller && ctx.controller.goToStep(k),
            onPrev: () => ctx.controller && ctx.controller.prev(),
            onNext: () => ctx.controller && ctx.controller.next(),
            onTogglePlay: () => ctx.controller && ctx.controller.togglePlayPause(),
            stops: [
              {
                label: 'obtener_consolidado()',
                file: 'Cocinaapp/services.py',
                lines: [[25, 27]],
                scrollTo: 25,
                explain: '<strong>ORM Sum:</strong> filtra pedido__fecha_servicio=fecha y pedido__estado="confirmado", agrupa por ("producto_id", "producto__nombre") y suma cantidad.',
              },
              {
                label: 'consolidado_cocina()',
                file: 'Cocinaapp/views.py',
                lines: [[57, 67]],
                scrollTo: 57,
                explain: '<strong>Vista:</strong> suma total_porciones y pasa productos, fecha y total_porciones a consolidado.html.',
              },
              {
                label: 'consolidado.html',
                file: 'Cocinaapp/templates/Cocinaapp/consolidado.html',
                lines: [[102, 137]],
                scrollTo: 102,
                explain: '<strong>Template:</strong> renderiza tabla limpia de porciones o el estado vacío si no hay confirmados.',
              },
            ],
          });
        },
      },

      /* STATION 10: VENTANA REAL DE /cocina/consolidado/ */
      {
        render(el) {
          const { items, totalPorciones } = sim.getConsolidado('2026-11-22');
          let showingPng = false;

          function paint() {
            el.innerHTML = `
              <div class="dev-stage">
                <div class="dev">
                  <div class="dev-bar">
                    <div class="dev-dots">
                      <i style="background:#ff6159;"></i><i style="background:#ffbd2e;"></i><i style="background:#28c840;"></i>
                    </div>
                    <div class="dev-url">localhost:8000/cocina/consolidado/?fecha=2026-11-22</div>
                    <div class="dev-tools">
                      <button type="button" class="dev-toggle-btn" data-shot-toggle>${showingPng ? 'Volver a réplica viva' : 'Ver captura Django PNG'}</button>
                    </div>
                  </div>
                  <div class="dev-viewport">
                    <div class="ql-app">
                      <aside class="sidebar">
                        <div class="logo">Quick<span>Lunch</span></div>
                        <p class="sidebar-description">Panel de operaciones</p>
                        <h3>Gestión de cocina</h3>
                        <a href="#p" onclick="return false;">Pedidos</a>
                        <a href="#c" class="active" onclick="return false;">Consolidado</a>
                        <a href="#h" onclick="return false;">Historial</a>
                      </aside>
                      <main class="main-content">
                        <header class="topbar">
                          <div>
                            <h1>Consolidado de Cocina</h1>
                            <p>Totales de porciones calculados desde la base de datos para pedidos confirmados.</p>
                          </div>
                          <div class="topbar-actions"><div class="user-badge">Cocina | cocina_demo1</div></div>
                        </header>
                        <section class="stats-grid stats-grid-3" data-ql="cons-stats">
                          <article class="stat-card"><h3>Productos a preparar</h3><div class="number">${items.length}</div><p class="description">Productos diferentes confirmados</p></article>
                          <article class="stat-card" data-ql="cons-total"><h3>Total de porciones</h3><div class="number" style="color:#ea580c;">${totalPorciones}</div><p class="description">Suma total excluyendo cancelados</p></article>
                          <article class="stat-card"><h3>Fecha consultada</h3><div class="number">22/11/2026</div><p class="description">Fecha de servicio (2026-11-22)</p></article>
                        </section>
                        <section class="table-panel" data-ql="cons-table">
                          <div class="table-header"><h2>Productos y cantidades totales</h2><span class="table-subtitle">Agrupación ORM (Sum) sobre pedidos confirmados.</span></div>
                          <table>
                            <thead><tr><th>Producto</th><th>Total de porciones</th></tr></thead>
                            <tbody>
                              ${items.map((it) => `<tr><td><strong>${esc(it.producto__nombre)}</strong></td><td><span class="order-id">${it.total}</span></td></tr>`).join('')}
                            </tbody>
                          </table>
                        </section>
                      </main>
                    </div>
                    <div class="dev-shot-layer ${showingPng ? 'is-open' : ''}" data-shot-layer>
                      <img src="./assets/screenshots/consolidado-22-11-2026.png" alt="Captura real /cocina/consolidado/?fecha=2026-11-22" />
                    </div>
                  </div>
                </div>
              </div>`;

            el.querySelector('[data-shot-toggle]').addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 14) {
                ctx.controller.goToStep(showingPng ? 0 : 2);
                return;
              }
              setPng(!showingPng);
            });
          }

          function setPng(open) {
            showingPng = Boolean(open);
            const btn = el.querySelector('[data-shot-toggle]');
            if (btn) btn.textContent = showingPng ? 'Volver a réplica viva' : 'Ver captura Django PNG';
            const layer = el.querySelector('[data-shot-layer]');
            if (layer) layer.classList.toggle('is-open', showingPng);
          }

          paint();
          ctx.state.s15SetPng = setPng;
        },
      },

      /* STATION 11: VENTANA REAL DE /cocina/historial/ */
      {
        render(el) {
          let activeShot = '';

          function setShot(mode = '') {
            activeShot = mode || '';
            const layer = el.querySelector('[data-shot-layer]');
            const imgEl = el.querySelector('[data-shot-img]');
            if (imgEl && activeShot) {
              imgEl.src =
                activeShot === 'ped'
                  ? './assets/screenshots/historial-pedido.png'
                  : './assets/screenshots/historial-operaciones.png';
            }
            if (layer) layer.classList.toggle('is-open', Boolean(activeShot));
            const opBtn = el.querySelector('[data-shot="op"]');
            const pedBtn = el.querySelector('[data-shot="ped"]');
            if (opBtn) opBtn.textContent = activeShot === 'op' ? 'Volver a vista viva' : 'Captura Bitácora PNG';
            if (pedBtn) pedBtn.textContent = activeShot === 'ped' ? 'Volver a vista viva' : 'Captura Pedido #5 PNG';
          }

          function paint() {
            const { cambios, generales } = sim.getGeneralLogs();
            el.innerHTML = `
              <div class="dev-stage">
                <div class="dev">
                  <div class="dev-bar">
                    <div class="dev-dots">
                      <i style="background:#ff6159;"></i><i style="background:#ffbd2e;"></i><i style="background:#28c840;"></i>
                    </div>
                    <div class="dev-url">localhost:8000/cocina/historial/</div>
                    <div class="dev-tools">
                      <button type="button" class="dev-toggle-btn" data-shot="op">${activeShot === 'op' ? 'Volver a vista viva' : 'Captura Bitácora PNG'}</button>
                      <button type="button" class="dev-toggle-btn" data-shot="ped">${activeShot === 'ped' ? 'Volver a vista viva' : 'Captura Pedido #5 PNG'}</button>
                    </div>
                  </div>
                  <div class="dev-viewport">
                    <div class="ql-app">
                      <aside class="sidebar">
                        <div class="logo">Quick<span>Lunch</span></div>
                        <p class="sidebar-description">Panel de operaciones</p>
                        <h3>Gestión de cocina</h3>
                        <a href="#p" onclick="return false;">Pedidos</a>
                        <a href="#c" onclick="return false;">Consolidado</a>
                        <a href="#h" class="active" onclick="return false;">Historial</a>
                      </aside>
                      <main class="main-content">
                        <header class="topbar">
                          <div>
                            <h1>Historial y Bitácora de Operaciones</h1>
                            <p>Trazabilidad de cambios de preparación e inicios de sesión sin contraseñas.</p>
                          </div>
                          <div class="topbar-actions"><div class="user-badge">Cocina | cocina_demo1</div></div>
                        </header>
                        <section class="table-panel" data-ql="hist-table">
                          <div class="table-header"><h2>Historial de estados (EstadoPreparacion)</h2><span class="table-subtitle">Refleja cambios iniciales y simulados</span></div>
                          <table>
                            <thead><tr><th>Pedido</th><th>Transición</th><th>Responsable</th><th>Justificación</th></tr></thead>
                            <tbody>
                              ${cambios
                                .slice(0, 5)
                                .map(
                                  (c) => `
                                <tr>
                                  <td><span class="order-id">#${c.pedido_id}</span> ${c.simulated ? '<span class="status status-pendiente">Simulado</span>' : ''}</td>
                                  <td>${window.KL.estadoLabel(c.estado_anterior)} → <strong>${window.KL.estadoLabel(c.estado_nuevo)}</strong> ${c.justificacion ? '<span class="status status-retroceso">Retroceso</span>' : ''}</td>
                                  <td><strong>${esc(c.usuario)}</strong></td>
                                  <td>${c.justificacion ? esc(c.justificacion) : '—'}</td>
                                </tr>`
                                )
                                .join('')}
                            </tbody>
                          </table>
                        </section>
                        <section class="table-panel">
                          <div class="table-header"><h2>Bitácora general (Cocinaapp_historial)</h2><span class="table-subtitle">Solo login exitoso y cambios de estado</span></div>
                          <table>
                            <thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Entidad</th><th>Acción</th></tr></thead>
                            <tbody>
                              ${generales
                                .slice(0, 4)
                                .map(
                                  (g) => `<tr><td>${esc(g.fecha_hora)}</td><td><strong>${esc(g.usuario)}</strong></td><td>${esc(g.entidad)}</td><td>${esc(g.accion)}</td></tr>`
                                )
                                .join('')}
                            </tbody>
                          </table>
                        </section>
                      </main>
                    </div>
                    <div class="dev-shot-layer ${activeShot ? 'is-open' : ''}" data-shot-layer>
                      <img data-shot-img src="${
                        activeShot === 'ped'
                          ? './assets/screenshots/historial-pedido.png'
                          : './assets/screenshots/historial-operaciones.png'
                      }" alt="Captura historial" />
                    </div>
                  </div>
                </div>
              </div>`;

            el.querySelectorAll('[data-shot]').forEach((b) => {
              b.addEventListener('click', (e) => {
                e.stopPropagation();
                const nextMode = activeShot === b.dataset.shot ? '' : b.dataset.shot;
                if (ctx.controller && ctx.controller.currentIndex === 15) {
                  const shotStepMap = { '': 0, op: 1, ped: 2 };
                  ctx.controller.goToStep(shotStepMap[nextMode] || 0);
                  return;
                }
                setShot(nextMode);
              });
            });
          }

          paint();
          ctx.state.s16SetShot = setShot;
          ctx.state.s16Refresh = () => {
            activeShot = '';
            paint();
          };
        },
      },

      /* STATION 12: CODE CINEMA #5 — INMUTABILIDAD ORM Y LOGINREGISTRADO */
      {
        render(el) {
          el.innerHTML = `<div class="code-stage" id="cc-17"></div>`;
          ctx.state.cc17 = new window.KL.CodeCinema(el.querySelector('#cc-17'), {
            fontSize: 21,
            onSelectStop: (k) => ctx.controller && ctx.controller.goToStep(k),
            onPrev: () => ctx.controller && ctx.controller.prev(),
            onNext: () => ctx.controller && ctx.controller.next(),
            onTogglePlay: () => ctx.controller && ctx.controller.togglePlayPause(),
            stops: [
              {
                label: 'models.py (inmutable)',
                file: 'Cocinaapp/models.py',
                lines: [[68, 103]],
                scrollTo: 76,
                explain: '<strong>Inmutabilidad ORM:</strong> si self.pk existe, save() y delete() lanzan ValidationError. <em>Límite honesto (§13):</em> aplica en ORM/Admin, no ante SQL directo.',
              },
              {
                label: 'admin.py (solo lectura)',
                file: 'Cocinaapp/admin.py',
                lines: [[5, 20]],
                scrollTo: 5,
                explain: '<strong>HistorialSoloLectura:</strong> desactiva add/change/delete en Django Admin para EstadoPreparacion e Historial.',
              },
              {
                label: 'LoginRegistrado',
                file: 'Cocinaapp/views.py',
                lines: [[148, 158]],
                scrollTo: 148,
                explain: '<strong>Alcance real RN08:</strong> registra inicio de sesión exitoso sin contraseñas. No registra intentos fallidos ni cierre de sesión (LogoutView estándar).',
              },
            ],
          });
        },
      },

      /* STATION 13: MATRIZ DE REQUERIMIENTOS Y AUDITORÍA */
      {
        render(el) {
          el.innerHTML = `
            <div class="panel panel--cap-clear">
              <div class="rise">
                <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;">
                  <div>
                    <div class="eye">REQUERIMIENTOS Y AUDITORÍA REAL</div>
                    <h2 style="margin-bottom:4px;">Trazabilidad verificada</h2>
                  </div>
                  <div style="display:flex;gap:10px;">
                    <button type="button" class="btn-editorial is-active" data-m18="rf">RF-C01..08 (8)</button>
                    <button type="button" class="btn-editorial" data-m18="rn">Reglas RN01..12 (12)</button>
                    <button type="button" class="btn-editorial" data-m18="disc">Auditoría (4 diferencias)</button>
                  </div>
                </div>
                <div class="clean-table-wrap" id="s18-table-mount"></div>
              </div>
            </div>`;

          const mount = el.querySelector('#s18-table-mount');
          function badge(st) {
            if (st === 'Implementado') return `<span class="pill-badge pill-ok">${esc(st)}</span>`;
            if (st === 'Parcialmente implementado') return `<span class="pill-badge pill-warn">${esc(st)}</span>`;
            return `<span class="pill-badge pill-info">${esc(st)}</span>`;
          }

          function paint(tab, animateZoom = false) {
            el.querySelectorAll('[data-m18]').forEach((b) => b.classList.toggle('is-active', b.dataset.m18 === tab));
            if (tab === 'rf') {
              mount.innerHTML = `<table class="ed-table"><thead><tr><th>Código</th><th>Comportamiento esperado</th><th>Ubicación en código</th><th>Estado</th></tr></thead><tbody>${data.requirements
                .map(
                  (r) =>
                    `<tr><td><strong>${r.code}</strong></td><td>${esc(r.description)}</td><td style="font-family:var(--font-mono);font-size:15px;">${esc(r.location)}</td><td>${badge(r.status)}</td></tr>`
                )
                .join('')}</tbody></table>`;
            } else if (tab === 'rn') {
              mount.innerHTML = `<table class="ed-table"><thead><tr><th>Regla</th><th>Contenido</th><th>Análisis Módulo C</th><th>Estado</th></tr></thead><tbody>${data.businessRules
                .map(
                  (rn) =>
                    `<tr><td><strong>${rn.code}</strong></td><td>${esc(rn.summary)}</td><td>${esc(rn.analysis)}</td><td>${badge(rn.status)}</td></tr>`
                )
                .join('')}</tbody></table>`;
            } else {
              mount.innerHTML = `<table class="ed-table"><thead><tr><th>ID</th><th>Aspecto</th><th>Informe</th><th>Código real (v1.0-EV3)</th></tr></thead><tbody>${data.auditDiscrepancies
                .map(
                  (d) =>
                    `<tr><td><strong>${d.id}</strong></td><td><strong>${esc(d.title)}</strong></td><td>${esc(d.documented)}</td><td>${esc(d.implemented)}</td></tr>`
                )
                .join('')}</tbody></table>`;
            }
            triggerTabSwap(mount);
            if (animateZoom) {
              ctx.camera.pulseTabZoom(el, mount, { zoom: 1.04 });
            }
          }

          const m18StepMap = { rf: 0, rn: 1, disc: 2 };
          el.querySelectorAll('[data-m18]').forEach((b) =>
            b.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 17) {
                ctx.controller.goToStep(m18StepMap[b.dataset.m18] || 0);
                return;
              }
              paint(b.dataset.m18, true);
            })
          );
          paint('rf', false);
          ctx.state.s18PickTab = (tab) => paint(tab, false);
        },
      },

      /* STATION 14: SUITE DE PRUEBAS Y CONTROL DE ACCESO */
      {
        render(el) {
          let meterTimer = null;
          el.innerHTML = `
            <div class="panel panel--cap-clear">
              <div class="rise">
                <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;">
                  <div>
                    <div class="eye">COBERTURA DE PRUEBAS EN COCINAAPP/TESTS.PY</div>
                    <h2 style="margin-bottom:4px;">Verificación automatizada</h2>
                  </div>
                  <div style="display:flex;gap:10px;flex-shrink:0;">
                    <button type="button" class="btn-editorial is-active" data-s19="tests">Suite tests.py (9 / 9 OK)</button>
                    <button type="button" class="btn-editorial" data-s19="403">Captura real HTTP 403 (Trabajador)</button>
                  </div>
                </div>

                <div id="s19-pane-tests">
                  <div class="meter-box">
                    <div class="meter-big"><span id="s19-num">0</span> / 9</div>
                    <div style="flex:1;">
                      <div class="meter-track"><div class="meter-fill" id="s19-meter"></div></div>
                      <div style="margin-top:8px;font-size:17px;color:var(--ink-soft);">
                        <strong>Resultado verificado:</strong> 9 pruebas OK en 9.974s (Django 5.2.19 + SQLite test runner). Para correr contra MySQL/MariaDB requiere iniciar el servicio en XAMPP (§12).
                      </div>
                    </div>
                  </div>

                  <div class="clean-table-wrap" style="max-height:400px;">
                    <table class="ed-table">
                      <thead><tr><th>Escenario</th><th>Método en Cocinaapp/tests.py</th><th>Verificación</th><th>Resultado</th></tr></thead>
                      <tbody>
                        ${data.tests
                          .map(
                            (t) =>
                              `<tr><td><strong>${esc(t.scenario)}</strong></td><td style="font-family:var(--font-mono);font-size:14.5px;">${esc(t.name)}</td><td>${esc(t.expected)}</td><td><span class="pill-badge pill-ok">${esc(t.status)}</span></td></tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div class="diagram-stage hidden" id="s19-pane-403" style="height:520px;">
                  <img src="./assets/screenshots/acceso-403.png" alt="Captura real HTTP 403 Acceso denegado a Trabajador" />
                </div>
              </div>
            </div>`;

          const testsPane = el.querySelector('#s19-pane-tests');
          const pane403 = el.querySelector('#s19-pane-403');
          const meter = el.querySelector('#s19-meter');
          const numEl = el.querySelector('#s19-num');

          function clearMeterTimer() {
            if (meterTimer !== null) {
              window.clearInterval(meterTimer);
              meterTimer = null;
            }
          }

          async function setMode(mode, cam, runId) {
            clearMeterTimer();
            el.querySelectorAll('[data-s19]').forEach((b) => b.classList.toggle('is-active', b.dataset.s19 === mode));
            if (mode === '403') {
              testsPane.classList.add('hidden');
              pane403.classList.remove('hidden');
              triggerTabSwap(pane403);
              if (cam) {
                await cam.pulseTabZoom(el, pane403, { zoom: 1.04, ms: 750, runId });
              }
              return;
            }

            pane403.classList.add('hidden');
            testsPane.classList.remove('hidden');
            triggerTabSwap(testsPane);
            if (meter) meter.style.width = '0%';
            if (numEl) numEl.textContent = '0';
            if (cam && !(await cam.sleep(240, runId))) return;
            if (meter) meter.style.width = '100%';
            if (!cam || cam.skipMode || cam.prefersReducedMotion()) {
              if (numEl) numEl.textContent = '9';
              return;
            }
            let n = 0;
            meterTimer = window.setInterval(() => {
              if (runId !== undefined && !cam.isRunValid(runId)) {
                clearMeterTimer();
                return;
              }
              n += 1;
              if (numEl) numEl.textContent = String(n);
              if (n >= 9) clearMeterTimer();
            }, 105);
          }

          const s19StepMap = { tests: 0, '403': 1 };
          el.querySelectorAll('[data-s19]').forEach((b) => {
            b.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 18) {
                ctx.controller.goToStep(s19StepMap[b.dataset.s19] || 0);
                return;
              }
              setMode(b.dataset.s19, ctx.camera, ctx.camera.activeRunId);
            });
          });
          ctx.state.s19SetMode = setMode;
        },
      },

      /* STATION 15: CIERRE CINEMATOGRÁFICO */
      {
        render(el) {
          el.innerHTML = `
            <div class="panel panel--cap-clear">
              <div class="rise">
                <div class="eye">SÍNTESIS FINAL</div>
                <h2>Decisiones técnicas y <span>próxima iteración</span></h2>
                <div class="tri-cards">
                  <div class="ed-card">
                    <div class="ed-card-num">✓</div>
                    <h3>Valor operativo</h3>
                    <p>Elimina conteos manuales, excluye cancelados automáticamente y muestra exactamente cuántas porciones producir por plato.</p>
                  </div>
                  <div class="ed-card">
                    <div class="ed-card-num">✓</div>
                    <h3>Integridad y rol</h3>
                    <p>Doble validación del grupo <code>Cocina</code>, restricciones <code>PROTECT</code> y <code>UNIQUE</code> en BD, y bitácoras inmutables en ORM.</p>
                  </div>
                  <div class="ed-card">
                    <div class="ed-card-num">→</div>
                    <h3>Mejoras v2 (§13)</h3>
                    <p>Añadir <code>.select_for_update()</code> en <code>services.py:33</code>, auditar logout/intentos fallidos y unificar versión Django.</p>
                  </div>
                </div>
                <div class="finale-banner">
                  <div>
                    <div style="font-family:var(--font-mono);font-size:15px;letter-spacing:0.16em;color:#fb923c;font-weight:800;">QUICKLUNCH · MÓDULO C — COCINA</div>
                    <div style="font-size:38px;font-weight:900;margin-top:4px;">FIN DE LA DEMOSTRACIÓN</div>
                    <div style="font-size:17px;color:#cbd5e1;margin-top:4px;">Javier Briceño · Hugo Carrasco · Francine Flores — INACAP · Prof. Peter Jhostin Valdivia Calderón</div>
                  </div>
                  <div style="display:flex;gap:12px;">
                    <button type="button" class="btn-hero" id="btn-s20-restart">↻ Volver al inicio</button>
                    <button type="button" class="btn-editorial" id="btn-s20-explore">Explorar archivos</button>
                  </div>
                </div>
              </div>
            </div>`;

          el.querySelector('#btn-s20-restart').addEventListener('click', (e) => {
            e.stopPropagation();
            ctx.controller.goTo(0);
          });
          el.querySelector('#btn-s20-explore').addEventListener('click', (e) => {
            e.stopPropagation();
            ctx.openExploreModal('code');
          });
        },
      },
    ];

    /* NARRATIVE SCENES 11..20 WITH REVERSIBLE SUB-STEPS */
    const scenesPart2 = [
      {
        id: '11',
        stationIndex: 7,
        chapter: 2,
        eye: 'IMPLEMENTACIÓN · SERVICES.PY',
        title: 'Transacción atómica y reglas de transición',
        desc: 'cambiar_estado_pedido() valida rol, pedido confirmado, distancia ±1 paso y justificación.',
        req: 'RF-C04 · RF-C05 · RF-C06 · RN09',
        dark: true,
        steps: [
          {
            label: '1. Rol y transacción',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId, meta) {
              if (ctx.state.cc11) ctx.state.cc11.goToStop(0, Boolean(meta.fromSceneFlight));
              await cam.sleep(600, runId);
            },
          },
          {
            label: '2. Avance / Retroceso ±1',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc11) ctx.state.cc11.goToStop(1, false);
              await cam.sleep(850, runId);
            },
          },
          {
            label: '3. 3 escrituras atómicas',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc11) ctx.state.cc11.goToStop(2, false);
              await cam.sleep(850, runId);
            },
          },
        ],
        onExit() {
          if (ctx.state.cc11) ctx.state.cc11.stopTour();
        },
      },
      {
        id: '12',
        stationIndex: 4,
        chapter: 2,
        eye: 'REGRESO A LA INTERFAZ',
        title: 'Resultado visible en el Panel de Cocina',
        desc: 'El progreso del día se actualiza, aparece la alerta verde y se registra la justificación.',
        req: 'RF-C04 · RF-C06',
        dark: false,
        steps: [
          {
            label: 'Panel actualizado',
            expectedChoreoMs: 1100,
            async run(_st, cam, runId, meta) {
              sim.reset();
              sim.cambiarEstadoPedido(101, 'en_preparacion');
              sim.cambiarEstadoPedido(102, 'pendiente', 'Falta guarnición caliente');
              ctx.state.cocinaApp.setView({
                fecha: '2026-11-22',
                estado: '',
                alertHtml: '<div class="alert-message success">El estado del pedido se actualizó correctamente (simulación local).</div>',
                showCal: false,
                hlId: null,
                showingPng: false,
              });
              if (!meta.fromSceneFlight) {
                await cam.moveToStation(4, 900, runId, true);
              }
            },
          },
          {
            label: 'Métricas del día actualizadas',
            expectedChoreoMs: 1400,
            async run(st, cam, runId) {
              sim.reset();
              sim.cambiarEstadoPedido(101, 'en_preparacion');
              sim.cambiarEstadoPedido(102, 'pendiente', 'Falta guarnición caliente');
              ctx.state.cocinaApp.setView({
                fecha: '2026-11-22',
                estado: '',
                alertHtml: '<div class="alert-message success">El estado del pedido se actualizó correctamente (simulación local).</div>',
                showCal: false,
                hlId: null,
                showingPng: false,
              });
              const stats = st.querySelector('[data-ql="stats"]');
              if (stats) await cam.aim(st, stats, { zoom: 1.25, ms: 1200, runId });
            },
          },
        ],
      },
      {
        id: '13',
        stationIndex: 8,
        chapter: 3,
        eye: 'CONSOLIDADO DE COCINA · RF-C03',
        title: 'De pedidos individuales al consolidado de porciones',
        desc: 'Agrupación automática desde DetallePedido excluyendo pedidos cancelados (22/11/2026 = 10 porciones).',
        req: 'RF-C02 · RF-C03 · RN04',
        dark: false,
        steps: [
          {
            label: 'Paso 1 · Pedidos del día',
            expectedChoreoMs: 900,
            async run() {
              if (ctx.state.s13SetState) ctx.state.s13SetState({ date: '2026-11-22', stage: 0, anim: false });
            },
          },
          {
            label: 'Paso 2 · Excluye cancelados',
            expectedChoreoMs: 900,
            async run() {
              if (ctx.state.s13SetState) ctx.state.s13SetState({ date: '2026-11-22', stage: 1, anim: false });
            },
          },
          {
            label: 'Paso 3 · Extrae DetallePedido',
            expectedChoreoMs: 900,
            async run() {
              if (ctx.state.s13SetState) ctx.state.s13SetState({ date: '2026-11-22', stage: 2, anim: false });
            },
          },
          {
            label: 'Paso 4 · Agrupa & SUM()',
            expectedChoreoMs: 900,
            async run() {
              if (ctx.state.s13SetState) ctx.state.s13SetState({ date: '2026-11-22', stage: 3, anim: false });
            },
          },
          {
            label: 'Paso 5 · Consolidado 22/11 (10 porciones)',
            expectedChoreoMs: 1200,
            async run(st, cam, runId) {
              if (ctx.state.s13SetState) ctx.state.s13SetState({ date: '2026-11-22', stage: 4, anim: true });
              await cam.pulseTabZoom(st, st.querySelector('.cons-arena'), { zoom: 1.04, ms: 720, runId });
            },
          },
          {
            label: 'Comparativa 03/12/2026 (20 porciones)',
            expectedChoreoMs: 1200,
            async run(st, cam, runId) {
              if (ctx.state.s13SetState) ctx.state.s13SetState({ date: '2026-12-03', stage: 4, anim: true });
              await cam.pulseTabZoom(st, st.querySelector('.cons-arena'), { zoom: 1.04, ms: 720, runId });
            },
          },
        ],
      },
      {
        id: '14',
        stationIndex: 9,
        chapter: 3,
        eye: 'IMPLEMENTACIÓN · AGREGACIÓN SQL',
        title: 'Consulta ORM Sum("cantidad") y vista consolidado',
        desc: 'obtener_consolidado() agrupa por producto_id y producto__nombre excluyendo cancelados.',
        req: 'RF-C03 · RN10',
        dark: true,
        steps: [
          {
            label: '1. obtener_consolidado()',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId, meta) {
              if (ctx.state.cc14) ctx.state.cc14.goToStop(0, Boolean(meta.fromSceneFlight));
              await cam.sleep(600, runId);
            },
          },
          {
            label: '2. consolidado_cocina()',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc14) ctx.state.cc14.goToStop(1, false);
              await cam.sleep(850, runId);
            },
          },
          {
            label: '3. consolidado.html',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc14) ctx.state.cc14.goToStop(2, false);
              await cam.sleep(850, runId);
            },
          },
        ],
        onExit() {
          if (ctx.state.cc14) ctx.state.cc14.stopTour();
        },
      },
      {
        id: '15',
        stationIndex: 10,
        chapter: 3,
        eye: 'REGRESO A LA INTERFAZ · CONSOLIDADO.HTML',
        title: 'Consolidado del 22/11/2026 en QuickLunch',
        desc: '5 productos y 10 porciones totales coincidiendo exactamente con la consulta ORM sobre base.sql.',
        req: 'RF-C03 · P1',
        dark: false,
        onExit() {
          if (ctx.state.s15SetPng) ctx.state.s15SetPng(false);
        },
        steps: [
          {
            label: 'Vista completa /consolidado/',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId, meta) {
              if (ctx.state.s15SetPng) ctx.state.s15SetPng(false);
              if (!meta.fromSceneFlight) {
                await cam.moveToStation(10, 900, runId, true);
              }
            },
          },
          {
            label: 'Total = 10 porciones',
            expectedChoreoMs: 1400,
            async run(st, cam, runId) {
              if (ctx.state.s15SetPng) ctx.state.s15SetPng(false);
              const totalCard = st.querySelector('[data-ql="cons-total"]');
              if (totalCard) await cam.aim(st, totalCard, { zoom: 1.45, ms: 1250, runId });
            },
          },
          {
            label: 'Captura real Django PNG',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (!(await cam.moveToStation(10, 950, runId, true))) return;
              if (ctx.state.s15SetPng) ctx.state.s15SetPng(true);
            },
          },
        ],
      },
      {
        id: '16',
        stationIndex: 11,
        chapter: 3,
        eye: 'HISTORIAL IMPLEMENTADO · RF-C07',
        title: 'Trazabilidad de transiciones y bitácora general',
        desc: 'Doble tabla: EstadoPreparacion (con justificaciones) e Historial general.',
        req: 'RF-C07 · RN08',
        dark: false,
        onExit() {
          if (ctx.state.s16SetShot) ctx.state.s16SetShot('');
        },
        steps: [
          {
            label: 'Tabla EstadoPreparacion',
            expectedChoreoMs: 1300,
            async run(st, cam, runId) {
              if (ctx.state.s16Refresh) ctx.state.s16Refresh();
              if (ctx.state.s16SetShot) ctx.state.s16SetShot('');
              const tbl = st.querySelector('[data-ql="hist-table"]');
              if (tbl) await cam.aim(st, tbl, { zoom: 1.15, ms: 1200, runId });
            },
          },
          {
            label: 'Captura Bitácora General PNG',
            expectedChoreoMs: 1100,
            async run(_st, cam, runId) {
              if (!(await cam.moveToStation(11, 950, runId, true))) return;
              if (ctx.state.s16SetShot) ctx.state.s16SetShot('op');
            },
          },
          {
            label: 'Captura Historial Pedido #5 PNG',
            expectedChoreoMs: 1000,
            async run(st, cam, runId) {
              if (ctx.state.s16SetShot) ctx.state.s16SetShot('ped');
              await cam.pulseTabZoom(st, st.querySelector('.dev'), { zoom: 1.03, ms: 720, runId });
            },
          },
        ],
      },
      {
        id: '17',
        stationIndex: 12,
        chapter: 3,
        eye: 'IMPLEMENTACIÓN · AUDITORÍA INMUTABLE',
        title: 'Bloqueo de edición en ORM, Admin y alcance de Login',
        desc: 'save() y delete() bloquean cambios en EstadoPreparacion e Historial; LoginRegistrado audita accesos.',
        req: 'RF-C07 · RN08',
        dark: true,
        steps: [
          {
            label: '1. models.py (inmutable)',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId, meta) {
              if (ctx.state.cc17) ctx.state.cc17.goToStop(0, Boolean(meta.fromSceneFlight));
              await cam.sleep(600, runId);
            },
          },
          {
            label: '2. admin.py (solo lectura)',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc17) ctx.state.cc17.goToStop(1, false);
              await cam.sleep(850, runId);
            },
          },
          {
            label: '3. LoginRegistrado',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc17) ctx.state.cc17.goToStop(2, false);
              await cam.sleep(850, runId);
            },
          },
        ],
        onExit() {
          if (ctx.state.cc17) ctx.state.cc17.stopTour();
        },
      },
      {
        id: '18',
        stationIndex: 13,
        chapter: 4,
        eye: 'VALIDACIÓN Y AUDITORÍA',
        title: 'Requerimientos, reglas y hallazgos del código',
        desc: 'Trazabilidad verificada de 8 RF-C, 12 RN y 4 diferencias documentadas entre informe y código.',
        req: '§4–§5 · §13 Informe',
        dark: false,
        steps: [
          {
            label: 'RF-C01..08 (8 requerimientos)',
            expectedChoreoMs: 900,
            async run(st, cam, runId, meta) {
              if (ctx.state.s18PickTab) ctx.state.s18PickTab('rf');
              if (!meta.fromSceneFlight) {
                await cam.pulseTabZoom(st, st.querySelector('#s18-table-mount'), { zoom: 1.04, ms: 720, runId });
              }
            },
          },
          {
            label: 'Reglas RN01..12 (12 reglas)',
            expectedChoreoMs: 900,
            async run(st, cam, runId) {
              if (ctx.state.s18PickTab) ctx.state.s18PickTab('rn');
              await cam.pulseTabZoom(st, st.querySelector('#s18-table-mount'), { zoom: 1.04, ms: 720, runId });
            },
          },
          {
            label: 'Auditoría (4 diferencias)',
            expectedChoreoMs: 900,
            async run(st, cam, runId) {
              if (ctx.state.s18PickTab) ctx.state.s18PickTab('disc');
              await cam.pulseTabZoom(st, st.querySelector('#s18-table-mount'), { zoom: 1.04, ms: 720, runId });
            },
          },
        ],
      },
      {
        id: '19',
        stationIndex: 14,
        chapter: 4,
        eye: 'VERIFICACIÓN Y PRUEBAS · TESTS.PY',
        title: '9 pruebas automatizadas + evidencia HTTP 403',
        desc: 'Ejecución real sobre Django 5.2.19 (SQLite en memoria): 9 / 9 OK en 9.974s.',
        req: 'P1 · P2 · P3 · §12 Informe',
        dark: false,
        steps: [
          {
            label: '9 / 9 pruebas automatizadas',
            expectedChoreoMs: 1400,
            async run(_st, cam, runId) {
              if (ctx.state.s19SetMode) await ctx.state.s19SetMode('tests', cam, runId);
            },
          },
          {
            label: 'Evidencia HTTP 403 (Trabajador)',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId) {
              if (ctx.state.s19SetMode) await ctx.state.s19SetMode('403', cam, runId);
            },
          },
        ],
      },
      {
        id: '20',
        stationIndex: 15,
        chapter: 4,
        eye: 'CONCLUSIÓN DEL PROYECTO',
        title: 'QUICKLUNCH — Módulo C listo para operar',
        desc: 'Consultas exactas por fecha, estados transaccionales y auditoría transparente.',
        req: '§13–§14 Informe',
        dark: false,
        steps: [{ label: 'Síntesis y próxima iteración', run: null }],
      },
    ];

    return { stations, scenesPart2 };
  };
})();
