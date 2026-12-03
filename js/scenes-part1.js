/* Estaciones 0..7 y Escenas 01..10 (incluye la estación viva compartida /cocina/ en stationIndex 4) */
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

  function buildQuickLunchPedidosHTML(opts) {
    const {
      fecha = '2026-11-22',
      estadoFilter = '',
      orders = [],
      counters = { totalConfirmados: 4, pendientes: 2, enPreparacion: 1, preparados: 1 },
      alertHtml = '',
      user = 'cocina_demo1',
      interactive = false,
      showCalendarPopup = false,
      highlightRowId = null,
    } = opts;

    const datesWithData = new Set(['2026-11-22', '2026-11-23', '2026-12-03', '2026-12-04']);
    const month0 = fecha.startsWith('2026-12') ? 11 : 10;
    const firstDay = new Date(Date.UTC(2026, month0, 1));
    const startWd = (firstDay.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(2026, month0 + 1, 0)).getUTCDate();
    const calBlanks = Array.from({ length: startWd }, () => `<span></span>`).join('');
    const calDays = Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      const iso = `2026-${String(month0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return `<button type="button" class="ql-cal-day ${datesWithData.has(iso) ? 'has-data' : ''} ${
        fecha === iso ? 'is-selected' : ''
      }" data-cal-iso="${iso}">${d}</button>`;
    }).join('');

    const calendarHtml = showCalendarPopup
      ? `<div class="ql-cal-popover" data-ql="calendar-popup">
           <div class="ql-cal-head">
             <strong>${month0 === 10 ? 'Noviembre 2026' : 'Diciembre 2026'}</strong>
             <div style="display:flex;gap:4px;">
               <button type="button" class="btn btn-sm btn-secondary" data-cal-month="10">Nov</button>
               <button type="button" class="btn btn-sm btn-secondary" data-cal-month="11">Dic</button>
             </div>
           </div>
           <div class="ql-cal-grid">
             <span class="ql-cal-wd">Lu</span><span class="ql-cal-wd">Ma</span><span class="ql-cal-wd">Mi</span>
             <span class="ql-cal-wd">Ju</span><span class="ql-cal-wd">Vi</span><span class="ql-cal-wd">Sá</span><span class="ql-cal-wd">Do</span>
             ${calBlanks}${calDays}
           </div>
         </div>`
      : '';

    const rows = orders.length
      ? orders
          .map((o) => {
            const prods = (o.detalles || [])
              .map((d) => `${esc(d.producto_nombre)} × <strong>${d.cantidad}</strong><br>`)
              .join('');
            const badgeCls = window.KL.estadoClass(o.estado_preparacion);
            const badgeLbl = window.KL.estadoLabel(o.estado_preparacion);

            let primaryBtn = '';
            if (o.estado_preparacion === 'pendiente') {
              primaryBtn = `<button type="button" class="btn btn-primary btn-sm" ${
                interactive ? `data-act="advance" data-id="${o.id}" data-next="en_preparacion"` : ''
              }>Iniciar preparación</button>`;
            } else if (o.estado_preparacion === 'en_preparacion') {
              primaryBtn = `<button type="button" class="btn btn-primary btn-sm" ${
                interactive ? `data-act="advance" data-id="${o.id}" data-next="preparado"` : ''
              }>Marcar preparado</button>`;
            } else {
              primaryBtn = `<span class="description">Preparación completada</span>`;
            }

            let rollbackForm = '';
            if (o.estado_preparacion === 'en_preparacion' || o.estado_preparacion === 'preparado') {
              const prevSt = o.estado_preparacion === 'preparado' ? 'en_preparacion' : 'pendiente';
              const prevLbl = o.estado_preparacion === 'preparado' ? 'Volver a en preparación' : 'Volver a pendiente';
              rollbackForm = `
                <div class="retroceso-form">
                  <input type="text" class="retroceso-input" placeholder="Motivo del retroceso" data-reason-for="${o.id}" ${
                interactive ? '' : 'readonly'
              }>
                  <button type="button" class="btn btn-outline btn-sm" ${
                    interactive ? `data-act="rollback" data-id="${o.id}" data-next="${prevSt}"` : ''
                  }>${prevLbl}</button>
                </div>`;
            }

            return `
              <tr data-row-id="${o.id}" style="${highlightRowId === o.id ? 'background:#fff7ed;' : ''}">
                <td><span class="order-id">#${o.id}</span></td>
                <td><strong>${esc(o.trabajador_nombre)}</strong><span class="worker-sub">@${esc(o.trabajador_username)}</span></td>
                <td><div class="products-list">${prods}</div></td>
                <td><span class="status ${badgeCls}" data-status-for="${o.id}">${badgeLbl}</span></td>
                <td>
                  <div class="action-stack" data-actions-for="${o.id}">
                    <div class="action-row">
                      ${primaryBtn}
                      <span class="btn btn-secondary btn-sm">Ver historial</span>
                    </div>
                    ${rollbackForm}
                  </div>
                </td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="5"><div class="empty-state">No hay pedidos confirmados para los filtros seleccionados en la fecha ${window.KL.formatDateCL(fecha)}.</div></td></tr>`;

    return `
      <div class="ql-app">
        <aside class="sidebar" data-ql="sidebar">
          <div class="logo">Quick<span>Lunch</span></div>
          <p class="sidebar-description">Panel de operaciones</p>
          <h3>Gestión de cocina</h3>
          <a href="#pedidos" class="active" onclick="return false;">Pedidos</a>
          <a href="#consolidado" onclick="return false;">Consolidado</a>
          <a href="#historial" onclick="return false;">Historial</a>
        </aside>
        <main class="main-content">
          <header class="topbar" data-ql="topbar">
            <div>
              <h1>Panel de Cocina</h1>
              <p>Gestiona y supervisa los pedidos confirmados de alimentación.</p>
            </div>
            <div class="topbar-actions">
              <div class="user-badge">Cocina | ${esc(user)}</div>
              <span class="btn btn-outline">Cerrar sesión</span>
            </div>
          </header>
          ${alertHtml}
          <section class="stats-grid" data-ql="stats">
            <article class="stat-card">
              <h3>Pedidos visibles</h3>
              <div class="number">${orders.length}</div>
              <p class="description">De ${counters.totalConfirmados} confirmados en la fecha</p>
            </article>
            <article class="stat-card">
              <h3>Progreso del día</h3>
              <div class="number">${counters.preparados} / ${counters.totalConfirmados}</div>
              <p class="description">Pend.: ${counters.pendientes} · En prep.: ${counters.enPreparacion}</p>
            </article>
            <article class="stat-card">
              <h3>Fecha de servicio</h3>
              <div class="number">${window.KL.formatDateCL(fecha)}</div>
              <p class="description">Fecha seleccionada (${fecha})</p>
            </article>
            <article class="stat-card">
              <h3>Consolidado</h3>
              <div class="number">Σ</div>
              <p class="description"><span style="color:#ea580c;font-weight:600;">Consultar porciones totales →</span></p>
            </article>
          </section>
          <section class="filter-panel" data-ql="filters">
            <div class="filters">
              <div class="filter-group">
                <label>Fecha de servicio</label>
                <input type="text" value="${esc(fecha)}" data-ql="date-input" ${interactive ? '' : 'readonly'}>
              </div>
              <div class="filter-group">
                <label>Estado de preparación</label>
                <select data-ql="estado-select" ${interactive ? '' : 'disabled'}>
                  <option value="" ${estadoFilter === '' ? 'selected' : ''}>Todos los estados</option>
                  <option value="pendiente" ${estadoFilter === 'pendiente' ? 'selected' : ''}>Pendiente</option>
                  <option value="en_preparacion" ${estadoFilter === 'en_preparacion' ? 'selected' : ''}>En preparación</option>
                  <option value="preparado" ${estadoFilter === 'preparado' ? 'selected' : ''}>Preparado</option>
                </select>
              </div>
              <button type="button" class="btn btn-primary" data-ql="search-btn">Aplicar filtros</button>
              <button type="button" class="btn btn-secondary" data-ql="reset-btn">Hoy / Limpiar</button>
              ${interactive ? '<button type="button" class="btn btn-outline" data-ql="invalid-btn">Probar ?fecha=abc</button>' : ''}
            </div>
            ${calendarHtml}
          </section>
          <section class="table-panel" data-ql="table">
            <div class="table-header">
              <h2>Listado de pedidos confirmados</h2>
              <span class="table-subtitle">Los pedidos cancelados se excluyen automáticamente de la operación.</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Trabajador</th>
                  <th>Productos y cantidades</th>
                  <th>Estado</th>
                  <th>Acciones y trazabilidad</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </section>
        </main>
      </div>`;
  }

  window.KL.buildQuickLunchPedidosHTML = buildQuickLunchPedidosHTML;

  window.KL.createStationsPart1 = function (ctx) {
    const data = ctx.data;
    const sim = ctx.sim;

    const stations = [
      /* STATION 0: PORTADA CINEMATOGRÁFICA */
      {
        render(el) {
          const m = data.meta;
          el.innerHTML = `
            <div class="panel">
              <div class="hero-wrap rise">
                <div>
                  <div class="hero-brand-pill">
                    <span>${esc(m.institution)} · ${esc(m.career)}</span>
                    <span style="color:var(--accent);">·</span>
                    <span>${esc(m.systemName)} ${esc(m.version)}</span>
                  </div>
                  <div class="eye">MÓDULO C — COCINA</div>
                  <h1>QUICK<span>LUNCH</span></h1>
                  <p class="lead">
                    Demostración técnica del sistema: pedidos confirmados por fecha, control transaccional de preparación,
                    consolidado ORM de porciones y trazabilidad inmutable.
                  </p>
                  <div class="hero-actions">
                    <button type="button" class="btn-hero" id="btn-start-tour">▶ Iniciar presentación</button>
                    <button type="button" class="btn-editorial" id="btn-open-index">Índice (20 escenas)</button>
                    <label class="hero-date-box">
                      <span>Fecha:</span>
                      <input type="date" id="hero-date-input" value="${ctx.state.presentationDate}">
                    </label>
                  </div>
                </div>
                <div class="hero-dossier">
                  <div class="dossier-grid">
                    <div>
                      <div class="dossier-label">Asignatura</div>
                      <div class="dossier-val">${esc(m.course)}</div>
                    </div>
                    <div>
                      <div class="dossier-label">Docente</div>
                      <div class="dossier-val">${esc(m.professor)}</div>
                    </div>
                  </div>
                  <div class="dossier-team">
                    <div class="dossier-label">Equipo y contribuciones (Informe p. 18)</div>
                    ${m.team
                      .map(
                        (t) => `
                      <div class="dossier-member">
                        <div>
                          <strong>${esc(t.name)}</strong>
                          <div style="font-size:13.5px;color:var(--ink-muted);">${esc(t.role)}</div>
                        </div>
                        <span>${esc(t.github)}</span>
                      </div>`
                      )
                      .join('')}
                  </div>
                </div>
              </div>
            </div>`;

          el.querySelector('#btn-start-tour').addEventListener('click', (e) => {
            e.stopPropagation();
            ctx.controller.startPresentation();
          });
          el.querySelector('#btn-open-index').addEventListener('click', (e) => {
            e.stopPropagation();
            ctx.openIndex();
          });
          el.querySelector('#hero-date-input').addEventListener('change', (e) => {
            ctx.state.presentationDate = e.target.value || m.defaultPresentationDate;
          });
        },
      },

      /* STATION 1: CONTEXTO Y COMANDAS EN ABANICO */
      {
        render(el) {
          el.innerHTML = `
            <div class="panel">
              <div class="rise">
                <div class="split-story">
                  <div>
                    <div class="eye">PROBLEMA Y PROPÓSITO DEL MÓDULO C</div>
                    <h2>Del conteo manual al <span>consolidado confiable</span></h2>
                    <p class="lead" style="font-size:24px;">
                      Sin consulta por fecha ni consolidado en BD, Cocina tendría que revisar comandas una a una y sumar porciones manualmente.
                    </p>
                    <div class="pain-list">
                      <div class="pain-card"><span class="pain-card-num">1</span><span>Filtra únicamente <code>estado="confirmado"</code> por <code>fecha_servicio</code>.</span></div>
                      <div class="pain-card"><span class="pain-card-num">2</span><span>Excluye cancelados (#105) sin borrarlos de MySQL (RN04).</span></div>
                      <div class="pain-card"><span class="pain-card-num">3</span><span>Suma <code>DetallePedido</code> con ORM <code>Sum("cantidad")</code>.</span></div>
                    </div>
                  </div>
                  <div class="tickets-fan">
                    <div class="ticket-card">
                      <div style="font-weight:800;color:var(--accent);font-size:15px;">COMANDA #101</div>
                      <div style="font-size:20px;font-weight:800;margin:6px 0;">Juan Pérez</div>
                      <div style="font-size:15.5px;color:var(--ink-soft);line-height:1.6;">• Pollo con arroz × <strong>2</strong><br>• Ensalada César × <strong>1</strong></div>
                      <div style="margin-top:12px;"><span class="pill-badge pill-warn">Pendiente</span></div>
                      <span class="ticket-callout">Confirmado · Suma 3 porciones</span>
                    </div>
                    <div class="ticket-card">
                      <div style="font-weight:800;color:var(--accent);font-size:15px;">COMANDA #102</div>
                      <div style="font-size:20px;font-weight:800;margin:6px 0;">María González</div>
                      <div style="font-size:15.5px;color:var(--ink-soft);line-height:1.6;">• Carne con puré × <strong>1</strong><br>• Lentejas × <strong>2</strong></div>
                      <div style="margin-top:12px;"><span class="pill-badge pill-info">En preparación</span></div>
                      <span class="ticket-callout">Confirmado · Suma 3 porciones</span>
                    </div>
                    <div class="ticket-card">
                      <div style="font-weight:800;color:var(--accent);font-size:15px;">COMANDA #103</div>
                      <div style="font-size:20px;font-weight:800;margin:6px 0;">Carlos Díaz</div>
                      <div style="font-size:15.5px;color:var(--ink-soft);line-height:1.6;">• Tallarines boloñesa × <strong>1</strong><br>• Pollo con arroz × <strong>1</strong></div>
                      <div style="margin-top:12px;"><span class="pill-badge pill-ok">Preparado</span></div>
                      <span class="ticket-callout">Confirmado · Suma 2 porciones</span>
                    </div>
                    <div class="ticket-card">
                      <div style="font-weight:800;color:var(--red);font-size:15px;">COMANDA #105</div>
                      <div style="font-size:20px;font-weight:800;margin:6px 0;text-decoration:line-through;">Juan Pérez</div>
                      <div style="font-size:15.5px;color:#991b1b;line-height:1.6;">• Pollo con arroz × <strong>5</strong><br>(No entra a cocina)</div>
                      <div style="margin-top:12px;"><span class="pill-badge pill-warn" style="background:#fee2e2;color:#991b1b;">CANCELADO</span></div>
                      <span class="ticket-callout" style="background:#b91c1c;">Excluido del consolidado (RN04)</span>
                    </div>
                  </div>
                </div>
                <div class="scope-strip">
                  <div style="display:flex;gap:8px;flex-shrink:0;">
                    <button type="button" class="btn-editorial is-active" id="s02-in">Dentro del alcance</button>
                    <button type="button" class="btn-editorial" id="s02-out">Fuera de alcance</button>
                  </div>
                  <div class="scope-pills" id="s02-scope-pills"></div>
                </div>
              </div>
            </div>`;

          const inList = [
            'Consultar pedidos confirmados por fecha y estado',
            'Ver detalle de productos y cantidades',
            'Consolidar porciones por producto',
            'Cambiar estado de preparación e historial',
            'Validar grupo Cocina (@rol_requerido)',
          ];
          const outList = [
            'Crear, editar o cancelar pedidos (Módulo B)',
            'Publicar menús o disponibilidad',
            'Exportar CSV (Módulo D)',
            'Pagos, subsidios o RR.HH. (RN12)',
          ];
          const mount = el.querySelector('#s02-scope-pills');
          const bIn = el.querySelector('#s02-in');
          const bOut = el.querySelector('#s02-out');

          function setScope(inside, animateSwap = false) {
            bIn.classList.toggle('is-active', inside);
            bOut.classList.toggle('is-active', !inside);
            mount.innerHTML = (inside ? inList : outList)
              .map((t) => `<span class="scope-chip">${esc(t)}</span>`)
              .join('');
            if (animateSwap) {
              triggerTabSwap(mount);
            }
          }
          setScope(true, false);
          ctx.state.s02SetScope = setScope;
          bIn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (ctx.controller && ctx.controller.currentIndex === 1) {
              ctx.controller.goToStep(1);
            } else {
              setScope(true, true);
              ctx.camera.pulseTabZoom(el, el.querySelector('.scope-strip'), { zoom: 1.08 });
            }
          });
          bOut.addEventListener('click', (e) => {
            e.stopPropagation();
            if (ctx.controller && ctx.controller.currentIndex === 1) {
              ctx.controller.goToStep(2);
            } else {
              setScope(false, true);
              ctx.camera.pulseTabZoom(el, el.querySelector('.scope-strip'), { zoom: 1.08 });
            }
          });
        },
      },

      /* STATION 2: ARQUITECTURA POR CAPAS ANIMADA */
      {
        render(el) {
          el.innerHTML = `
            <div class="panel">
              <div class="rise">
                <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;">
                  <div>
                    <div class="eye">ARQUITECTURA DJANGO + MYSQL</div>
                    <h2 style="margin-bottom:4px;">Flujo por capas en <span>Cocinaapp</span></h2>
                  </div>
                  <div style="display:flex;gap:10px;">
                    <button type="button" class="btn-editorial is-active" data-flow="get">7.1 Consulta GET</button>
                    <button type="button" class="btn-editorial" data-flow="post">7.2 Cambio POST</button>
                    <button type="button" class="btn-editorial" data-flow="deny">Bloqueo 403</button>
                  </div>
                </div>

                <div class="arch-live" id="s03-flow-nodes">
                  <div class="arch-node" data-node="0"><div class="arch-node-tag">HTTP</div><h3>Navegador</h3><p>Plantillas SSR HTML + <code>cocina.css</code> sin SPA ni API separada.</p></div>
                  <div class="arch-arrow" data-arr="0">→</div>
                  <div class="arch-node" data-node="1"><div class="arch-node-tag">URLS.PY</div><h3>Enrutador</h3><p>Mapea <code>/cocina/</code>, <code>/consolidado/</code>, <code>/historial/</code> y <code>/actualizar/</code>.</p></div>
                  <div class="arch-arrow" data-arr="1">→</div>
                  <div class="arch-node" data-node="2"><div class="arch-node-tag">DECORATORS.PY</div><h3>@rol_requerido</h3><p>Exige sesión (302) y membresía al grupo <code>Cocina</code> (403).</p></div>
                  <div class="arch-arrow" data-arr="2">→</div>
                  <div class="arch-node" data-node="3"><div class="arch-node-tag">VIEWS.PY</div><h3>Controlador</h3><p>Valida fecha ISO, estado y traduce POST/GET a respuestas.</p></div>
                  <div class="arch-arrow" data-arr="3">→</div>
                  <div class="arch-node" data-node="4"><div class="arch-node-tag">SERVICES.PY</div><h3>Reglas &amp; ORM</h3><p><code>@transaction.atomic</code>, consolidado <code>Sum</code> y validación ±1 paso.</p></div>
                  <div class="arch-arrow" data-arr="4">→</div>
                  <div class="arch-node" data-node="5"><div class="arch-node-tag">MODELS + BD</div><h3>MySQL cocina_bd</h3><p>5 modelos propios + <code>auth_user</code> / <code>auth_group</code> en XAMPP.</p></div>
                </div>

                <div class="arch-detail-bar" id="s03-detail-bar">
                  <strong style="color:#fb923c;">7.1 Consulta GET:</strong>
                  <span style="flex:1;">GET /cocina/?fecha=... → @rol_requerido → lista_pedidos → obtener_pedidos_confirmados() → SQL → pedidos.html</span>
                </div>
              </div>
            </div>`;

          const detailBar = el.querySelector('#s03-detail-bar');
          const flows = {
            get: {
              lit: [0, 1, 2, 3, 4, 5],
              label: '7.1 Consulta GET:',
              text: 'GET /cocina/?fecha=... → @rol_requerido → lista_pedidos → obtener_pedidos_confirmados() → SQL → pedidos.html',
            },
            post: {
              lit: [0, 1, 2, 3, 4, 5],
              label: '7.2 Cambio POST:',
              text: 'POST /pedido/<id>/actualizar/ → verificar_rol → @transaction.atomic → EstadoPreparacion + Pedido + Historial → Redirect 302',
            },
            deny: {
              lit: [0, 1, 2],
              label: 'Bloqueo Rol Trabajador:',
              text: 'GET /cocina/ autenticado como grupo Trabajador → @rol_requerido("Cocina") detiene en la capa 3 y retorna 403.html (HTTP 403)',
            },
          };

          async function runFlow(key, runId, animateZoom = false) {
            const cfg = flows[key] || flows.get;
            el.querySelectorAll('[data-flow]').forEach((b) => b.classList.toggle('is-active', b.dataset.flow === key));
            el.querySelectorAll('.arch-node, .arch-arrow').forEach((n) => n.classList.remove('is-lit'));
            detailBar.innerHTML = `<strong style="color:#fb923c;">${cfg.label}</strong><span style="flex:1;">${cfg.text}</span>`;
            triggerTabSwap(detailBar);
            if (animateZoom) {
              ctx.camera.pulseTabZoom(el, el.querySelector('#s03-flow-nodes'), { zoom: 1.05, runId });
            }

            for (const n of cfg.lit) {
              const node = el.querySelector(`[data-node="${n}"]`);
              const arr = el.querySelector(`[data-arr="${n - 1}"]`);
              if (arr) arr.classList.add('is-lit');
              if (node) node.classList.add('is-lit');
              if (runId !== undefined && !(await ctx.camera.sleep(240, runId))) return;
            }
          }

          const flowStepMap = { get: 0, post: 1, deny: 2 };
          el.querySelectorAll('[data-flow]').forEach((b) => {
            b.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 2) {
                ctx.controller.goToStep(flowStepMap[b.dataset.flow] || 0);
              } else {
                runFlow(b.dataset.flow, ctx.camera.activeRunId, true);
              }
            });
          });
          ctx.state.s03RunFlow = runFlow;
        },
      },

      /* STATION 3: VISTAS 4+1 DEL INFORME */
      {
        render(el) {
          el.innerHTML = `
            <div class="panel panel--diagram">
              <div class="rise">
                <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;">
                  <div>
                    <div class="eye" style="font-size:15px;margin-bottom:3px;">SELECCIÓN DE VISTAS 4+1</div>
                    <h2 style="margin:0;font-size:42px;">Diagramas reales del sistema</h2>
                  </div>
                  <div style="display:flex;gap:8px;flex-shrink:0;align-items:center;">
                    <button type="button" class="btn-editorial is-active" style="padding:11px 18px;font-size:15px;" data-diag="erd">Fig. 1 · Modelo ER (Lógica)</button>
                    <button type="button" class="btn-editorial" style="padding:11px 18px;font-size:15px;" data-diag="act">Fig. 2 · Actividad Estado (Procesos)</button>
                    <button type="button" class="btn-editorial" style="padding:11px 18px;font-size:15px;" data-diag="uc">Fig. 3 · Casos de Uso (+1)</button>
                    <button type="button" class="btn-editorial" id="s04-zoom-btn" style="padding:11px 18px;font-size:15px;" title="Ampliar diagrama">🔍 Ampliar</button>
                  </div>
                </div>
                <div class="diagram-stage">
                  <img id="s04-diag-img" src="./assets/images/diagrama-er.png" style="cursor:zoom-in;" alt="Diagrama 4+1 del Módulo C" />
                </div>
              </div>
            </div>`;

          const img = el.querySelector('#s04-diag-img');
          const map = {
            erd: './assets/images/diagrama-er.png',
            act: './assets/images/diagrama-actividad.png',
            uc: './assets/images/diagrama-casos-uso.jpg',
          };
          const labelMap = {
            erd: 'Fig. 1 · Modelo ER (Lógica)',
            act: 'Fig. 2 · Actividad Estado (Procesos)',
            uc: 'Fig. 3 · Casos de Uso (+1)',
          };
          let activeDiag = 'erd';

          Object.values(map).forEach((src) => {
            const preload = new Image();
            preload.src = src;
          });
          function pickDiag(k) {
            activeDiag = k;
            el.querySelectorAll('[data-diag]').forEach((x) => x.classList.toggle('is-active', x.dataset.diag === k));
            const targetSrc = map[k];
            if (img.getAttribute('src') === targetSrc) {
              img.style.opacity = '1';
              img.style.transform = 'scale(1)';
              return;
            }
            img.style.opacity = '0.18';
            img.style.transform = 'scale(0.94)';
            window.setTimeout(() => {
              img.src = targetSrc;
              img.style.opacity = '1';
              img.style.transform = 'scale(1)';
            }, 150);
          }
          const diagStepMap = { erd: 0, act: 1, uc: 2 };
          el.querySelectorAll('[data-diag]').forEach((b) => {
            b.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 3) {
                ctx.controller.goToStep(diagStepMap[b.dataset.diag] || 0);
              } else {
                pickDiag(b.dataset.diag);
                ctx.camera.pulseTabZoom(el, el.querySelector('.diagram-stage'), { zoom: 1.04 });
              }
            });
          });
          const openCurLightbox = (e) => {
            e.stopPropagation();
            if (ctx.openDiagramLightbox) {
              ctx.openDiagramLightbox(map[activeDiag] || img.getAttribute('src'), labelMap[activeDiag] || 'Diagrama 4+1');
            }
          };
          img.addEventListener('click', openCurLightbox);
          el.querySelector('#s04-zoom-btn').addEventListener('click', openCurLightbox);
          ctx.state.s04PickDiag = (k) => pickDiag(k);
        },
      },

      /* STATION 4: VENTANA VIVA COMPARTIDA DE /cocina/ (Escenas 05, 06, 08, 10, 12) */
      {
        render(el) {
          let curFecha = '2026-11-22';
          let curEstado = '';
          let alertHtml = '';
          let showCal = false;
          let hlId = null;
          let showingPng = false;

          const wrap = document.createElement('div');
          wrap.className = 'dev-stage';
          el.appendChild(wrap);

          function paint() {
            const orders = sim.getConfirmedOrders(curFecha, curEstado);
            const counters = sim.getDayCounters(curFecha);

            wrap.innerHTML = `
              <div class="dev">
                <div class="dev-bar">
                  <div class="dev-dots">
                    <i style="background:#ff6159;"></i><i style="background:#ffbd2e;"></i><i style="background:#28c840;"></i>
                  </div>
                  <div class="dev-url">localhost:8000/cocina/?fecha=${esc(curFecha)}${curEstado ? `&estado=${esc(curEstado)}` : ''}</div>
                  <div class="dev-tools">
                    <span class="pill-badge pill-sim">Simulación local (JS)</span>
                    <button type="button" class="dev-toggle-btn" data-ql-png>${showingPng ? 'Volver a vista viva' : 'Ver captura Django PNG'}</button>
                    <button type="button" class="dev-toggle-btn" data-ql-reset>Reiniciar</button>
                  </div>
                </div>
                <div class="dev-viewport">
                  ${buildQuickLunchPedidosHTML({
                    fecha: curFecha,
                    estadoFilter: curEstado,
                    orders,
                    counters,
                    alertHtml,
                    interactive: true,
                    showCalendarPopup: showCal,
                    highlightRowId: hlId,
                  })}
                  <div class="dev-shot-layer ${showingPng ? 'is-open' : ''}" data-shot-layer>
                    <img src="./assets/screenshots/pedidos-panel.png" alt="Captura real /cocina/?fecha=2026-11-22" />
                  </div>
                </div>
              </div>`;

            wrap.querySelector('[data-ql-png]').addEventListener('click', (e) => {
              e.stopPropagation();
              if (ctx.controller && ctx.controller.currentIndex === 4) {
                ctx.controller.goToStep(showingPng ? 0 : 2);
                return;
              }
              showingPng = !showingPng;
              e.currentTarget.textContent = showingPng ? 'Volver a vista viva' : 'Ver captura Django PNG';
              const layer = wrap.querySelector('[data-shot-layer]');
              if (layer) layer.classList.toggle('is-open', showingPng);
            });
            wrap.querySelector('[data-ql-reset]').addEventListener('click', (e) => {
              e.stopPropagation();
              sim.reset();
              curFecha = '2026-11-22';
              curEstado = '';
              alertHtml = '';
              showCal = false;
              hlId = null;
              paint();
            });
            wrap.querySelectorAll('[data-cal-iso]').forEach((b) => {
              b.addEventListener('click', (e) => {
                e.stopPropagation();
                curFecha = b.dataset.calIso;
                alertHtml = '';
                showCal = false;
                paint();
              });
            });
            wrap.querySelectorAll('[data-cal-month]').forEach((b) => {
              b.addEventListener('click', (e) => {
                e.stopPropagation();
                curFecha = b.dataset.calMonth === '11' ? '2026-12-03' : '2026-11-22';
                alertHtml = '';
                paint();
              });
            });
            wrap.querySelector('[data-ql="date-input"]').addEventListener('click', (e) => {
              e.stopPropagation();
              showCal = !showCal;
              paint();
            });
            wrap.querySelector('[data-ql="search-btn"]').addEventListener('click', (e) => {
              e.stopPropagation();
              const raw = wrap.querySelector('[data-ql="date-input"]').value;
              curEstado = wrap.querySelector('[data-ql="estado-select"]').value;
              const v = sim.validateDateInput(raw);
              curFecha = v.fecha;
              alertHtml = v.warning ? `<div class="alert-message warning">${esc(v.warning)}</div>` : '';
              showCal = false;
              paint();
            });
            wrap.querySelector('[data-ql="reset-btn"]').addEventListener('click', (e) => {
              e.stopPropagation();
              curFecha = '2026-11-22';
              curEstado = '';
              alertHtml = '';
              showCal = false;
              paint();
            });
            wrap.querySelector('[data-ql="invalid-btn"]').addEventListener('click', (e) => {
              e.stopPropagation();
              const v = sim.validateDateInput('abc');
              curFecha = v.fecha;
              alertHtml = `<div class="alert-message warning">${esc(v.warning)}</div>`;
              showCal = false;
              paint();
            });
            wrap.querySelectorAll('[data-act="advance"]').forEach((btn) => {
              btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const res = sim.cambiarEstadoPedido(Number(btn.dataset.id), btn.dataset.next);
                alertHtml = `<div class="alert-message ${res.ok ? 'success' : 'error'}">${esc(res.ok ? res.message : res.error)}</div>`;
                paint();
              });
            });
            wrap.querySelectorAll('[data-act="rollback"]').forEach((btn) => {
              btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const rEl = wrap.querySelector(`[data-reason-for="${btn.dataset.id}"]`);
                const res = sim.cambiarEstadoPedido(Number(btn.dataset.id), btn.dataset.next, rEl ? rEl.value : '');
                alertHtml = `<div class="alert-message ${res.ok ? 'success' : 'error'}">${esc(res.ok ? res.message : res.error)}</div>`;
                paint();
              });
            });
          }

          paint();
          ctx.state.cocinaApp = {
            setPng(open) {
              showingPng = Boolean(open);
              const btn = wrap.querySelector('[data-ql-png]');
              const layer = wrap.querySelector('[data-shot-layer]');
              if (btn) btn.textContent = showingPng ? 'Volver a vista viva' : 'Ver captura Django PNG';
              if (layer) layer.classList.toggle('is-open', showingPng);
            },
            setView(opts = {}) {
              if ('fecha' in opts) curFecha = opts.fecha;
              if ('estado' in opts) curEstado = opts.estado;
              if ('alertHtml' in opts) alertHtml = opts.alertHtml;
              if ('showCal' in opts) showCal = opts.showCal;
              if ('hlId' in opts) hlId = opts.hlId;
              if ('showingPng' in opts) showingPng = opts.showingPng;
              paint();
            },
            applyDateInput() {
              const raw = wrap.querySelector('[data-ql="date-input"]').value;
              const v = sim.validateDateInput(raw);
              curFecha = v.fecha;
              alertHtml = v.warning ? `<div class="alert-message warning">${esc(v.warning)}</div>` : '';
              showCal = false;
              paint();
            },
            advance(id, next) {
              const res = sim.cambiarEstadoPedido(id, next);
              alertHtml = `<div class="alert-message ${res.ok ? 'success' : 'error'}">${esc(res.ok ? res.message : res.error)}</div>`;
              paint();
            },
            rollback(id, next, reason) {
              const res = sim.cambiarEstadoPedido(id, next, reason);
              alertHtml = `<div class="alert-message ${res.ok ? 'success' : 'error'}">${esc(res.ok ? res.message : res.error)}</div>`;
              paint();
            },
          };
        },
      },

      /* STATION 5: CODE CINEMA #1 — DECORATORS & OBTENER_PEDIDOS_CONFIRMADOS */
      {
        render(el) {
          el.innerHTML = `<div class="code-stage" id="cc-07"></div>`;
          ctx.state.cc07 = new window.KL.CodeCinema(el.querySelector('#cc-07'), {
            fontSize: 19,
            onSelectStop: (k) => ctx.controller && ctx.controller.goToStep(k),
            onPrev: () => ctx.controller && ctx.controller.prev(),
            onNext: () => ctx.controller && ctx.controller.next(),
            onTogglePlay: () => ctx.controller && ctx.controller.togglePlayPause(),
            stops: [
              {
                label: 'decorators.py',
                file: 'Cocinaapp/decorators.py',
                lines: [[5, 18]],
                scrollTo: 5,
                explain: '<strong>Recibe:</strong> vista y rol ("Cocina"). <strong>Procesa:</strong> exige sesión (@login_required → 302) y membresía al Group "Cocina" (sino 403.html con status=403).',
              },
              {
                label: 'services.py (consulta)',
                file: 'Cocinaapp/services.py',
                lines: [[16, 22]],
                scrollTo: 16,
                explain: '<strong>Consulta ORM:</strong> filtra fecha_servicio=fecha y estado="confirmado"; precarga usuario (select_related) y detalles__producto + historial_estados (prefetch_related).',
              },
            ],
          });
        },
      },

      /* STATION 6: CODE CINEMA #2 — VIEWS.PY OBTENER_FECHA & LISTA_PEDIDOS */
      {
        render(el) {
          el.innerHTML = `<div class="code-stage" id="cc-09"></div>`;
          ctx.state.cc09 = new window.KL.CodeCinema(el.querySelector('#cc-09'), {
            fontSize: 19,
            onSelectStop: (k) => ctx.controller && ctx.controller.goToStep(k),
            onPrev: () => ctx.controller && ctx.controller.prev(),
            onNext: () => ctx.controller && ctx.controller.next(),
            onTogglePlay: () => ctx.controller && ctx.controller.togglePlayPause(),
            stops: [
              {
                label: 'obtener_fecha()',
                file: 'Cocinaapp/views.py',
                lines: [[19, 30]],
                scrollTo: 19,
                explain: '<strong>Recibe:</strong> GET ?fecha. <strong>Procesa:</strong> si falta o falla date.fromisoformat(), emite messages.warning y devuelve timezone.localdate() (America/Santiago).',
              },
              {
                label: 'lista_pedidos()',
                file: 'Cocinaapp/views.py',
                lines: [[32, 54]],
                scrollTo: 32,
                explain: '<strong>Valida estado:</strong> solo acepta pendiente, en_preparacion o preparado. Calcula los 4 contadores sobre pedidos_del_dia (confirmados) y renderiza pedidos.html.',
              },
            ],
          });
        },
      },

      /* STATION 7: CODE CINEMA #3 — SERVICES.PY CAMBIAR_ESTADO_PEDIDO */
      {
        render(el) {
          el.innerHTML = `<div class="code-stage" id="cc-11"></div>`;
          ctx.state.cc11 = new window.KL.CodeCinema(el.querySelector('#cc-11'), {
            fontSize: 19,
            onSelectStop: (k) => ctx.controller && ctx.controller.goToStep(k),
            onPrev: () => ctx.controller && ctx.controller.prev(),
            onNext: () => ctx.controller && ctx.controller.next(),
            onTogglePlay: () => ctx.controller && ctx.controller.togglePlayPause(),
            stops: [
              {
                label: 'Rol y transacción',
                file: 'Cocinaapp/services.py',
                lines: [[29, 37]],
                scrollTo: 29,
                explain: '<strong>@transaction.atomic:</strong> valida rol Cocina (doble barrera), obtiene el pedido y bloquea pedidos cancelados antes de mutar registros.',
              },
              {
                label: 'Avance / Retroceso',
                file: 'Cocinaapp/services.py',
                lines: [[38, 54]],
                scrollTo: 38,
                explain: '<strong>Regla ±1 paso:</strong> rechaza saltos o repetidos con ValueError. Si es retroceso, exige <code>justificacion.strip()</code> no vacío.',
              },
              {
                label: '3 escrituras atómicas',
                file: 'Cocinaapp/services.py',
                lines: [[55, 72]],
                scrollTo: 55,
                explain: '<strong>Commit conjunto:</strong> crea EstadoPreparacion, actualiza Pedido.estado_preparacion e inserta en Historial dentro de la misma transacción.',
              },
            ],
          });
        },
      },
    ];

    /* 20 NARRATIVE SCENES MAPPED TO STATIONS 0..15 WITH REVERSIBLE SUB-STEPS */
    const scenesPart1 = [
      {
        id: '01',
        stationIndex: 0,
        chapter: 0,
        eye: 'PRESENTACIÓN TÉCNICA · INACAP',
        title: 'QUICKLUNCH — Módulo C',
        desc: 'Sistema QuickLunch para operación diaria de Cocina en Django y MySQL.',
        req: '',
        dark: false,
        steps: [{ label: 'Portada QUICKLUNCH', run: null }],
      },
      {
        id: '02',
        stationIndex: 1,
        chapter: 0,
        eye: 'CONTEXTO OPERATIVO',
        title: 'De comandas dispersas a producción exacta',
        desc: 'Cocina recibe pedidos confirmados y excluye los cancelados sin eliminarlos.',
        req: '§1–§2 Informe',
        dark: false,
        steps: [
          {
            label: 'Comandas del día (#101–#105)',
            expectedChoreoMs: 4200,
            async run(st, cam, runId, meta) {
              cam.hideVisor();
              if (ctx.state.s02SetScope) ctx.state.s02SetScope(true, false);
              const cards = st.querySelectorAll('.ticket-card');
              cards.forEach((c) => c.classList.remove('hi'));
              if (!meta.fromSceneFlight) {
                if (!(await cam.moveToStation(1, 850, runId, true))) return;
              }
              if (meta.direction === 'prev') {
                const cancelledCard = cards[3];
                if (cancelledCard) {
                  cancelledCard.classList.add('hi');
                  if (!(await cam.sleep(1150, runId))) return;
                  cancelledCard.classList.remove('hi');
                }
                return;
              }
              if (!(await cam.sleep(450, runId))) return;
              for (const c of cards) {
                if (!cam.isRunValid(runId)) return;
                c.classList.add('hi');
                if (!(await cam.sleep(1150, runId))) return;
                c.classList.remove('hi');
              }
            },
          },
          {
            label: 'Dentro del alcance',
            expectedChoreoMs: 1200,
            async run(st, cam, runId) {
              st.querySelectorAll('.ticket-card').forEach((c) => c.classList.remove('hi'));
              if (ctx.state.s02SetScope) ctx.state.s02SetScope(true, true);
              await cam.aim(st, st.querySelector('.scope-strip'), { zoom: 1.14, ms: 950, runId });
            },
          },
          {
            label: 'Fuera de alcance',
            expectedChoreoMs: 1200,
            async run(st, cam, runId) {
              st.querySelectorAll('.ticket-card').forEach((c) => c.classList.remove('hi'));
              if (ctx.state.s02SetScope) ctx.state.s02SetScope(false, true);
              await cam.aim(st, st.querySelector('.scope-strip'), {
                zoom: 1.14,
                ms: 850,
                runId,
                forceZoomArc: true,
              });
            },
          },
        ],
      },
      {
        id: '03',
        stationIndex: 2,
        chapter: 1,
        eye: 'ARQUITECTURA DJANGO + MYSQL',
        title: 'Arquitectura real por capas',
        desc: 'Flujo secuencial entre rutas, decorador de rol, vistas, servicios y MySQL.',
        req: '§7 Informe',
        dark: false,
        steps: [
          {
            label: '7.1 Consulta GET',
            expectedChoreoMs: 1800,
            async run(_st, cam, runId, meta) {
              if (!meta.fromSceneFlight) {
                if (!(await cam.moveToStation(2, 800, runId, true))) return;
              }
              if (ctx.state.s03RunFlow) await ctx.state.s03RunFlow('get', runId, false);
            },
          },
          {
            label: '7.2 Cambio POST',
            expectedChoreoMs: 1800,
            async run(st, cam, runId) {
              cam.pulseTabZoom(st, st.querySelector('#s03-flow-nodes'), { zoom: 1.05, ms: 750, runId });
              if (ctx.state.s03RunFlow) await ctx.state.s03RunFlow('post', runId, false);
            },
          },
          {
            label: 'Bloqueo HTTP 403',
            expectedChoreoMs: 1500,
            async run(st, cam, runId) {
              cam.pulseTabZoom(st, st.querySelector('#s03-flow-nodes'), { zoom: 1.08, ms: 750, runId });
              if (ctx.state.s03RunFlow) await ctx.state.s03RunFlow('deny', runId, false);
            },
          },
        ],
      },
      {
        id: '04',
        stationIndex: 3,
        chapter: 1,
        eye: 'MODELADO 4+1 DEL INFORME',
        title: 'Tres vistas críticas a pantalla completa',
        desc: 'Modelo ER (Fig. 1), Actividad del cambio de estado (Fig. 2) y Casos de uso (Fig. 3).',
        req: '§8–§11 Informe',
        dark: false,
        steps: [
          {
            label: 'Fig. 1 · Modelo ER',
            expectedChoreoMs: 900,
            async run(st, cam, runId, meta) {
              if (ctx.state.s04PickDiag) ctx.state.s04PickDiag('erd');
              if (!meta.fromSceneFlight) {
                await cam.pulseTabZoom(st, st.querySelector('.diagram-stage'), { zoom: 1.03, ms: 750, runId });
              }
            },
          },
          {
            label: 'Fig. 2 · Actividad Estado',
            expectedChoreoMs: 900,
            async run(st, cam, runId) {
              if (ctx.state.s04PickDiag) ctx.state.s04PickDiag('act');
              await cam.pulseTabZoom(st, st.querySelector('.diagram-stage'), { zoom: 1.04, ms: 750, runId });
            },
          },
          {
            label: 'Fig. 3 · Casos de Uso',
            expectedChoreoMs: 900,
            async run(st, cam, runId) {
              if (ctx.state.s04PickDiag) ctx.state.s04PickDiag('uc');
              await cam.pulseTabZoom(st, st.querySelector('.diagram-stage'), { zoom: 1.04, ms: 750, runId });
            },
          },
        ],
      },
      {
        id: '05',
        stationIndex: 4,
        chapter: 2,
        eye: 'INTERFAZ REAL · PEDIDOS.HTML',
        title: 'Panel Principal de Cocina a pantalla completa',
        desc: 'Vista operativa /cocina/: barra lateral persistente, métricas y listado de confirmados.',
        req: 'RF-C01 · RF-C02',
        dark: false,
        onExit() {
          if (ctx.state.cocinaApp) ctx.state.cocinaApp.setPng(false);
        },
        steps: [
          {
            label: 'Vista completa /cocina/',
            expectedChoreoMs: 1100,
            async run(_st, cam, runId, meta) {
              sim.reset();
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: null, showingPng: false });
              if (!meta.fromSceneFlight) {
                await cam.moveToStation(4, 900, runId, true);
              }
            },
          },
          {
            label: 'Menú lateral de Cocina',
            expectedChoreoMs: 1400,
            async run(st, cam, runId) {
              ctx.state.cocinaApp.setPng(false);
              const sidebar = st.querySelector('[data-ql="sidebar"]');
              if (sidebar) await cam.aim(st, sidebar, { zoom: 1.4, ms: 1200, runId });
            },
          },
          {
            label: 'Captura real Django PNG',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (!(await cam.moveToStation(4, 950, runId, true))) return;
              ctx.state.cocinaApp.setPng(true);
            },
          },
        ],
      },
      {
        id: '06',
        stationIndex: 4,
        chapter: 2,
        eye: 'GESTIÓN DE PEDIDOS · RF-C01',
        title: 'Métricas y pedidos confirmados (#101–#104)',
        desc: 'Cada fila une auth_user y DetallePedido. El cancelado #105 permanece en BD pero se excluye.',
        req: 'RF-C01 · RN04',
        dark: false,
        steps: [
          {
            label: 'Tarjetas de resumen',
            expectedChoreoMs: 1400,
            async run(st, cam, runId) {
              sim.reset();
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: 101, showingPng: false });
              const stats = st.querySelector('[data-ql="stats"]');
              if (stats) await cam.aim(st, stats, { zoom: 1.25, ms: 1200, runId });
            },
          },
          {
            label: 'Detalle Pedido #101',
            expectedChoreoMs: 1400,
            async run(st, cam, runId) {
              sim.reset();
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: 101, showingPng: false });
              const row101 = st.querySelector('[data-row-id="101"]');
              if (row101) await cam.aim(st, row101, { zoom: 1.38, ms: 1250, runId });
            },
          },
        ],
      },
      {
        id: '07',
        stationIndex: 5,
        chapter: 2,
        eye: 'IMPLEMENTACIÓN · SEGURIDAD Y ORM',
        title: 'Decorador @rol_requerido y consulta de pedidos',
        desc: 'Control de acceso en servidor (HTTP 302/403) y precarga ORM sin consultas N+1.',
        req: 'RN07 · RF-C01',
        dark: true,
        steps: [
          {
            label: '1. decorators.py',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId, meta) {
              if (ctx.state.cc07) ctx.state.cc07.goToStop(0, Boolean(meta.fromSceneFlight));
              await cam.sleep(600, runId);
            },
          },
          {
            label: '2. services.py (consulta)',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc07) ctx.state.cc07.goToStop(1, false);
              await cam.sleep(850, runId);
            },
          },
        ],
        onExit() {
          if (ctx.state.cc07) ctx.state.cc07.stopTour();
        },
      },
      {
        id: '08',
        stationIndex: 4,
        chapter: 2,
        eye: 'FILTRO Y CALENDARIO · /COCINA/',
        title: 'Validación ISO de fechas y calendario',
        desc: 'El cursor prueba una fecha inválida, observa el aviso y luego selecciona 22/11/2026.',
        req: 'RF-C01 · RF-C08',
        dark: false,
        steps: [
          {
            label: 'Filtros de fecha y estado',
            expectedChoreoMs: 1300,
            async run(st, cam, runId) {
              sim.reset();
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: null, showingPng: false });
              const filters = st.querySelector('[data-ql="filters"]');
              if (filters) await cam.aim(st, filters, { zoom: 1.35, ms: 1200, runId });
            },
          },
          {
            label: 'Validación fecha inválida',
            expectedChoreoMs: 3200,
            async run(st, cam, runId) {
              sim.reset();
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: null, showingPng: false });
              const filters = st.querySelector('[data-ql="filters"]');
              if (filters && !(await cam.aim(st, filters, { zoom: 1.35, ms: 800, runId }))) return;

              const dateInp = st.querySelector('[data-ql="date-input"]');
              if (!(await cam.moveCursorTo(st, dateInp, runId, { click: true }))) return;
              if (!(await cam.typeInto(dateInp, '2026-99-99', runId, 40))) return;

              const searchBtn = st.querySelector('[data-ql="search-btn"]');
              if (!(await cam.moveCursorTo(st, searchBtn, runId, { click: true }))) return;
              ctx.state.cocinaApp.applyDateInput();
            },
          },
          {
            label: 'Selección 22/11/2026 en calendario',
            expectedChoreoMs: 3600,
            async run(st, cam, runId) {
              ctx.state.cocinaApp.setView({ showCal: true });
              const cal = st.querySelector('[data-ql="calendar-popup"]');
              if (cal && !(await cam.aim(st, cal, { zoom: 1.48, ms: 1050, runId }))) return;
              if (!(await cam.sleep(450, runId))) return;

              const day22 = st.querySelector('[data-cal-iso="2026-11-22"]');
              if (!(await cam.moveCursorTo(st, day22, runId, { click: true }))) return;
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', alertHtml: '', showCal: false });

              const table = st.querySelector('[data-ql="table"]');
              if (table) await cam.aim(st, table, { zoom: 1.15, ms: 1150, runId });
            },
          },
        ],
      },
      {
        id: '09',
        stationIndex: 6,
        chapter: 2,
        eye: 'IMPLEMENTACIÓN · VIEWS.PY',
        title: 'Validación estricta con date.fromisoformat',
        desc: 'obtener_fecha() y lista_pedidos() evitan errores 500 y fechas corruptas.',
        req: 'RF-C01 · RN06',
        dark: true,
        steps: [
          {
            label: '1. obtener_fecha()',
            expectedChoreoMs: 1000,
            async run(_st, cam, runId, meta) {
              if (ctx.state.cc09) ctx.state.cc09.goToStop(0, Boolean(meta.fromSceneFlight));
              await cam.sleep(600, runId);
            },
          },
          {
            label: '2. lista_pedidos()',
            expectedChoreoMs: 1200,
            async run(_st, cam, runId) {
              if (ctx.state.cc09) ctx.state.cc09.goToStop(1, false);
              await cam.sleep(850, runId);
            },
          },
        ],
        onExit() {
          if (ctx.state.cc09) ctx.state.cc09.stopTour();
        },
      },
      {
        id: '10',
        stationIndex: 4,
        chapter: 2,
        eye: 'CICLO DE PREPARACIÓN · SIMULACIÓN LOCAL',
        title: 'Avance +1 y retroceso con justificación',
        desc: 'El cursor avanza #101 a En preparación y escribe un motivo para retroceder #102.',
        req: 'RF-C04 · RF-C06 · RN09',
        dark: false,
        steps: [
          {
            label: 'Avance +1 en Pedido #101',
            expectedChoreoMs: 2800,
            async run(st, cam, runId) {
              sim.reset();
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: 101, showingPng: false });
              const row101 = st.querySelector('[data-row-id="101"]');
              if (row101 && !(await cam.aim(st, row101, { zoom: 1.38, ms: 1150, runId }))) return;
              const advBtn = st.querySelector('[data-row-id="101"] [data-act="advance"]');
              if (!(await cam.moveCursorTo(st, advBtn, runId, { click: true }))) return;
              ctx.state.cocinaApp.advance(101, 'en_preparacion');
            },
          },
          {
            label: 'Retroceso justificado en #102',
            expectedChoreoMs: 3600,
            async run(st, cam, runId) {
              sim.reset();
              sim.cambiarEstadoPedido(101, 'en_preparacion');
              ctx.state.cocinaApp.setView({ fecha: '2026-11-22', estado: '', alertHtml: '', showCal: false, hlId: 102, showingPng: false });
              const row102 = st.querySelector('[data-row-id="102"]');
              if (row102 && !(await cam.aim(st, row102, { zoom: 1.38, ms: 1150, runId }))) return;
              const reasonInp = st.querySelector('[data-reason-for="102"]');
              if (!(await cam.moveCursorTo(st, reasonInp, runId, { click: true }))) return;
              if (!(await cam.typeInto(reasonInp, 'Falta guarnición caliente', runId, 40))) return;

              const rbBtn = st.querySelector('[data-row-id="102"] [data-act="rollback"]');
              if (!(await cam.moveCursorTo(st, rbBtn, runId, { click: true }))) return;
              ctx.state.cocinaApp.rollback(102, 'pendiente', 'Falta guarnición caliente');
            },
          },
        ],
      },
    ];

    return { stations, scenesPart1 };
  };
})();
