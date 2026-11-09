/* About page, personal board: scales the 1360x960 design stage to the
   board width and lets visitors drag anything around on desktop.
   Positions are remembered per visitor in localStorage (wrapped, optional);
   "Tidy up" puts everything back. Below 1000px the board is a static
   collage (board.css) and dragging is off. */
(function () {
  const board = document.querySelector('[data-board]');
  if (!board) return;
  const items = Array.from(board.querySelectorAll('[data-board-item]'));
  const resetBtn = board.querySelector('[data-board-reset]');
  const KEY = 'about-board-v11';
  const STAGE_W = 1360, STAGE_H = 960;
  const desktop = window.matchMedia('(min-width: 1000px)');

  // Page-wide dotted canvas: fades in while the board section sits across
  // the middle of the viewport (same rule as the SEO case's dark band).
  const section = document.querySelector('[data-board-section]');
  if (section) {
    const dots = document.createElement('div');
    dots.className = 'page-dots';
    dots.setAttribute('aria-hidden', 'true');
    document.body.prepend(dots);
    const updateBg = () => {
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const on = r.top < vh * 0.6 && r.bottom > vh * 0.4;
      document.body.classList.toggle('is-board-bg', on);
    };
    window.addEventListener('scroll', updateBg, { passive: true });
    window.addEventListener('resize', updateBg);
    updateBg();
  }

  let scale = 1;
  const fit = () => {
    scale = desktop.matches ? board.clientWidth / STAGE_W : 1;
    board.style.setProperty('--s', scale);
  };
  fit();
  window.addEventListener('resize', fit);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(board);

  // defaults come from the inline --x/--y in the markup
  const defaults = {};
  items.forEach((el, i) => {
    defaults[el.dataset.boardItem] = {
      x: parseFloat(el.style.getPropertyValue('--x')),
      y: parseFloat(el.style.getPropertyValue('--y')),
    };
    el.style.zIndex = i + 1;
  });
  let top = items.length + 1;

  const place = (el, x, y) => {
    el.style.setProperty('--x', x + 'px');
    el.style.setProperty('--y', y + 'px');
  };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) items.forEach((el) => {
      const p = saved[el.dataset.boardItem];
      if (p && isFinite(p.x) && isFinite(p.y)) place(el, p.x, p.y);
    });
  } catch (e) { /* storage blocked */ }

  const save = () => {
    const out = {};
    items.forEach((el) => {
      out[el.dataset.boardItem] = {
        x: parseFloat(el.style.getPropertyValue('--x')),
        y: parseFloat(el.style.getPropertyValue('--y')),
      };
    });
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* ignore */ }
  };

  items.forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (!desktop.matches) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Pluto's buttons and screen stay clickable
      if (e.target.closest('button, canvas, textarea')) return;
      e.preventDefault();

      const startX = parseFloat(el.style.getPropertyValue('--x'));
      const startY = parseFloat(el.style.getPropertyValue('--y'));
      const px = e.clientX, py = e.clientY;
      const w = el.offsetWidth, h = el.offsetHeight;
      // Drag area is the whole dotted section (heading area and side gutters
      // included), not just the stage. Converted to stage coordinates.
      const area = (section || board).getBoundingClientRect();
      const stageBox = board.getBoundingClientRect();
      const minX = (area.left - stageBox.left) / scale + 40 - w;
      const maxX = (area.right - stageBox.left) / scale - 40;
      const minY = (area.top - stageBox.top) / scale + 8;
      const maxY = (area.bottom - stageBox.top) / scale - 60;
      el.style.zIndex = ++top;
      el.classList.add('is-dragging');

      const onMove = (ev) => {
        const nx = startX + (ev.clientX - px) / scale;
        const ny = startY + (ev.clientY - py) / scale;
        // keep at least 40px of the item inside the section
        place(el,
          Math.round(Math.max(minX, Math.min(maxX, nx))),
          Math.round(Math.max(minY, Math.min(maxY, ny))));
      };
      const onUp = () => {
        el.classList.remove('is-dragging');
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        save();
      };
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    });
  });

  // "Your turn" note: drafts are kept locally, Send opens an email to Diana
  const wish = board.querySelector('.sticky--wish');
  if (wish) {
    const input = wish.querySelector('.sticky__input');
    const send = wish.querySelector('.sticky__send');
    const DRAFT = 'about-board-wish';
    try { input.value = localStorage.getItem(DRAFT) || ''; } catch (e) { /* ignore */ }
    const sync = () => {
      send.disabled = !input.value.trim();
      send.textContent = 'Send to Diana';
      try { localStorage.setItem(DRAFT, input.value); } catch (e) { /* ignore */ }
    };
    input.addEventListener('input', sync);
    sync();

    // Diana's cursor comes over to watch while someone writes a note
    const cursor = board.querySelector('.board-cursor');
    if (cursor) {
      let leaveTimer = null;
      const eyes = cursor.querySelector('.board-cursor__eyes');
      const look = (px, py) => {
        eyes.style.setProperty('--px', px + 'px');
        eyes.style.setProperty('--py', py + 'px');
      };
      const watch = () => {
        if (!desktop.matches) return;
        clearTimeout(leaveTimer);
        if (!cursor.classList.contains('is-watching')) {
          // freeze the cursor where the wander animation has it, then glide
          cursor.style.transform = getComputedStyle(cursor).transform;
          cursor.classList.add('is-watching');
          void cursor.offsetWidth;
        }
        const x = parseFloat(wish.style.getPropertyValue('--x')) + wish.offsetWidth + 14;
        const y = parseFloat(wish.style.getPropertyValue('--y')) + 70;
        cursor.style.transform = `translate(${x}px, ${y}px)`;
        look(-2, 1);
      };
      const unwatch = () => {
        // back to the start of the wander loop, then let it loop again
        cursor.style.transform = 'translate(470px, 360px)';
        leaveTimer = setTimeout(() => {
          cursor.classList.remove('is-watching');
          cursor.style.transform = '';
        }, 950);
      };
      input.addEventListener('focus', watch);
      input.addEventListener('blur', unwatch);
      // pupils dart toward the text with every keystroke
      input.addEventListener('input', () => {
        const lines = input.value.split('\n').length + Math.floor(input.value.length / 26);
        look(-3 + Math.random() * 1.5, Math.min(2, -1 + lines * 0.6) + (Math.random() - 0.5));
      });
    }
    send.addEventListener('click', () => {
      const text = input.value.trim();
      if (!text) return;
      const url = 'mailto:tiart.diana@gmail.com'
        + '?subject=' + encodeURIComponent('A note from your portfolio')
        + '&body=' + encodeURIComponent(text);
      window.location.href = url;
      send.textContent = 'Thank you!';
    });
  }

  if (resetBtn) resetBtn.addEventListener('click', () => {
    items.forEach((el, i) => {
      const d = defaults[el.dataset.boardItem];
      place(el, d.x, d.y);
      el.style.zIndex = i + 1;
    });
    top = items.length + 1;
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  });

})();
