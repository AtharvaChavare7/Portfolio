/* Motion for the Hotel Cross Sell deck.
   Every animation starts from, and ends on, the exact Figma layout: nothing here changes the design,
   and with reduced motion (or no JavaScript) the finished slides simply show. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deck = document.querySelector('.deck');
  const $ = (id) => deck.querySelector(`[data-figma="${id}"]`);
  const slide = (id) => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const zoom = () => parseFloat(deck.style.zoom) || 1;

  /* ---------- feel ---------- */
  const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';      // things arriving
  const SWEEP = 'cubic-bezier(0.77, 0, 0.175, 1)';  // wipes and bars
  // a real damped spring, sampled into a CSS easing curve
  const spring = (bounce = 0.25) => {
    const z = 1 - bounce, w = 14, wd = w * Math.sqrt(1 - z * z), pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * 0.95;
      pts.push((1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t))).toFixed(4));
    }
    pts[40] = '1';
    return `linear(${pts.join(',')})`;
  };
  const SPRING = CSS.supports('transition-timing-function', 'linear(0, 1)') ? spring(0.3) : OUT;
  const SOFT = CSS.supports('transition-timing-function', 'linear(0, 1)') ? spring(0.12) : OUT;

  /* ---------- one ticker for everything physical ---------- */
  const live = new Set();
  let last = 0;
  const tick = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
    last = now;
    live.forEach((fn) => { if (fn(dt) === false) live.delete(fn); });
    if (live.size) requestAnimationFrame(tick);
  };
  const run = (fn) => { if (!live.size) { last = performance.now(); requestAnimationFrame(tick); } live.add(fn); };
  const pull = (s, to, dt, k = 170, c = 20) => { s.v += (-k * (s.x - to) - c * s.v) * dt; s.x += s.v * dt; return Math.abs(s.v) > 0.01 || Math.abs(s.x - to) > 0.01; };

  /* ---------- scenes: hold the first frame, play once when the scene is reached ---------- */
  const scenes = new Map();
  const start = (el, past) => {
    const s = scenes.get(el);
    if (!s) return;
    eye.unobserve(el);
    scenes.delete(el);
    s.parts.forEach((a) => (past ? a.finish() : a.play()));
    s.then.forEach((fn) => fn());
  };
  const eye = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) start(e.target); else if (e.boundingClientRect.bottom < 0) start(e.target, true); }), { rootMargin: '0px 4000px -18% 4000px' });
  // nothing is ever left hidden: catch anything a very fast scroll jumped over, and the last stretch of the page
  let rest = 0;
  addEventListener('scroll', () => {
    clearTimeout(rest);
    rest = setTimeout(() => {
      const end = innerHeight + scrollY > document.documentElement.scrollHeight - 80;
      [...scenes.keys()].forEach((el) => { const b = el.getBoundingClientRect(); if (b.bottom < 0) start(el, true); else if (end && b.top < innerHeight) start(el); });
    }, 120);
  }, { passive: true });
  const scene = (trigger, build) => {
    if (!trigger || calm) return;
    const s = scenes.get(trigger) || { parts: [], then: [] };
    const move = (el, frames, o = {}) => {
      if (!el) return null;
      const a = el.animate(frames, { duration: 800, easing: OUT, fill: 'backwards', composite: frames[0].transform ? 'add' : 'replace', ...o });
      a.pause();
      s.parts.push(a);
      return a;
    };
    build({
      move,
      rise: (el, delay = 0, y = 36, o = {}) => { move(el, [{ transform: `translateY(${y}px)` }, { transform: 'translateY(0)' }], { delay, duration: 900, ...o }); move(el, [{ opacity: 0 }, { opacity: getComputedStyle(el || deck).opacity }], { delay, duration: 500, easing: 'ease-out' }); },
      pop: (el, delay = 0, from = 0.9) => { move(el, [{ transform: `scale(${from})` }, { transform: 'scale(1)' }], { delay, duration: 700, easing: SPRING }); move(el, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 260, easing: 'ease-out' }); },
      wipe: (el, delay = 0, from = 'left', duration = 900) => move(el, [{ clipPath: { left: 'inset(-40px 100% -40px 0)', right: 'inset(-40px 0 -40px 100%)', top: 'inset(0 -40px 100% -40px)' }[from] }, { clipPath: 'inset(-40px 0 -40px 0)' }], { delay, duration, easing: SWEEP }),
      words: (el, delay = 0, step = 45) => split(el, 'w').forEach((w, i) => { move(w, [{ transform: 'translateY(0.55em)', filter: 'blur(6px)' }, { transform: 'translateY(0)', filter: 'blur(0)' }], { delay: delay + i * step, duration: 760 }); move(w, [{ opacity: 0 }, { opacity: 1 }], { delay: delay + i * step, duration: 360, easing: 'ease-out' }); }),
      count: (el, delay = 0, duration = 1100) => { const go = counter(el); s.then.push(() => setTimeout(() => go(duration), delay)); },
      then: (fn, delay = 0) => s.then.push(() => setTimeout(fn, delay)),
    });
    if (!scenes.has(trigger)) { scenes.set(trigger, s); eye.observe(trigger); }
  };

  /* ---------- text helpers ---------- */
  // wrap words (or letters) in spans without touching spacing, links or bold parts
  const split = (el, by) => {
    if (!el) return [];
    if (el._parts) return el._parts;
    const tall = el.offsetHeight, parts = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = [];
    while (walk.nextNode()) texts.push(walk.currentNode);
    texts.forEach((t) => {
      const f = document.createDocumentFragment();
      (by === 'c' ? [...t.data] : t.data.split(/(\s+|(?<=-)(?=[A-Za-z]))/)).forEach((p) => {
        if (!p) return;
        if (/^\s+$/.test(p)) { f.append(p); return; }
        const s = document.createElement('span');
        s.className = by === 'l' ? 'ink' : 'bit';
        s.textContent = p;
        parts.push(s);
        f.append(s);
      });
      t.replaceWith(f);
    });
    // separate words can measure a hair wider: give the line that hair back so it breaks where the design does
    if (el.offsetHeight > tall + 2 && el.style.width) { el.style.width = `${parseFloat(el.style.width) + 14}px`; el.style.marginRight = '-14px'; }
    return (el._parts = parts);
  };
  const counter = (el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = null, m = null;
    while (!m && walk.nextNode()) { node = walk.currentNode; m = node.data.match(/\d+/); }
    if (!m) return () => {};
    // the number keeps its final width while it counts, so nothing around it moves
    const end = +m[0], rest = node.splitText(m.index), num = document.createElement('span');
    rest.data = rest.data.slice(m[0].length);
    num.textContent = m[0];
    rest.before(num);
    const wide = num.getBoundingClientRect().width / zoom();
    num.style.cssText = `display:inline-block;text-align:right;white-space:pre;width:${wide}px`;
    const put = (n) => { num.textContent = n; };
    put(0);
    return (ms) => { let t = 0; run((dt) => { t += dt * 1000; const p = clamp(t / ms); put(Math.round(end * (1 - (1 - p) ** 4))); return p < 1; }); };
  };

  /* ---------- scroll-linked: value eases toward the scroll position, so it never feels glued ---------- */
  const scrubs = [];
  const progress = (el, from, to) => { // 0 when el's top is at `from` of the window height, 1 at `to`
    const y = el.getBoundingClientRect().top / innerHeight;
    return clamp((y - from) / (to - from));
  };
  const scrub = (el, from, to, fn) => { if (el && !calm) scrubs.push({ el, from, to, fn, x: null }); };
  const follow = (dt) => {
    let moving = false;
    scrubs.forEach((s) => {
      const t = progress(s.el, s.from, s.to);
      const x = s.x === null ? t : s.x + (t - s.x) * (1 - Math.exp(-dt * 11));
      if (s.x === null || Math.abs(x - s.x) > 0.0004) { s.x = x; s.fn(x); moving = true; }
    });
    return moving;
  };
  addEventListener('scroll', () => run(follow), { passive: true });
  addEventListener('resize', () => run(follow));

  // words light up as you read down (one way: once lit, they stay lit)
  const light = (el, from = 0.86, to = 0.42) => {
    if (!el || calm) return;
    const bits = split(el, 'l');
    let seen = 0;
    scrub(el, from, to, (p) => {
      if (p <= seen && seen) return;
      seen = Math.max(seen, p);
      bits.forEach((b, i) => { b.style.opacity = 0.16 + 0.84 * clamp(seen * (bits.length + 5) - i, 0, 5) / 5; });
    });
  };

  /* ---------- one transform per floating object: scroll drift + pointer tilt ---------- */
  const body = (el) => {
    if (el._body) return el._body;
    const m = (el.style.transform.match(/-?[\d.e-]+/g) || []).map(Number);
    if (m.length === 6 && Math.abs(m[1]) < 0.01) { el.style.left = `${m[4]}px`; el.style.top = `${m[5]}px`; el.style.transform = ''; el.style.transformOrigin = ''; }
    const b = { y: 0, rx: 0, ry: 0, r: 0, x: 0, draw() { el.style.transform = `perspective(1600px) translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0) rotateX(${b.rx.toFixed(2)}deg) rotateY(${b.ry.toFixed(2)}deg) rotate(${b.r.toFixed(2)}deg)`; } };
    return (el._body = b);
  };
  const drift = (el, amount) => { if (!el || calm) return; const b = body(el); scrub(el.closest('.slide'), 1, -1, (p) => { b.y = (0.5 - p) * 2 * amount; b.draw(); }); };
  const hovers = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const tilt = (el, max = 7) => {
    if (!el || calm || !hovers) return;
    const b = body(el), x = { x: 0, v: 0 }, y = { x: 0, v: 0 };
    let tx = 0, ty = 0;
    const go = (dt) => { const a = pull(x, tx, dt, 90, 14), c = pull(y, ty, dt, 90, 14); b.rx = x.x; b.ry = y.x; b.draw(); return a || c; };
    const area = el.closest('.slide');
    area.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); ty = clamp((e.clientX - r.left - r.width / 2) / innerWidth, -0.5, 0.5) * 2 * max; tx = -clamp((e.clientY - r.top - r.height / 2) / innerHeight, -0.5, 0.5) * 2 * max; run(go); });
    area.addEventListener('pointerleave', () => { tx = ty = 0; run(go); });
  };

  /* ---------- paper confetti in the brand colours ---------- */
  const paper = document.createElement('canvas');
  paper.className = 'confetti';
  paper.setAttribute('aria-hidden', 'true');
  document.body.append(paper);
  const ink = paper.getContext('2d'), bits = [];
  const COLOURS = ['#257dff', '#53b2fe', '#ceddff', '#6c35c7', '#b537e6', '#ffffff'];
  const snow = (dt) => {
    ink.clearRect(0, 0, paper.width, paper.height);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.vy += 1500 * dt; b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.1 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.t += dt;
      if (b.t > b.life) { bits.splice(i, 1); continue; }
      ink.save();
      ink.globalAlpha = clamp((b.life - b.t) * 3);
      ink.translate(b.x, b.y);
      ink.rotate(b.a);
      ink.scale(1, Math.cos(b.t * b.flip));
      ink.fillStyle = b.c;
      ink.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2);
      ink.restore();
    }
    paper.hidden = !bits.length;
    return bits.length > 0;
  };
  const burst = (el, fx = 0.5, fy = 0.5, n = 46, power = 1) => {
    if (calm || !el) return;
    const r = el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio);
    paper.hidden = false;
    if (!bits.length) { paper.width = innerWidth * d; paper.height = innerHeight * d; }
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (380 + Math.random() * 720) * d * power * Math.max(0.6, zoom());
      bits.push({ x: (r.left + r.width * fx) * d, y: (r.top + r.height * fy) * d, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, va: (Math.random() - 0.5) * 12, s: (3 + Math.random() * 4) * d, c: COLOURS[i % COLOURS.length], t: 0, life: 1.3 + Math.random() * 0.9, flip: 6 + Math.random() * 8 });
    }
    run(snow);
  };

  /* ---------- the same small behaviours everywhere ---------- */
  const act = (el, label, fn) => { // make a drawn thing a real, keyboard-friendly control
    if (!el) return;
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.classList.add('acts');
    if (label) el.setAttribute('aria-label', label);
    el.addEventListener('click', fn);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
  };
  // cards with a solid ledge under them behave like keys: they lift on hover and press down
  deck.querySelectorAll('.slide div, .slide button').forEach((el) => {
    const m = getComputedStyle(el).boxShadow.match(/^(rgba?\([^)]*\)) 0px (\d+(?:\.\d+)?)px 0px (-?[\d.]+)px$/);
    if (!m || +m[2] < 4 || el.offsetWidth < 200 || el.offsetWidth > 1000) return;
    const d = +m[2];
    el.classList.add('key');
    el.style.setProperty('--up', `${-Math.min(5, d * 0.45)}px`);
    el.style.setProperty('--down', `${d - 2}px`);
    el.style.setProperty('--shade-up', `0 ${d + Math.min(5, d * 0.45)}px 0 ${m[3]}px ${m[1]}`);
    el.style.setProperty('--shade-down', `0 2px 0 ${m[3]}px ${m[1]}`);
  });
  const others = (list, on) => list.forEach((els, i) => els.forEach((el) => el && el.classList.toggle('dim', on !== null && i !== on)));

  // slide headings
  [['1:8129', '1:8130'], ['1:9062', '1:9063'], ['1:9345', '1:9346'], ['1:9464', '1:9465'], ['1:9535', '1:9536'], ['1:9587', '1:9588'], ['1:9609', '1:9610'], ['1:11695', '1:11696'], ['1:11771', '1:11772'], ['1:13750', '1:13751'], ['1:15723', '1:15724'], ['1:15750', '1:15751'], ['1:15998', '1:15999'], ['1:16293', '1:16294'], ['1:17249', '1:17250'], ['1:17275', null]]
    .forEach(([small, big]) => scene($(small), ({ words, move }) => {
      if (big) { move($(small), [{ opacity: 0, letterSpacing: '0.42em' }, { opacity: 1, letterSpacing: getComputedStyle($(small)).letterSpacing }], { duration: 900 }); words($(big), 90, 70); } else words($(small), 0, 60);
    }));

  /* ---------- waves: always rippling, faster when you scroll faster ---------- */
  if (!calm) {
    const waves = Object.entries({ '1:8124': 27.55, '1:8125': 30.57, '5:2300': 30.57, '5:2302': 28.17, '5:2304': 30.57, '5:2306': 29.1, '5:2308': 27.7, '5:2310': 27.7 }).map(([id, step], i) => {
      const a = $(id).animate([{ transform: 'translateX(0)' }, { transform: `translateX(${i % 2 ? step : -step}px)` }], { duration: step * 95, iterations: Infinity });
      const on = new IntersectionObserver(([e]) => (e.isIntersecting ? a.play() : a.pause()));
      on.observe($(id));
      return a;
    });
    let y = scrollY, speed = 1;
    const flow = (dt) => { const v = Math.abs(scrollY - y) / dt; y = scrollY; speed += (1 + Math.min(9, v / 260) - speed) * (1 - Math.exp(-dt * 5)); waves.forEach((a) => { a.playbackRate = speed; }); return speed > 1.02; };
    addEventListener('scroll', () => run(flow), { passive: true });
  }

  /* ---------- tide: a blue slide washes up over the white one before it ---------- */
  const tides = calm ? [] : [['problem', 'impact'], ['findings', 'goal']].map(([under, over]) => ({ under: slide(under), over: slide(over), inner: slide(under).firstElementChild }));
  const dock = () => tides.forEach(({ under }) => { under.style.position = 'sticky'; under.style.top = `${innerHeight / zoom() - under.offsetHeight}px`; });
  dock();
  addEventListener('resize', dock);
  tides.forEach(({ over, under, inner }) => scrub(over, 1, 0, (p) => {
    inner.style.scale = 1 - p * 0.05;
    inner.style.transformOrigin = '50% 100%';
    inner.style.opacity = 1 - p * 0.45;
    under.style.visibility = p > 0.995 ? 'hidden' : '';
  }));

  /* ===== 01 Cover ===== */
  {
    const phone = $('1:8095'), letters = split($('1:8100'), 'c');
    scene(slide('cover'), ({ move, rise, words, pop, wipe }) => {
      move(phone, [{ transform: 'translateY(-460px) rotate(-5deg)' }, { transform: 'translateY(0) rotate(0)' }], { duration: 1300, delay: 120, easing: SPRING });
      letters.forEach((l, i) => { const o = { delay: 380 + i * 38, duration: 900 }; move(l, [{ transform: 'translateY(0.7em) rotate(6deg)' }, { transform: 'translateY(0) rotate(0)' }], { ...o, easing: SPRING }); move(l, [{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0)' }], { ...o, duration: 420 }); });
      words($('1:8101'), 820, 55);
      move($('1:8102'), [{ transform: 'translateY(340px)' }, { transform: 'translateY(0)' }], { duration: 1200, delay: 500, easing: SOFT });
      rise($('1:8103'), 900, 60);
      ['1:8105', '1:8109', '1:8113', '1:8117', '1:8121'].forEach((id, i) => rise($(id), 1080 + i * 80, 18));
      ['1:8108', '1:8112', '1:8116', '1:8120'].forEach((id, i) => wipe($(id), 1120 + i * 80, 'top', 700));
    });
    tilt(phone, 10);
    if (!calm) { const b = body(phone); scrub(slide('cover'), 0, -1, (p) => { b.y = p * 150; b.draw(); }); }
    // the title answers the pointer: letters lift as you pass
    if (hovers && !calm) letters.forEach((l) => l.addEventListener('pointerenter', () => { if (!l._hop) l._hop = l.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px) rotate(-3deg)', offset: 0.35, easing: SPRING }, { transform: 'translateY(0)' }], { duration: 800, easing: 'ease-out' }).finished.then(() => { l._hop = null; }); }));
  }

  /* ===== 02 Problem ===== */
  scene($('1:8132'), ({ rise }) => rise($('1:8132'), 0, 50));
  light($('1:8134'));
  scene($('1:8135'), ({ move, wipe, count }) => {
    const o = { duration: 1300, easing: SWEEP };
    wipe($('1:8141'), 0, 'top', 900); // the track is a rotated layer, so its top edge is the left of the bar
    move($('1:8142'), [{ transform: 'translate(0, 463px)' }, { transform: 'translate(0, 0)' }], { ...o, delay: 500 });
    move($('1:8144'), [{ transform: 'translate(0, 144px)' }, { transform: 'translate(0, 0)' }], { ...o, delay: 650, duration: 1000 });
    move($('1:8140'), [{ transform: 'translateX(-442px)' }, { transform: 'translateX(0)' }], { ...o, delay: 500 });
    move($('1:8139'), [{ transform: 'translateX(-123px)' }, { transform: 'translateX(0)' }], { ...o, delay: 650, duration: 1000 });
    ['1:8146', '1:8147'].forEach((id, i) => move($(id), [{ opacity: 0 }, { opacity: 1 }], { delay: 1650 + i * 90, duration: 400 }));
    count($('1:8140'), 500, 1300); count($('1:8139'), 650, 1000); count($('1:8136'), 0, 900);
  });
  scene($('1:8152'), ({ rise, move, words }) => {
    rise($('1:8152'), 0, 60);
    words($('1:8154'), 260, 32);
    move($('1:8155'), [{ transform: 'translateY(380px)' }, { transform: 'translateY(0)' }], { delay: 200, duration: 1200, easing: SOFT });
  });
  tilt($('1:8155'), 5);

  /* ===== 03 Impact ===== */
  {
    const one = $('1:9064'), two = $('1:9171'), gift = $('1:9139'), sheet = $('1:9075'), copy = $('1:9077');
    scene($('1:9159'), ({ rise, count, wipe }) => { rise($('1:9159'), 0, 70, { easing: SOFT }); wipe($('1:9163'), 260, 'top', 600); count($('1:9164'), 200, 1000); wipe($('1:9147'), 700, 'top', 500); });
    scene($('1:9165'), ({ rise, count, wipe }) => { rise($('1:9165'), 120, 70, { easing: SOFT }); wipe($('1:9168'), 380, 'top', 600); count($('1:9169'), 320, 1300); });
    scene(slide('impact').querySelector('.grain') && $('1:9060'), ({ move }) => {
      move(one, [{ transform: 'translateY(-520px)' }, { transform: 'translateY(0)' }], { duration: 1300, easing: SOFT, composite: 'add' });
      // the bottom sheet slides up inside the phone, the way it does in the app
      move($('1:9074'), [{ opacity: 0 }, { opacity: 1 }], { delay: 850, duration: 500 });
      move(sheet, [{ transform: 'translateY(480px)' }, { transform: 'translateY(0)' }], { delay: 950, duration: 1000, easing: SOFT });
      [copy, $('1:9142')].forEach((el) => move(el, [{ opacity: 0 }, { opacity: 1 }], { delay: 1950, duration: 60, easing: 'linear' }));
      move(gift, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-26px) rotate(-6deg)', offset: 0.3 }, { transform: 'translateY(0) rotate(4deg)', offset: 0.55 }, { transform: 'translateY(0) rotate(0)' }], { delay: 2100, duration: 900, easing: 'ease-in-out' });
      move(two, [{ transform: 'translateY(760px)' }, { transform: 'translateY(0)' }], { delay: 260, duration: 1300, easing: SOFT });
    });
    drift(one, -34); drift(two, 34);
    tilt(one, 5); tilt(two, 5);
    act($('1:9137'), 'Open the gift', () => {
      if (calm) return;
      gift.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 760, easing: 'ease-in-out', composite: 'add' });
      setTimeout(() => {
        burst(gift, 0.5, 0.35, 70);
        two.animate([{ transform: 'translateY(620px)' }, { transform: 'translateY(0)' }], { duration: 1100, easing: SPRING, composite: 'add' });
      }, 480);
    });
  }

  /* ===== 04 Research: the funnel people actually run through ===== */
  {
    const field = $('1:9351'), runners = [];
    for (let i = 9363; i <= 9399; i++) { const el = $(`1:${i}`); if (el) { el.classList.add('runner'); runners.push(el); } }
    const gates = [267, 682, 1060, 1391, 1663], pass = [1, 0.3, 0.776, 0.682, 0.48]; // the rates printed on the slide
    const half = (x) => 250 - clamp((x - 267) / 1396) * 113; // how tall the funnel is at x
    const left = 156, top = 212, mid = 480; // where the group sits on the slide
    const crowd = runners.map((el) => {
      const x = parseFloat(el.style.left) + 15.5 + left, y = parseFloat(el.style.top) + 16.5 + top;
      return { el, x0: x, y0: y, x, lane: clamp((y - mid) / half(x), -0.86, 0.86), speed: 70 + Math.random() * 55, t: Math.random() * 6, lost: 0, v: 0, fall: 0, spin: 0, blend: 0 };
    });
    const step = (dt) => {
      if (!field._on) return false;
      crowd.forEach((c) => {
        c.t += dt; c.blend = Math.min(1, c.blend + dt * 0.8);
        if (c.lost) {
          c.lost += dt; c.v += 900 * dt; c.fall += c.v * dt; c.spin += 260 * dt;
          if (c.lost > 0.75) { c.lost = 0; c.fall = c.v = c.spin = 0; c.x = 150 - Math.random() * 120; c.lane = Math.random() * 1.6 - 0.8; c.el.classList.remove('lost'); }
        } else {
          const from = c.x;
          c.x += c.speed * dt * c.blend;
          gates.forEach((g, i) => { if (from < g + 18 && c.x >= g + 18 && Math.random() > pass[i]) { c.lost = 0.001; c.v = -170; c.el.classList.add('lost'); } });
          if (c.x > 1790) { c.x = 150 - Math.random() * 120; c.lane = Math.random() * 1.6 - 0.8; }
        }
        const y = mid + c.lane * half(c.x) + (c.y0 - mid - c.lane * half(c.x0)) * (1 - c.blend) + c.fall;
        const hop = -Math.abs(Math.sin(c.t * c.speed * 0.11)) * 5 * c.blend;
        const fade = c.lost ? 1 - c.lost / 0.75 : clamp((c.x - 60) / 90) * clamp((1790 - c.x) / 60);
        c.el.style.transform = `translate3d(${(c.x - c.x0).toFixed(1)}px, ${(y + hop - c.y0).toFixed(1)}px, 0) rotate(${(c.lost ? c.spin : Math.sin(c.t * c.speed * 0.11) * 5 * c.blend).toFixed(1)}deg)`;
        c.el.style.opacity = c.blend < 1 && !c.lost ? 1 : fade.toFixed(2);
      });
    };
    if (!calm) {
      field._on = false;
      new IntersectionObserver(([e]) => { field._seen = e.isIntersecting; if (field._seen && field._ready) { field._on = true; run(step); } else field._on = false; }).observe($('1:9347'));
    }
    scene($('1:9347'), ({ move, wipe, pop, count, then }) => {
      wipe($('1:9352'), 0, 'left', 1500);
      crowd.forEach((c, i) => move(c.el, [{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { delay: 200 + (c.x0 - 150) * 0.75 + (i % 3) * 40, duration: 500, composite: 'replace' }));
      ['1:9418', '1:9420', '1:9422', '1:9424', '1:9426'].forEach((id, i) => pop($(id), 300 + i * 240, 0.94));
      ['1:9408', '1:9412', '1:9409', '1:9410', '1:9411', '1:9413', '1:9414', '1:9349', '1:9415', '1:9348', '1:9416', '1:9417'].forEach((id, i) => wipe($(id), 500 + i * 80, 'top', 600));
      ['1:9400', '1:9402', '1:9404', '1:9406'].forEach((id, i) => { pop($(id), 900 + i * 240, 0.8); count($(id), 900 + i * 240, 900); });
      then(() => { field._ready = true; if (field._seen !== false) { field._on = true; run(step); } }, 2300);
    });
    ['1:9431', '1:9439', '1:9447'].forEach((id, i) => scene($(id), ({ rise }) => rise($(id), i * 110, 80, { easing: SOFT })));
    light($('1:9456'), 0.92, 0.62);
    scene($('1:9459'), ({ wipe }) => { wipe($('1:9459'), 200, 'top', 700); wipe($('1:9461'), 200, 'top', 700); });
    ['1:9468', '1:9475', '1:9482'].forEach((id, i) => scene($(id), ({ move, rise }) => { rise($(id), i * 130, 20); $(id).querySelectorAll('.art').forEach((l) => move(l, [{ clipPath: 'inset(-6px 100% -6px 0)' }, { clipPath: 'inset(-6px 0 -6px 0)' }], { delay: 160 + i * 130, duration: 1000, easing: SWEEP })); }));
    ['1:9490', '1:9504', '1:9518'].forEach((id, i) => { scene($(id), ({ rise }) => { rise($(id), i * 130, 110, { easing: SOFT }); [...$(id).querySelectorAll('p')].forEach((p, k) => rise(p, 260 + i * 130 + k * 55, 14)); }); });
  }

  /* ===== 05 Findings, 06 Context ===== */
  [['1:9542', '1:9555', '1:9568'], ['1:9546', '1:9559', '1:9572'], ['1:9550', '1:9563', '1:9576']].forEach((row) => row.forEach((id, i) => scene($(id), ({ rise, count }) => {
    rise($(id), i * 90, 70, { easing: SOFT });
    if (id === '1:9546' || id === '1:9550') count($(id), 200, 1300);
  })));
  scene($('1:9589'), ({ rise, pop }) => ['1:9590', '1:9598'].forEach((id, i) => { rise($(id), i * 130, 90, { easing: SOFT }); }));

  /* ===== 07 Usability insights: hover a card to scroll the screen inside it ===== */
  ['1:9613', '1:10372', '1:10387', '1:10411', '1:11180'].forEach((id, i) => {
    const card = $(id), phone = [...card.querySelectorAll('div')].find((d) => d.offsetHeight > 500);
    scene(card, ({ rise, move }) => { rise(card, (i % 2) * 120, 80, { easing: SOFT }); move(phone, [{ transform: 'translateY(210px)' }, { transform: 'translateY(0)' }], { delay: 200 + (i % 2) * 120, duration: 1200, easing: SOFT }); [...card.querySelectorAll('p')].slice(0, 3).forEach((p, k) => rise(p, 260 + k * 80 + (i % 2) * 120, 16)); });
    if (!phone) return;
    const top = (phone.getBoundingClientRect().top - card.getBoundingClientRect().top) / zoom();
    phone.classList.add('peek');
    card.style.setProperty('--peek', `${Math.round(top >= 0 ? -Math.min(230, phone.offsetHeight + top - 290) : Math.min(230, -top + 20))}px`);
    card.classList.add('peeks');
  });
  light($('1:11689'), 0.9, 0.5);

  /* ===== 08 Approach: each idea draws itself ===== */
  ['1:11707', '1:11724', '1:11741', '1:11759'].forEach((id, i) => {
    const box = $(id), kids = [...box.children].filter((k) => !k.classList.contains('grain')), d = (i % 2) * 220;
    const disc = kids.filter((k) => k.offsetWidth > 120 && Math.abs(k.offsetWidth - k.offsetHeight) < 20 && k.tagName !== 'svg'), label = kids.filter((k) => k.querySelector && k.querySelector('p')), line = kids.filter((k) => k.matches('.art')), dot = kids.filter((k) => k.tagName !== 'svg' && k.offsetWidth < 20);
    scene(box, ({ move, pop, wipe }) => {
      move(box, [{ clipPath: 'inset(0 0 100% 0 round 14px)' }, { clipPath: 'inset(0 0 0 0 round 14px)' }], { delay: d, duration: 1000, easing: SWEEP });
      disc.forEach((k) => { move(k, [{ transform: 'rotate(-120deg) scale(0.6)' }, { transform: 'rotate(0) scale(1)' }], { delay: d + 420, duration: 1100, easing: SPRING }); });
      dot.forEach((k) => pop(k, d + 900, 0.3));
      line.forEach((k) => wipe(k, d + 980, 'left', 500));
      label.forEach((k) => { move(k, [{ transform: 'translateX(-24px)' }, { transform: 'translateX(0)' }], { delay: d + 1260, duration: 700, easing: SPRING }); move(k, [{ opacity: 0 }, { opacity: 1 }], { delay: d + 1260, duration: 220 }); });
    });
    if (!calm) { dot.forEach((k) => k.classList.add('ping')); box.addEventListener('pointerenter', () => disc.forEach((k) => k.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg)', offset: 0.25 }, { transform: 'rotate(0)' }], { duration: 900, easing: SPRING, composite: 'add' }))); }
  });
  ['1:11699', '1:11716', '1:11733', '1:11751'].forEach((id, i) => scene($(id), ({ rise }) => rise($(id), (i % 2) * 220 + 120, 30)));

  /* ===== 09 Explorations: the idea we dropped. So you can drop it. ===== */
  {
    const phones = ['1:11795', '1:11989', '1:12520', '1:13033', '1:13486'].map($), tray = $('1:11792');
    light($('1:11775'), 0.88, 0.5);
    ['1:11777', '1:11782', '1:11787'].forEach((id, i) => scene($(id), ({ rise }) => rise($(id), i * 100, 36)));
    scene(tray, ({ move }) => {
      move($('1:11793'), [{ clipPath: 'inset(0 0 100% 0 round 28px)' }, { clipPath: 'inset(0 0 0 0 round 28px)' }], { duration: 1200, easing: SWEEP });
      phones.forEach((p, i) => { move(p, [{ transform: `translate(${(2 - i) * 290}px, 260px) rotate(${(i - 2) * 9}deg)` }, { transform: 'translate(0, 0) rotate(0)' }], { delay: 420 + Math.abs(i - 2) * 70, duration: 1300, easing: SOFT }); move(p, [{ opacity: 0 }, { opacity: 1 }], { delay: 420 + Math.abs(i - 2) * 70, duration: 300 }); });
    });
    const state = phones.map((el) => ({ el, b: body(el), x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, r: { x: 0, v: 0 }, held: false, mode: '' }));
    const move = (s) => { s.b.x = s.x.x; s.b.y = s.y.x; s.b.r = s.r.x; s.b.draw(); };
    const home = (s) => (dt) => {
      if (s.held || s.mode === 'fall') return false;
      const a = pull(s.x, 0, dt, 130, 15), b = pull(s.y, 0, dt, 130, 15), c = pull(s.r, 0, dt, 130, 12);
      move(s);
      if (!(a || b || c)) { s.el.style.transform = ''; s.el.style.zIndex = ''; return false; }
    };
    state.forEach((s) => {
      s.el.classList.add('grab');
      s.el.addEventListener('pointerdown', (e) => {
        if (calm || e.pointerType === 'touch' || s.mode === 'fall') return;
        e.preventDefault();
        s.held = true; s.el.setPointerCapture(e.pointerId); s.el.classList.add('held'); s.el.style.zIndex = 5;
        const z = zoom(), sx = e.clientX - s.x.x * z, sy = e.clientY - s.y.x * z;
        let px = s.x.x, py = s.y.x, pt = performance.now();
        const drag = (m) => {
          const now = performance.now(), dt = Math.max(0.008, (now - pt) / 1000);
          s.x.x = (m.clientX - sx) / z; s.y.x = (m.clientY - sy) / z;
          s.x.v = s.x.v * 0.6 + ((s.x.x - px) / dt) * 0.4; s.y.v = s.y.v * 0.6 + ((s.y.x - py) / dt) * 0.4;
          s.r.x += (clamp(s.x.v * 0.012, -16, 16) - s.r.x) * 0.25; // it swings with the speed of your hand
          px = s.x.x; py = s.y.x; pt = now;
          move(s);
        };
        const drop = () => { s.held = false; s.el.classList.remove('held'); s.el.removeEventListener('pointermove', drag); s.r.v = s.x.v * 0.05; run(home(s)); };
        s.el.addEventListener('pointermove', drag);
        s.el.addEventListener('lostpointercapture', drop, { once: true });
      });
    });
    const bold = [...$('1:11775').querySelectorAll('.span, [class*="span"]')].find((n) => /dropped/.test(n.textContent));
    act(bold, 'Dropped this idea: drop the screens', () => {
      if (calm || state[0].mode) return;
      tray.classList.add('clipped');
      state.forEach((s, i) => {
        s.mode = 'fall';
        s.x.v = (Math.random() - 0.5) * 260; s.y.v = -240 - Math.random() * 200; s.r.v = (Math.random() - 0.5) * 160;
        let wait = i * 0.09;
        run((dt) => {
          if ((wait -= dt) > 0) return true;
          s.y.v += 2600 * dt; s.x.x += s.x.v * dt; s.y.x += s.y.v * dt; s.r.x += s.r.v * dt; move(s);
          if (s.y.x < 1000) return true;
          setTimeout(() => { s.mode = 'back'; s.x = { x: 0, v: 0 }; s.y = { x: -900, v: 0 }; s.r = { x: (i - 2) * 6, v: 0 }; run(home(s)); if (i === 4) setTimeout(() => { state.forEach((q) => { q.mode = ''; }); tray.classList.remove('clipped'); }, 1500); }, 700);
          return false;
        });
      });
    });
  }

  /* ===== 10 Flow ===== */
  {
    const cards = ['1:13754', '1:15617', '1:15699', '1:15706', '1:15713'].map($);
    scene($('1:13753'), ({ rise }) => cards.forEach((c, i) => rise(c, i * 120, 90, { easing: SOFT })));
    cards.forEach((c, i) => { c.classList.add('lift'); c.addEventListener('pointerenter', () => others(cards.map((x) => [x]), i)); c.addEventListener('pointerleave', () => others(cards.map((x) => [x]), null)); });
  }

  /* ===== 11 to 14: the phone arrives, then each note is drawn out from the exact spot it talks about ===== */
  const notes = (trigger, list, start = 700) => {
    scene(trigger, ({ wipe, rise }) => list.forEach(({ text, lines, side }, i) => {
      const d = start + i * 260;
      lines.forEach((l) => wipe($(l), d, side === 'left' ? 'right' : 'left', 620));
      [...$(text).children].forEach((p, k) => rise(p, d + 430 + k * 90, 18));
    }));
    const groups = list.map(({ text, lines }) => [$(text), ...lines.map($)]);
    list.forEach(({ text, lines, side }, i) => {
      $(text).addEventListener('pointerenter', () => { others(groups, i); if (!calm) lines.forEach((l) => $(l).animate([{ clipPath: side === 'left' ? 'inset(-40px 0 -40px 100%)' : 'inset(-40px 100% -40px 0)' }, { clipPath: 'inset(-40px 0 -40px 0)' }], { duration: 480, easing: OUT })); });
      $(text).addEventListener('pointerleave', () => others(groups, null));
    });
  };
  {
    const pic = $('1:15744'), card = $('1:15726');
    scene(card, ({ rise, move, then }) => {
      move(card, [{ clipPath: 'inset(100% 0 0 0 round 36px)' }, { clipPath: 'inset(0 0 0 0 round 36px)' }], { duration: 1100, easing: SWEEP });
      move(pic, [{ transform: 'translateY(120px)' }, { transform: 'translateY(0)' }], { delay: 620, duration: 1200, easing: SOFT });
      move(pic, [{ opacity: 0 }, { opacity: 1 }], { delay: 620, duration: 400 });
      then(() => burst(pic, 0.5, 0.84, 60), 1500); // WOOHOO!
    });
    notes(card, [{ text: '1:15729', lines: ['1:15742'], side: 'left' }, { text: '1:15735', lines: ['1:15728'], side: 'left' }, { text: '1:15732', lines: ['1:15741'] }, { text: '1:15738', lines: ['1:15743'] }], 1300);
    act(pic, 'Celebrate the discount', () => burst(pic, 0.5, 0.84, 60));
  }
  {
    const items = ['1:15757', '1:15760', '1:15763', '1:15766'].map($), rail = $('1:15753'), bar = $('1:15754');
    const step = [0, 171, 343, 489];
    let at = 0, timer = 0, ready = false;
    const show = (i) => { at = i; bar.style.transform = `translateY(${step[i]}px)`; others(items.map((x) => [x]), ready ? i : null); };
    // the blue marker travels over the grey line, in front of it
    bar.classList.add('marker'); rail.classList.add('rail');
    items.forEach((el, i) => { act(el, '', () => { ready = true; clearInterval(timer); show(i); }); el.addEventListener('pointerenter', () => { if (hovers) { ready = true; clearInterval(timer); show(i); } }); });
    rail.parentElement.addEventListener('pointerleave', () => { ready = false; others(items.map((x) => [x]), null); });
    scene($('1:15752'), ({ rise, move, wipe, then }) => {
      wipe(rail, 0, 'top', 900);
      items.forEach((el, i) => rise(el, 120 + i * 110, 30));
      then(() => { if (ready) return; let i = 0; timer = setInterval(() => { i += 1; ready = i < 4; if (i > 3) { clearInterval(timer); show(0); } else show(i); }, 1500); }, 1700);
    });
    scene($('1:15769'), ({ move }) => {
      move($('1:15769'), [{ clipPath: 'inset(100% 0 0 0 round 36px)' }, { clipPath: 'inset(0 0 0 0 round 36px)' }], { duration: 1100, easing: SWEEP });
      ['1:15772', '1:15775'].forEach((id, i) => move($(id), [{ transform: 'translateY(420px)' }, { transform: 'translateY(0)' }], { delay: 380 + i * 160, duration: 1200, easing: SOFT }));
    });
  }
  scene($('1:16001'), ({ rise }) => { rise($('1:16002'), 0, 110, { easing: SOFT }); rise($('1:16082'), 150, 110, { easing: SOFT }); });
  notes($('1:16001'), [{ text: '1:16252', lines: ['1:16264'], side: 'left' }, { text: '1:16255', lines: ['1:16273'], side: 'left' }, { text: '1:16258', lines: ['1:16283'] }, { text: '1:16261', lines: ['1:16278'] }], 900);
  {
    // the phone slides up out of the leather pocket
    const inside = [...$('1:16300').children], pocket = $('1:16295');
    if (!calm) {
      // the leather photo has a stock phone printed in it, so line the pocket with plain leather first
      const lining = document.createElement('div');
      lining.className = 'lining';
      const skin = getComputedStyle($('1:17204')).backgroundImage;
      for (let i = 0; i < 3; i++) { const s = document.createElement('i'); s.style.backgroundImage = skin; lining.append(s); }
      $('1:16298').after(lining);
    }
    if (!calm) scrub(pocket, 0.92, 0.36, (p) => inside.forEach((el) => { el.style.translate = `0 ${(1 - p) * 330}px`; }));
    notes($('1:17220'), [{ text: '1:17212', lines: ['1:17224'], side: 'left' }, { text: '1:17218', lines: ['1:17229'], side: 'left' }, { text: '1:17215', lines: ['1:17206'] }, { text: '1:17221', lines: ['1:17235', '1:17236', '1:17237', '1:17238', '1:17239'] }], 350);
    scene($('1:17211'), ({ words }) => words($('1:17211'), 200, 90));
    // highlighter strokes
    ['1:16291', '1:17240', '1:17241', '1:17242', '1:17243'].forEach((id, i) => scene($('1:17220'), ({ move }) => move($(id), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { delay: 1500 + i * 160, duration: 700, easing: SWEEP })));
  }

  /* ===== 15 Before / after ===== */
  {
    const box = deck.querySelector('.compare'), input = box.querySelector('input');
    ['1:17252', '1:17257', '1:17262'].forEach((id, i) => scene($(id), ({ rise }) => rise($(id), i * 100, 36)));
    let mine = false;
    const s = { x: 100, v: 0 }, set = (v) => { input.value = v; box.style.setProperty('--at', `${v}%`); };
    input.addEventListener('pointerdown', () => { mine = true; });
    ['keydown', 'input'].forEach((t) => input.addEventListener(t, () => { mine = true; }));
    if (!calm) set(100);
    scene(box, ({ rise, then }) => {
      rise(box, 0, 80, { easing: SOFT });
      let t = 0;
      then(() => run((dt) => { if (mine) return false; t += dt; const go = pull(s, t < 1.3 ? 14 : 50, dt, 26, 9); set(clamp(s.x, 0, 100)); return go || t < 1.4; }), 900);
    });
  }

  /* ===== 16 Learnings: dealt from one pile ===== */
  scene($('1:17276'), ({ move }) => [['1:17278', 1, 1], ['1:17289', -1, 1], ['1:17283', 1, -1], ['1:17294', -1, -1]].forEach(([id, x, y], i) => {
    move($(id), [{ transform: `translate(${x * 444}px, ${y * 132}px) rotate(${(i - 1.5) * 5}deg)` }, { transform: 'translate(0, 0) rotate(0)' }], { delay: 100 + i * 90, duration: 1200, easing: SOFT });
    move($(id), [{ opacity: 0 }, { opacity: 1 }], { delay: i * 60, duration: 300 });
    [...$(id).querySelectorAll('p')].forEach((p, k) => move(p, [{ opacity: 0 }, { opacity: 1 }], { delay: 650 + i * 90 + k * 90, duration: 500 }));
  }));

  /* ===== 17 Gallery: gifts come down by parachute ===== */
  {
    const chutes = [['1:17376'], ['1:17379', '1:18008'], ['1:17382', '1:18009'], ['1:17385', '1:18010']];
    scene($('1:17385'), ({ move, then }) => chutes.forEach((set, i) => set.forEach((id) => {
      move($(id), [{ transform: `translate(${(i % 2 ? 1 : -1) * 60}px, -420px)` }, { transform: 'translate(0, 0)' }], { delay: i * 220, duration: 2600, easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)' });
      move($(id), [{ opacity: 0 }, { opacity: 1 }], { delay: i * 220, duration: 500 });
      then(() => $(id).classList.add('float', `float-${i + 1}`), i * 220 + 2600);
    })));
    ['1:17901', '1:17902', '1:17903', '1:17904', '1:17905', '1:17906'].forEach((id, i) => scene($('1:17900'), ({ move }) => move($(id), [{ transform: `translateX(${i % 2 ? -420 : 420}px)` }, { transform: 'translateX(0)' }], { delay: i * 80, duration: 1100, easing: SOFT })));
    ['1:17871', '1:17880', '1:17890'].forEach((id, i) => scene($(id), ({ pop }) => pop($(id), i * 110, 0.86)));
    scene($('1:17844'), ({ rise }) => rise($('1:17844'), 0, 70, { easing: SOFT }));
    scene($('1:17863'), ({ move }) => { move($('1:17863'), [{ transform: 'scale(1.9) rotate(-24deg)' }, { transform: 'scale(1) rotate(0)' }], { delay: 520, duration: 700, easing: SPRING }); move($('1:17863'), [{ opacity: 0 }, { opacity: 1 }], { delay: 520, duration: 140 }); });
    scene($('1:17843'), ({ move }) => { move($('1:17843'), [{ transform: 'translateY(90px)' }, { transform: 'translateY(0)' }], { duration: 1000, easing: SPRING }); move($('1:17843'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); });
    drift($('1:17339'), 40); drift($('1:17932'), -40);
    act($('1:17843'), 'Open the gifts', () => burst($('1:17843'), 0.5, 0.2, 90, 1.1));
  }

  run(follow);
  document.documentElement.classList.add('moves');
})();
