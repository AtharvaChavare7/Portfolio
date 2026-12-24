(() => {
  const deck = document.querySelector('.deck');
  const fit = () => { deck.style.zoom = document.documentElement.clientWidth / 1920; };
  fit();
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
