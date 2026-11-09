/* About page, "My approach" process line: hovering, focusing or clicking a
   stage makes it active (tabs pattern, arrow keys move between stages). */
(function () {
  const root = document.querySelector('[data-approach]');
  if (!root) return;
  const rail = root.querySelector('.approach__rail');
  const steps = Array.from(root.querySelectorAll('.approach__step'));
  const panels = steps.map((s) => document.getElementById(s.getAttribute('aria-controls')));
  const canHover = window.matchMedia('(hover: hover)');
  let active = 0;

  const activate = (i, focus) => {
    if (i === active && !focus) return;
    active = i;
    rail.style.setProperty('--active', i);
    steps.forEach((s, k) => {
      const on = k === i;
      s.classList.toggle('is-active', on);
      s.classList.toggle('is-done', k < i);
      s.setAttribute('aria-selected', String(on));
      s.tabIndex = on ? 0 : -1;
      panels[k].hidden = !on;
    });
    if (focus) steps[i].focus();
  };

  steps.forEach((s, i) => {
    s.addEventListener('click', () => activate(i));
    s.addEventListener('mouseenter', () => { if (canHover.matches) activate(i); });
    s.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { activate((i + 1) % steps.length, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { activate((i + steps.length - 1) % steps.length, true); e.preventDefault(); }
    });
  });
})();
