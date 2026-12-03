/* Demos & Local Simulation Engine (Never writes to external DB) */
(function () {
  window.KL = window.KL || {};

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  class CocinaSimulator {
    constructor(projectData) {
      this.raw = projectData;
      this.reset();
    }

    reset() {
      this.orders = cloneData(this.raw.orders || []);
      this.estadoLog = cloneData(this.raw.estadoPreparacionLog || []);
      this.historialLog = cloneData(this.raw.historialGeneralLog || []);
      this.nextEstadoId = this.estadoLog.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      this.nextHistId = this.historialLog.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      this.activeUser = 'cocina_demo1';
    }

    getOrderById(id) {
      return this.orders.find((o) => o.id === Number(id)) || null;
    }

    getConfirmedOrders(fecha, estadoPrep = '') {
      let list = this.orders.filter(
        (o) => o.fecha_servicio === fecha && o.estado === 'confirmado'
      );
      if (['pendiente', 'en_preparacion', 'preparado'].includes(estadoPrep)) {
        list = list.filter((o) => o.estado_preparacion === estadoPrep);
      }
      return list.slice().sort((a, b) => a.id - b.id);
    }

    getAllOrdersForDate(fecha) {
      return this.orders
        .filter((o) => o.fecha_servicio === fecha)
        .slice()
        .sort((a, b) => a.id - b.id);
    }

    getDayCounters(fecha) {
      const confirmed = this.orders.filter(
        (o) => o.fecha_servicio === fecha && o.estado === 'confirmado'
      );
      return {
        totalConfirmados: confirmed.length,
        pendientes: confirmed.filter((o) => o.estado_preparacion === 'pendiente').length,
        enPreparacion: confirmed.filter((o) => o.estado_preparacion === 'en_preparacion').length,
        preparados: confirmed.filter((o) => o.estado_preparacion === 'preparado').length,
        cancelados: this.orders.filter(
          (o) => o.fecha_servicio === fecha && o.estado === 'cancelado'
        ).length,
      };
    }

    /* Equivalente exacto en JS a Cocinaapp/services.py:obtener_consolidado */
    getConsolidado(fecha) {
      const confirmed = this.getConfirmedOrders(fecha);
      const map = new Map();

      confirmed.forEach((order) => {
        (order.detalles || []).forEach((det) => {
          const key = `${det.producto_id}::${det.producto_nombre}`;
          if (!map.has(key)) {
            map.set(key, {
              producto_id: det.producto_id,
              producto__nombre: det.producto_nombre,
              total: 0,
            });
          }
          map.get(key).total += Number(det.cantidad) || 0;
        });
      });

      const items = Array.from(map.values()).sort((a, b) =>
        a.producto__nombre.localeCompare(b.producto__nombre, 'es')
      );
      const totalPorciones = items.reduce((acc, it) => acc + it.total, 0);
      return { items, totalPorciones };
    }

    /* Equivalente local simulado a Cocinaapp/services.py:cambiar_estado_pedido */
    cambiarEstadoPedido(pedidoId, nuevoEstado, justificacion = '', usuario = null) {
      const pedido = this.getOrderById(pedidoId);
      if (!pedido) {
        return { ok: false, error: 'El pedido no existe.' };
      }
      if (pedido.estado !== 'confirmado') {
        return { ok: false, error: 'No se puede cambiar un pedido cancelado.' };
      }

      const actual = pedido.estado_preparacion;
      const motivo = String(justificacion || '').trim();

      const avance =
        (actual === 'pendiente' && nuevoEstado === 'en_preparacion') ||
        (actual === 'en_preparacion' && nuevoEstado === 'preparado');

      const retroceso =
        (actual === 'preparado' && nuevoEstado === 'en_preparacion') ||
        (actual === 'en_preparacion' && nuevoEstado === 'pendiente');

      if (!avance && !retroceso) {
        return { ok: false, error: 'El cambio de estado no está permitido.' };
      }

      if (retroceso && !motivo) {
        return {
          ok: false,
          error: 'Debes escribir una justificación para retroceder el estado.',
        };
      }

      const actor = usuario || this.activeUser;
      const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');

      const evEstado = {
        id: this.nextEstadoId++,
        pedido_id: pedido.id,
        estado_anterior: actual,
        estado_nuevo: nuevoEstado,
        usuario: actor,
        fecha_hora: nowStr,
        justificacion: motivo,
        simulated: true,
      };
      this.estadoLog.unshift(evEstado);

      pedido.estado_preparacion = nuevoEstado;

      const evHist = {
        id: this.nextHistId++,
        usuario: actor,
        entidad: `Pedido ${pedido.id}`,
        accion: `Estado cambiado de ${actual} a ${nuevoEstado}`,
        fecha_hora: nowStr,
        simulated: true,
      };
      this.historialLog.unshift(evHist);

      return {
        ok: true,
        pedido,
        evEstado,
        evHist,
        isRollback: retroceso,
        message: 'El estado del pedido se actualizó correctamente (simulación local).',
      };
    }

    getPedidoHistory(pedidoId) {
      return this.estadoLog
        .filter((e) => e.pedido_id === Number(pedidoId))
        .slice()
        .sort((a, b) => b.id - a.id);
    }

    getGeneralLogs(fecha = '') {
      let cambios = this.estadoLog.slice();
      if (fecha) {
        const idsFecha = new Set(
          this.orders.filter((o) => o.fecha_servicio === fecha).map((o) => o.id)
        );
        cambios = cambios.filter((c) => idsFecha.has(c.pedido_id));
      }
      return {
        cambios: cambios.slice(0, 50),
        generales: this.historialLog.slice(0, 50),
      };
    }

    validateDateInput(rawStr) {
      const s = String(rawStr || '').trim();
      const defaultDate = '2026-11-22';
      if (!s) {
        return { valid: true, fecha: defaultDate, warning: '' };
      }
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (!m) {
        return {
          valid: false,
          fecha: defaultDate,
          warning: 'La fecha no es válida. Se mostrarán los pedidos de hoy.',
        };
      }
      const dt = new Date(`${s}T00:00:00Z`);
      if (
        Number.isNaN(dt.getTime()) ||
        dt.getUTCFullYear() !== Number(m[1]) ||
        dt.getUTCMonth() + 1 !== Number(m[2]) ||
        dt.getUTCDate() !== Number(m[3])
      ) {
        return {
          valid: false,
          fecha: defaultDate,
          warning: 'La fecha no es válida. Se mostrarán los pedidos de hoy.',
        };
      }
      return { valid: true, fecha: s, warning: '' };
    }
  }

  window.KL.formatDateCL = function (iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };

  window.KL.estadoLabel = function (est) {
    if (est === 'pendiente') return 'Pendiente';
    if (est === 'en_preparacion') return 'En preparación';
    if (est === 'preparado') return 'Preparado';
    return est;
  };

  window.KL.estadoClass = function (est) {
    if (est === 'pendiente') return 'status-pendiente';
    if (est === 'en_preparacion') return 'status-preparacion';
    if (est === 'preparado') return 'status-preparado';
    return 'status-retroceso';
  };

  window.KL.CocinaSimulator = CocinaSimulator;
})();
