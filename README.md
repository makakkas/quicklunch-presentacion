# QUICKLUNCH — Módulo C: Cocina (Presentación Cinematográfica)

Presentación web interactiva, minimalista y 100% estática para exponer **QUICKLUNCH — Módulo C: Cocina (`v1.0-EV3`)**, diseñada con un escenario `1920×1080` escalable y cámara virtual continua (`#world`) que alterna entre la interfaz completa del sistema, acercamientos guiados con cursor/spotlight (`#visor`), escenas independientes de código fuente a pantalla completa (*Code Cinema*) y los diagramas 4+1 reales del informe de Ingeniería de Software (INACAP).

## Estructura de la experiencia (20 escenas en 5 capítulos)

1. **Inicio y Contexto (01–02)**: Portada cinematográfica con equipo/docente y problema operativo + alcance del Módulo C.
2. **Arquitectura 4+1 (03–04)**: Flujo por capas Django + MySQL y los 3 diagramas reales del informe (Modelo ER Fig. 1, Actividad Fig. 2 V2, Casos de Uso Fig. 3).
3. **Operación Cocina (05–12)**:
   - Interfaz completa `/cocina/` + zoom a barra lateral, métricas KPI y tabla de pedidos confirmados (`#101`–`#104`).
   - Escena de código independiente (`decorators.py` y `services.py`).
   - Demo de cámara + cursor en vivo sobre calendario, validación `obtener_fecha()` en `views.py` y máquina de estados en `services.py` con regreso al panel actualizado.
4. **Consolidado y Auditoría (13–17)**:
   - Escena estrella de 5 etapas mostrando la agregación dinámica en JavaScript (`22/11/2026` = **10 porciones** excluyendo el pedido cancelado `#105`).
   - Código independiente de `obtener_consolidado()`, regreso a `/cocina/consolidado/`, historial persistente (`EstadoPreparacion` + `Historial`) e inmutabilidad ORM.
5. **Validación y Cierre (18–20)**: Matriz `RF-C01..08`, `RN01..12`, 4 diferencias detectadas entre informe y código, suite `Cocinaapp/tests.py` (`9 / 9`) y cierre.

## Controles y modos

- `←` / `→`: Sub-paso anterior / siguiente (pestañas, diagramas, paradas de código y demos) en modo Manual o Auto.
- `Shift + ←` / `Shift + →`: Escena anterior / siguiente completa.
- `A` / `Espacio` / `P`: Iniciar / pausar **Modo Automático** (velocidad `1x` / `1.5x` / `2x`).
- `E`: **Modo Exploración** (oculta la cápsula inferior para interactuar libremente con la interfaz, calendario, simulador de estados y selector de fechas).
- `M`: Índice visual de las 20 escenas.
- `F`: Pantalla completa · `Esc`: Cerrar modal o salir de exploración/pantalla completa.

## Publicación en GitHub Pages

1. Sube el contenido de `quicklunch-presentation/` a la raíz o carpeta publicada de tu repositorio en GitHub.
2. En **Settings → Pages**, selecciona la rama y carpeta (`/ (root)` o `/docs`).
3. El archivo `.nojekyll` y las rutas relativas (`./css/...`, `./js/...`, `./assets/...`, `./data/...`) aseguran compatibilidad en subrutas de GitHub Pages y apertura local directa desde `index.html`.
