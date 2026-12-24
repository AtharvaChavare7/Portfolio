(() => {
  const deck = document.querySelector('.deck');
  // Laptop: the 1920px deck scales to the window. Phone: it opens at the full 1920px and you pan around;
  // the corner button switches between full size and the whole width.
  const root = document.documentElement;
  const button = document.querySelector('.size-toggle');
  let full = true;
  const fit = () => {
    const small = root.clientWidth < 900;
    root.classList.toggle('is-full', small && full);
    deck.style.zoom = (small && full ? 1920 : root.clientWidth) / 2122;
    button.textContent = full ? 'Fit to screen' : 'Full size';
  };
  const centre = () => { root.scrollLeft = (1920 - root.clientWidth) / 2; };
  button.addEventListener('click', () => {
    const at = root.scrollTop / root.scrollHeight;
    full = !full;
    fit();
    root.scrollTop = at * root.scrollHeight;
    if (full) centre();
  });
  fit();
  if (root.classList.contains('is-full')) centre();
  addEventListener('resize', fit);

  document.querySelectorAll('[data-compare]').forEach((box) => {
    const input = box.querySelector('.compare__input');
    const set = () => box.style.setProperty('--at', input.value + '%');
    input.addEventListener('input', set);
    set();
  });

  // Research pop-ups
  let opener = null;
  const close = () => {
    document.querySelectorAll('[data-popup-panel]').forEach((p) => { p.hidden = true; });
    document.documentElement.classList.remove('no-scroll');
    if (opener) opener.focus({ preventScroll: true });
    opener = null;
  };
  document.querySelectorAll('[data-popup]').forEach((btn) => btn.addEventListener('click', () => {
    const panel = document.querySelector(`[data-popup-panel="${btn.dataset.popup}"]`);
    opener = btn;
    panel.hidden = false;
    document.documentElement.classList.add('no-scroll');
    panel.querySelector('.popup__close').focus({ preventScroll: true });
  }));
  document.querySelectorAll('[data-popup-close]').forEach((b) => b.addEventListener('click', close));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && opener) close(); });

  // Play videos only while they are on screen
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
    if (isIntersecting && !calm) target.play().catch(() => {}); else target.pause();
  }));
  document.querySelectorAll('video').forEach((v) => { if (calm) v.removeAttribute('autoplay'); seen.observe(v); });
})();
