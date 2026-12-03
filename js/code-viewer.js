/* CodeCinema: Escena independiente a pantalla completa con scroll rAF suave, paradas, zoom y selector de archivo */
(function () {
  window.KL = window.KL || {};

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function highlightLine(rawLine, lang) {
    if (lang === 'python') return highlightPython(rawLine);
    if (lang === 'django-html') return highlightDjangoHtml(rawLine);
    if (lang === 'sql') return highlightSql(rawLine);
    if (lang === 'css') return highlightCss(rawLine);
    return escapeHtml(rawLine);
  }

  function highlightPython(line) {
    const tokens = [];
    const store = (cls, text) => {
      const idx = tokens.length;
      tokens.push(`<span class="${cls}">${escapeHtml(text)}</span>`);
      return `@@KLTOK_${idx}_END@@`;
    };

    let work = line.replace(/(#.*)$/, (m) => store('tok-cmt', m));
    work = work.replace(/(@"[^"]*"|@'[^']*'|f?"(?:[^"\\]|\\.)*"|f?'(?:[^'\\]|\\.)*')/g, (m) => {
      if (m.startsWith('@')) return m;
      return store('tok-str', m);
    });
    work = work.replace(/(^\s*@[A-Za-z_][\w.]*)/g, (m) => store('tok-dec', m));

    let escaped = escapeHtml(work);
    const kwRe = /\b(from|import|def|class|return|if|elif|else|for|in|not|and|or|try|except|raise|with|as|pass|True|False|None|super)\b/g;
    escaped = escaped.replace(kwRe, '<span class="tok-kw">$1</span>');
    escaped = escaped.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    escaped = escaped.replace(/@@KLTOK_(\d+)_END@@/g, (_, i) => tokens[Number(i)]);
    return escaped;
  }

  function highlightDjangoHtml(line) {
    const tokens = [];
    const store = (html) => {
      const idx = tokens.length;
      tokens.push(html);
      return `@@KLTOK_${idx}_END@@`;
    };

    let work = line.replace(/(\{%.*?%\}|\{\{.*?\}\})/g, (m) =>
      store(`<span class="tok-tpl">${escapeHtml(m)}</span>`)
    );
    work = work.replace(/(<!--.*?-->)/g, (m) =>
      store(`<span class="tok-cmt">${escapeHtml(m)}</span>`)
    );

    let escaped = escapeHtml(work);
    escaped = escaped.replace(
      /(&lt;\/?)([a-zA-Z0-9-]+)([^&]*?)(\/?&gt;)/g,
      (_, open, tag, attrs, close) => {
        const coloredAttrs = attrs.replace(
          /\s([a-zA-Z-]+)=("[^"]*"|'[^']*')/g,
          ' <span class="tok-attr">$1</span>=<span class="tok-str">$2</span>'
        );
        return `<span class="tok-tag">${open}${tag}</span>${coloredAttrs}<span class="tok-tag">${close}</span>`;
      }
    );
    escaped = escaped.replace(/@@KLTOK_(\d+)_END@@/g, (_, i) => tokens[Number(i)]);
    return escaped;
  }

  function highlightSql(line) {
    const tokens = [];
    const store = (cls, text) => {
      const idx = tokens.length;
      tokens.push(`<span class="${cls}">${escapeHtml(text)}</span>`);
      return `@@KLTOK_${idx}_END@@`;
    };
    let work = line.replace(/(--.*)$/, (m) => store('tok-cmt', m));
    work = work.replace(/('(?:[^'\\]|\\.)*')/g, (m) => store('tok-str', m));
    let escaped = escapeHtml(work);
    escaped = escaped.replace(
      /\b(USE|INSERT|INTO|VALUES|SELECT|FROM|JOIN|ON|WHERE|AND|OR|AS|GROUP|BY|ORDER|SUM|COUNT|CREATE|TABLE)\b/g,
      '<span class="tok-kw">$1</span>'
    );
    escaped = escaped.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    escaped = escaped.replace(/@@KLTOK_(\d+)_END@@/g, (_, i) => tokens[Number(i)]);
    return escaped;
  }

  function highlightCss(line) {
    const tokens = [];
    const store = (cls, text) => {
      const idx = tokens.length;
      tokens.push(`<span class="${cls}">${escapeHtml(text)}</span>`);
      return `@@KLTOK_${idx}_END@@`;
    };
    let work = line.replace(/(\/\*.*?\*\/)/g, (m) => store('tok-cmt', m));
    let escaped = escapeHtml(work);
    escaped = escaped.replace(/^(\s*[\.\#:a-zA-Z0-9_-][^{]*)\{/g, '<span class="tok-dec">$1</span>{');
    escaped = escaped.replace(/([a-z-]+)(\s*:\s*)([^;]+)(;?)/g, '<span class="tok-attr">$1</span>$2<span class="tok-str">$3</span>$4');
    escaped = escaped.replace(/@@KLTOK_(\d+)_END@@/g, (_, i) => tokens[Number(i)]);
    return escaped;
  }

  function smoothScrollTo(el, targetTop, duration = 780) {
    if (duration <= 0) {
      el.scrollTop = targetTop;
      return;
    }
    const startTop = el.scrollTop;
    const diff = targetTop - startTop;
    if (Math.abs(diff) < 2) return;
    const startTime = performance.now();

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function step(now) {
      const p = Math.min(1, (now - startTime) / duration);
      el.scrollTop = startTop + diff * easeInOutCubic(p);
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  class CodeCinema {
    constructor(containerEl, opts = {}) {
      this.container = containerEl;
      this.stops = opts.stops || [];
      this.baseFontSize = opts.fontSize || 19;
      this.fontSize = this.baseFontSize;
      this.userZoomOffset = 0;
      this.lastHighlightLines = [];
      this.lastScrollToLine = 1;
      this.stopIdx = 0;
      this.tourPaused = false;
      this.tourTimer = null;
      this.onSelectStop = opts.onSelectStop || null;
      this.onTogglePlay = opts.onTogglePlay || null;
      this.onPrev = opts.onPrev || null;
      this.onNext = opts.onNext || null;
      this.currentFile = opts.defaultFile || (this.stops[0] && this.stops[0].file) || 'Cocinaapp/services.py';
      this.build();
    }

    build() {
      const files = Object.keys((window.KL_PROJECT_DATA && window.KL_PROJECT_DATA.sourceFiles) || {});

      this.container.innerHTML = `
        <div class="code-cinema-shell">
          <div class="code-cinema-bar">
            <div class="code-cinema-path">
              <span class="code-lang-tag" data-role="lang">PY</span>
              <span data-role="path">${escapeHtml(this.currentFile)}</span>
              <span style="color:#fb923c;font-size:14px;" data-role="range"></span>
            </div>
            <div class="code-cinema-controls">
              <button type="button" class="cc-btn" data-role="prev-stop">‹ Anterior</button>
              <button type="button" class="cc-btn" data-role="toggle-scroll">⏸ Pausar recorrido</button>
              <button type="button" class="cc-btn" data-role="next-stop">Siguiente ›</button>
              <button type="button" class="cc-btn" data-role="zoom-out">A-</button>
              <button type="button" class="cc-btn" data-role="zoom-fit" title="Ajustar bloque completo en pantalla">Ajustar</button>
              <button type="button" class="cc-btn" data-role="zoom-in">A+</button>
              <select class="cc-select" data-role="file-select" aria-label="Cambiar archivo fuente">
                ${files.map((f) => `<option value="${escapeHtml(f)}" ${f === this.currentFile ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="code-cinema-body" data-role="body" style="font-size:${this.fontSize}px;"></div>
          <div class="code-cinema-footer">
            <div data-role="explain" style="flex:1;"></div>
            <div class="code-stop-pills" data-role="stop-pills">
              ${this.stops
                .map(
                  (s, i) =>
                    `<button type="button" class="cc-btn ${i === 0 ? 'is-active' : ''}" data-stop-idx="${i}">${i + 1}. ${escapeHtml(s.label)}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;

      this.langEl = this.container.querySelector('[data-role="lang"]');
      this.pathEl = this.container.querySelector('[data-role="path"]');
      this.rangeEl = this.container.querySelector('[data-role="range"]');
      this.bodyEl = this.container.querySelector('[data-role="body"]');
      this.explainEl = this.container.querySelector('[data-role="explain"]');
      this.fileSelect = this.container.querySelector('[data-role="file-select"]');
      this.toggleBtn = this.container.querySelector('[data-role="toggle-scroll"]');

      this.container.querySelector('[data-role="prev-stop"]').addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onPrev) {
          this.onPrev();
          return;
        }
        if (this.onSelectStop) {
          this.onSelectStop(Math.max(0, this.stopIdx - 1));
          return;
        }
        this.stopTour();
        this.goToStop(Math.max(0, this.stopIdx - 1));
      });
      this.container.querySelector('[data-role="next-stop"]').addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onNext) {
          this.onNext();
          return;
        }
        if (this.onSelectStop) {
          this.onSelectStop(Math.min(Math.max(0, this.stops.length - 1), this.stopIdx + 1));
          return;
        }
        this.stopTour();
        this.goToStop(Math.min(Math.max(0, this.stops.length - 1), this.stopIdx + 1));
      });
      this.toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onTogglePlay) {
          this.onTogglePlay();
          return;
        }
        if (this.tourPaused) {
          this.tourPaused = false;
          this.toggleBtn.textContent = '⏸ Pausar recorrido';
          this.startTour();
        } else {
          this.stopTour();
        }
      });
      this.container.querySelector('[data-role="zoom-in"]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.userZoomOffset = Math.min(8, this.userZoomOffset + 2);
        this.fitAndScroll(this.lastHighlightLines, this.lastScrollToLine, true);
      });
      this.container.querySelector('[data-role="zoom-out"]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.userZoomOffset = Math.max(-6, this.userZoomOffset - 2);
        this.fitAndScroll(this.lastHighlightLines, this.lastScrollToLine, true);
      });
      this.container.querySelector('[data-role="zoom-fit"]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.userZoomOffset = 0;
        this.fitAndScroll(this.lastHighlightLines, this.lastScrollToLine, false);
      });
      this.fileSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        this.stopTour();
        this.userZoomOffset = 0;
        this.renderFile(e.target.value, [], 1, 'Exploración manual del archivo seleccionado.');
        this.triggerBodySwap();
      });
      this.container.querySelector('[data-role="stop-pills"]').addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-stop-idx]');
        if (!b) return;
        const idx = Number(b.dataset.stopIdx);
        if (this.onSelectStop) {
          this.onSelectStop(idx);
          return;
        }
        this.stopTour();
        this.goToStop(idx);
      });

      if (this.onSelectStop) {
        this.syncPlayButton(false);
      }

      if (this.stops.length > 0) {
        this.goToStop(0, true);
      } else {
        this.renderFile(this.currentFile, [], 1, '');
      }
    }

    renderFile(filePath, highlightLines = [], scrollToLine = 1, explainText = '', instant = false) {
      const files = (window.KL_PROJECT_DATA && window.KL_PROJECT_DATA.sourceFiles) || {};
      const fileObj = files[filePath];
      if (!fileObj) return;

      const sameFile = this.currentFile === filePath && this.bodyEl.children.length > 0;
      this.currentFile = filePath;
      this.fileSelect.value = filePath;
      this.langEl.textContent = fileObj.language === 'django-html' ? 'HTML' : fileObj.language.toUpperCase();
      this.pathEl.textContent = `QuickLunch-Modulo-C-main/${fileObj.path}`;

      const hlSet = new Set();
      (highlightLines || []).forEach((range) => {
        if (Array.isArray(range) && range.length === 2) {
          for (let l = range[0]; l <= range[1]; l++) hlSet.add(l);
        } else if (typeof range === 'number') {
          hlSet.add(range);
        }
      });

      const sorted = Array.from(hlSet).sort((a, b) => a - b);
      this.rangeEl.textContent = sorted.length
        ? sorted.length === 1
          ? `Línea ${sorted[0]}`
          : `Líneas ${sorted[0]}–${sorted[sorted.length - 1]}`
        : `${fileObj.lineCount} líneas`;

      if (sameFile) {
        this.bodyEl.querySelectorAll('.code-line').forEach((row) => {
          const ln = Number(row.dataset.line);
          const isHl = hlSet.has(ln);
          row.classList.toggle('is-highlighted', isHl);
          row.classList.toggle('is-dim', sorted.length > 0 && !isHl);
        });
      } else {
        const lines = fileObj.content.split(/\r?\n/);
        this.bodyEl.innerHTML = lines
          .map((txt, idx) => {
            const ln = idx + 1;
            const isHl = hlSet.has(ln);
            const dimCls = sorted.length > 0 && !isHl ? ' is-dim' : '';
            const hlCls = isHl ? ' is-highlighted' : '';
            return `<div class="code-line${dimCls}${hlCls}" data-line="${ln}"><span class="code-ln">${ln}</span><span class="code-src">${highlightLine(txt, fileObj.language) || '&nbsp;'}</span></div>`;
          })
          .join('');
        if (!instant) {
          this.triggerBodySwap();
        }
      }

      if (explainText) {
        this.explainEl.innerHTML = explainText;
      }

      this.lastHighlightLines = highlightLines;
      this.lastScrollToLine = scrollToLine;

      window.requestAnimationFrame(() => {
        this.fitAndScroll(highlightLines, scrollToLine, instant);
      });
    }

    fitAndScroll(highlightLines = [], scrollToLine = 1, instant = false) {
      const files = (window.KL_PROJECT_DATA && window.KL_PROJECT_DATA.sourceFiles) || {};
      const fileObj = files[this.currentFile];
      if (!fileObj || !this.bodyEl) return;

      const hlSet = new Set();
      (highlightLines || []).forEach((range) => {
        if (Array.isArray(range) && range.length === 2) {
          for (let l = range[0]; l <= range[1]; l++) hlSet.add(l);
        } else if (typeof range === 'number') {
          hlSet.add(range);
        }
      });
      const sorted = Array.from(hlSet).sort((a, b) => a - b);

      let firstLine = 1;
      let lastLine = fileObj.lineCount;
      if (fileObj.lineCount <= 26) {
        firstLine = 1;
        lastLine = fileObj.lineCount;
      } else if (sorted.length > 0) {
        firstLine = sorted[0];
        lastLine = sorted[sorted.length - 1];
      } else {
        firstLine = scrollToLine || 1;
        lastLine = Math.min(fileObj.lineCount, firstLine + 24);
      }

      const firstEl = this.bodyEl.querySelector(`[data-line="${firstLine}"]`);
      const lastEl = this.bodyEl.querySelector(`[data-line="${lastLine}"]`);
      const bodyH = this.bodyEl.clientHeight || 660;
      const availH = Math.max(240, bodyH - 36);

      let autoPx = this.baseFontSize;
      this.bodyEl.style.fontSize = `${autoPx}px`;

      if (firstEl && lastEl) {
        for (let pass = 0; pass < 3; pass++) {
          const spanH = (lastEl.offsetTop + lastEl.offsetHeight) - firstEl.offsetTop;
          if (spanH > availH) {
            if (pass === 0) {
              autoPx = Math.max(12.5, Math.floor((autoPx * (availH / spanH)) * 2) / 2);
            } else {
              autoPx = Math.max(12, autoPx - 0.5);
            }
            this.bodyEl.style.fontSize = `${autoPx}px`;
          } else {
            break;
          }
        }
      }

      this.fontSize = Math.max(12, Math.min(26, autoPx + (this.userZoomOffset || 0)));
      this.bodyEl.style.fontSize = `${this.fontSize}px`;

      if (firstEl && lastEl) {
        const topEdge = firstEl.offsetTop;
        const botEdge = lastEl.offsetTop + lastEl.offsetHeight;
        const blockH = botEdge - topEdge;
        let targetTop = 0;

        if (blockH <= bodyH - 16) {
          targetTop = (topEdge + botEdge) / 2 - bodyH / 2;
          targetTop = Math.min(targetTop, Math.max(0, topEdge - 8));
          targetTop = Math.max(targetTop, botEdge - bodyH + 8);
        } else {
          targetTop = Math.max(0, topEdge - 10);
        }

        const maxScroll = Math.max(0, this.bodyEl.scrollHeight - bodyH);
        targetTop = Math.max(0, Math.min(maxScroll, targetTop));
        smoothScrollTo(this.bodyEl, targetTop, instant ? 0 : 480);
      }
    }

    goToStop(idx, instant = false) {
      if (!this.stops.length) return;
      this.userZoomOffset = 0;
      this.stopIdx = Math.max(0, Math.min(this.stops.length - 1, idx));
      const stop = this.stops[this.stopIdx];

      this.container.querySelectorAll('[data-stop-idx]').forEach((b) => {
        b.classList.toggle('is-active', Number(b.dataset.stopIdx) === this.stopIdx);
      });

      this.renderFile(
        stop.file,
        stop.lines || [],
        stop.scrollTo || (stop.lines[0] && stop.lines[0][0]) || 1,
        stop.explain || '',
        instant
      );
    }

    syncPlayButton(isPlaying) {
      if (!this.toggleBtn || !this.onSelectStop) return;
      this.toggleBtn.textContent = isPlaying ? '⏸ Pausar auto' : '▶ Auto recorrido';
    }

    triggerBodySwap() {
      if (!this.bodyEl) return;
      this.bodyEl.classList.remove('tab-zoom-swap');
      void this.bodyEl.offsetWidth;
      this.bodyEl.classList.add('tab-zoom-swap');
    }

    async runAutoTour(cam, runId, stepMs = 2700) {
      this.clearTourTimer();
      this.tourPaused = false;
      this.toggleBtn.textContent = '⏸ Pausar recorrido';
      this.goToStop(0, true);
      if (this.stops.length <= 1) {
        await cam.sleep(1500, runId);
        return;
      }
      for (let i = 1; i < this.stops.length; i++) {
        if (!(await cam.sleep(stepMs, runId))) return;
        if (this.tourPaused) return;
        this.goToStop(i, false);
      }
      await cam.sleep(1500, runId);
    }

    startTour() {
      this.clearTourTimer();
      if (this.stops.length <= 1) return;
      this.tourPaused = false;
      this.toggleBtn.textContent = '⏸ Pausar recorrido';
      this.goToStop(0, true);
      this.tourTimer = window.setInterval(() => {
        if (this.tourPaused) return;
        const next = this.stopIdx + 1;
        if (next < this.stops.length) {
          this.goToStop(next, false);
        } else {
          this.clearTourTimer();
        }
      }, 3400);
    }

    stopTour() {
      this.tourPaused = true;
      this.toggleBtn.textContent = '▶ Reanudar recorrido';
      this.clearTourTimer();
    }

    clearTourTimer() {
      if (this.tourTimer !== null) {
        window.clearInterval(this.tourTimer);
        this.tourTimer = null;
      }
    }
  }

  window.KL.CodeCinema = CodeCinema;
})();
