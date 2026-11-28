/* "On this page" section nav for case-study pages.
   One label per section (slides marked data-section-start). The line beside the
   labels is a small elastic string: the selected section pulls a bend into it that
   travels like a wave when the selection changes, and moving over the labels plucks
   it so ripples run along and settle. There is no panel behind it; each label (and each
   stretch of the line) switches to light ink where the slide underneath is dark. */
(function initCaseStudyToc() {
  const deck = document.querySelector(".case-study-page .case-study-deck");
  if (!deck) return;

  const LABELS = {
    overview: "Overview",
    problem: "Problem",
    impact: "Impact",
    research: "Research",
    ideation: "Ideation",
    interventions: "Interventions",
    learnings: "Learnings",
    introduction: "Introduction",
    insights: "Insights",
    "data-analysis": "Data analysis",
    constraints: "Constraints",
    solution: "Solution",
    design: "Design",
    opportunity: "Opportunity",
    "design-tenets": "Design tenets",
    "solution-breakdown": "Solution breakdown",
  };

  const starts = [...deck.querySelectorAll("[data-section-start]")];
  if (starts.length < 2) return;
  const sections = starts.map((el) => {
    const id = el.dataset.sectionStart;
    return { id, el, label: el.dataset.navLabel || LABELS[id] || id.replace(/-/g, " ") };
  });

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const nav = document.createElement("nav");
  nav.className = "cs-toc";
  nav.setAttribute("aria-label", "On this page");
  nav.innerHTML = `
    <p class="cs-toc__title">On this page</p>
    <div class="cs-toc__body">
      <svg class="cs-toc__track" aria-hidden="true">
        <defs><linearGradient id="cs-toc-ink" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1"></linearGradient></defs>
        <path class="cs-toc__line" stroke="url(#cs-toc-ink)"></path>
      </svg>
      <ol class="cs-toc__list">
        ${sections.map((s, i) => `<li><a class="cs-toc__link" href="#${s.id}" data-index="${i}">${s.label}</a></li>`).join("")}
      </ol>
    </div>`;
  document.body.appendChild(nav);

  const body = nav.querySelector(".cs-toc__body");
  const svg = nav.querySelector(".cs-toc__track");
  const path = nav.querySelector(".cs-toc__line");
  const ink = nav.querySelector("#cs-toc-ink");
  const links = [...nav.querySelectorAll(".cs-toc__link")];
  const title = nav.querySelector(".cs-toc__title");

  // ---- the string ----
  const X0 = 2; // rest position of the line inside the svg
  const PAD = 14; // the string runs a little past the first and last label
  const SPACING = 2; // px between simulated points
  const AMP = 7; // how far the selected bend bows out
  const SIGMA = 7; // width of the selected bend
  const WAVE_SPEED = 130; // px/s that ripples travel along the string
  const RESTORE = 30; // how strongly ripples are pulled back flat
  const DAMP = 3.6; // how quickly motion dies away
  const WAKE = 3; // how much a travelling bend shakes the string behind it

  let height = 0;
  let centers = [];
  let n = 0;
  // The line is the selected bend (drawn exactly) plus a ripple field on top of it.
  let pos = new Float32Array(0); // ripple displacement
  let vel = new Float32Array(0);
  let prevTarget = new Float32Array(0);
  let active = 0;
  let bendY = 0; // where the selected bend is now
  let bendV = 0; // its speed while travelling
  let raf = 0;
  let last = 0;

  function measure() {
    const top = body.getBoundingClientRect().top;
    centers = links.map((a) => {
      const r = a.getBoundingClientRect();
      return r.top - top + r.height / 2 + PAD;
    });
    height = body.getBoundingClientRect().height + PAD * 2;
    svg.setAttribute("viewBox", `0 0 ${X0 + AMP * 2 + 4} ${height}`);
    svg.style.height = `${height}px`;
    svg.style.top = `${-PAD}px`;
    ink.setAttribute("y2", String(height));
    const count = Math.max(2, Math.round(height / SPACING) + 1);
    if (count !== n) {
      n = count;
      pos = new Float32Array(n);
      vel = new Float32Array(n);
      prevTarget = new Float32Array(n);
    }
  }

  function targetAt(y) {
    const d = (y - bendY) / SIGMA;
    return AMP * Math.exp(-0.5 * d * d);
  }

  function step(dt) {
    // The selected bend travels to its section on a slightly under-damped spring,
    // so it arrives with a little overshoot that the string carries as a wave.
    const goal = centers[active] ?? 0;
    const k = 42;
    const c = 7;
    bendV += ((goal - bendY) * k - bendV * c) * dt;
    bendY += bendV * dt;

    for (let i = 1; i < n - 1; i += 1) {
      const t = targetAt(i * SPACING);
      // As the bend sweeps past, the string lags behind it: that lag is the wake.
      vel[i] -= WAKE * (t - prevTarget[i]);
      prevTarget[i] = t;
      const lap = pos[i - 1] + pos[i + 1] - 2 * pos[i];
      const acc = (WAVE_SPEED * WAVE_SPEED * lap) / (SPACING * SPACING) - RESTORE * pos[i] - DAMP * vel[i];
      vel[i] += acc * dt;
    }
    for (let i = 1; i < n - 1; i += 1) pos[i] += vel[i] * dt;
    pos[0] = 0;
    pos[n - 1] = 0;
  }

  function energy() {
    let e = Math.abs(bendV) + Math.abs((centers[active] ?? 0) - bendY);
    for (let i = 0; i < n; i += 1) e += Math.abs(vel[i]) * 0.02 + Math.abs(pos[i]) * 0.05;
    return e;
  }

  function render() {
    // Soft limit so the line can swing but never reaches the labels.
    const REACH = AMP + 4;
    const xAt = (i) => {
      const off = targetAt(i * SPACING) + pos[i];
      return Math.max(0.75, X0 + REACH * Math.tanh(off / REACH)).toFixed(2);
    };
    let d = `M ${xAt(0)} 0`;
    for (let i = 1; i < n; i += 1) {
      d += ` L ${xAt(i)} ${Math.min(height, i * SPACING).toFixed(2)}`;
    }
    path.setAttribute("d", d);
    paintInk();
  }

  // Colour along the line: the accent where the selected bend is, the hairline
  // elsewhere, each in its light or dark version depending on what's behind that row.
  const INK = {
    track: [[217, 217, 217, 1], [255, 255, 255, 0.36]],
    accent: [[47, 116, 245, 1], [255, 255, 255, 1]],
  };
  // A case study can set its own accent: <main class="case-study-page" data-toc-accent="#38cb81">.
  const pageAccent = (deck.closest(".case-study-page")?.dataset.tocAccent || "").trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(pageAccent);
  if (hex) {
    const v = parseInt(hex[1], 16);
    INK.accent[0] = [(v >> 16) & 255, (v >> 8) & 255, v & 255, 1];
    nav.style.setProperty("--toc-accent", pageAccent);
  }
  let rowDark = []; // dark-behind flag per tone row, top to bottom of the svg
  function paintInk() {
    const rows = rowDark.length;
    const stops = [];
    const steps = 48;
    for (let k = 0; k <= steps; k += 1) {
      const y = (k / steps) * height;
      const dark = rows ? rowDark[Math.min(rows - 1, Math.floor((y / height) * rows))] : false;
      const t = dark ? 1 : 0;
      const d = Math.abs(y - bendY) / SIGMA;
      const w = d < 1.2 ? 1 : d > 2.6 ? 0 : 1 - (d - 1.2) / 1.4;
      const a = INK.track[t];
      const b = INK.accent[t];
      const c = a.map((v, i) => v + (b[i] - v) * w);
      stops.push(
        `<stop offset="${(k / steps).toFixed(4)}" stop-color="rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})" stop-opacity="${c[3].toFixed(3)}"/>`,
      );
    }
    ink.innerHTML = stops.join("");
  }

  function frame(now) {
    raf = 0;
    const elapsed = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const sub = 6;
    for (let s = 0; s < sub; s += 1) step(elapsed / sub);
    render();
    if (energy() > 0.4) {
      raf = requestAnimationFrame(frame);
    } else {
      last = 0;
    }
  }

  function kick() {
    if (reduceMotion) {
      bendY = centers[active] ?? 0;
      for (let i = 0; i < n; i += 1) {
        pos[i] = 0;
        vel[i] = 0;
        prevTarget[i] = targetAt(i * SPACING);
      }
      render();
      return;
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // Pluck the string at y: a small push that spreads as ripples.
  function pluck(y, strength) {
    if (reduceMotion || !n) return;
    const width = 9;
    for (let i = 1; i < n - 1; i += 1) {
      const d = (i * SPACING - y) / width;
      vel[i] += strength * Math.exp(-0.5 * d * d);
    }
    kick();
  }

  function setActive(index) {
    if (index === active && links[index].classList.contains("is-active")) return;
    active = index;
    links.forEach((a, i) => {
      const on = i === index;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    kick();
  }

  // ---- interaction ----
  let hoverIndex = -1;
  let lastPointerY = null;
  body.addEventListener("pointermove", (e) => {
    const y = e.clientY - body.getBoundingClientRect().top;
    if (lastPointerY !== null) {
      // Moving along the labels drags a ripple behind the pointer.
      const dy = Math.min(14, Math.abs(y - lastPointerY));
      if (dy > 0.5) pluck(y, dy * 4);
    }
    lastPointerY = y;
  });
  body.addEventListener("pointerleave", () => {
    lastPointerY = null;
    hoverIndex = -1;
    links.forEach((l) => l.classList.remove("is-hover"));
  });

  links.forEach((a, i) => {
    a.addEventListener("pointerenter", () => {
      if (hoverIndex === i) return;
      hoverIndex = i;
      links.forEach((l, j) => l.classList.toggle("is-hover", j === i));
      pluck(centers[i], 70); // entering a label plucks the string there
    });
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const top = sections[i].el.getBoundingClientRect().top - deck.getBoundingClientRect().top + deck.scrollTop;
      deck.scrollTo({ top, behavior: "smooth" });
      setActive(i);
    });
  });

  // ---- which section, and how dark is the slide behind the nav ----
  const sampler = document.createElement("canvas");
  sampler.width = 8;
  sampler.height = 40;
  const sctx = sampler.getContext("2d", { willReadFrequently: true });

  // Luminance of what's behind the nav, row by row, so a slide that is half white
  // and half blue gets dark ink on the white part and light ink on the blue part.
  const ROWS = 40;
  function surfaceIsDark(el) {
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const m = getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || Number(m[3]) > 0.5)) {
        return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < 0.6;
      }
    }
    return false;
  }
  function sampleRows(top, h, left, w) {
    const out = new Array(ROWS).fill(false);
    const slides = deck.querySelectorAll(".case-study-deck__slide");
    for (const slide of slides) {
      const sr = slide.getBoundingClientRect();
      if (sr.bottom < top || sr.top > top + h) continue;
      const r0 = Math.max(0, Math.floor(((sr.top - top) / h) * ROWS));
      const r1 = Math.min(ROWS, Math.ceil(((sr.bottom - top) / h) * ROWS));
      let lums = null;
      let fallback = slide.dataset.navSurface === "dark";
      const img = slide.querySelector(".case-study-deck__background") || slide.querySelector("img");
      if (img && img.complete && img.naturalWidth) {
        // Wherever the image doesn't cover the nav, the slide's own background shows.
        fallback = surfaceIsDark(slide);
        try {
          const r = img.getBoundingClientRect();
          const sx = ((left - r.left) / r.width) * img.naturalWidth;
          const sy = ((top - r.top) / r.height) * img.naturalHeight;
          const sw = (w / r.width) * img.naturalWidth;
          const sh = (h / r.height) * img.naturalHeight;
          sctx.clearRect(0, 0, 8, ROWS);
          sctx.drawImage(img, sx, sy, Math.max(1, sw), Math.max(1, sh), 0, 0, 8, ROWS);
          const data = sctx.getImageData(0, 0, 8, ROWS).data;
          lums = [];
          for (let row = 0; row < ROWS; row += 1) {
            let lum = 0;
            let count = 0;
            for (let x = 0; x < 8; x += 1) {
              const i = (row * 8 + x) * 4;
              if (data[i + 3] < 16) continue;
              lum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
              count += 1;
            }
            lums.push(count ? lum / count / 255 : null);
          }
        } catch (err) {
          lums = null; // fall back to the slide's own hint
        }
      }
      for (let row = r0; row < r1; row += 1) {
        const l = lums ? lums[row] : null;
        out[row] = l === null ? fallback : l < 0.6;
      }
    }
    return out;
  }

  let toneQueued = false;
  function updateTone() {
    toneQueued = false;
    const box = nav.getBoundingClientRect();
    const rows = sampleRows(box.top, box.height, box.left, box.width);
    const rowAt = (y) => rows[Math.min(ROWS - 1, Math.max(0, Math.floor(((y - box.top) / box.height) * ROWS)))];
    // Light ink when most of an element's height sits on a dark surface.
    const darkAt = (el) => {
      const r = el.getBoundingClientRect();
      return [0.25, 0.5, 0.75].filter((f) => rowAt(r.top + r.height * f)).length >= 2;
    };
    title.classList.toggle("is-dark", darkAt(title));
    links.forEach((a) => a.classList.toggle("is-dark", darkAt(a)));
    const sr = svg.getBoundingClientRect();
    rowDark = Array.from({ length: ROWS }, (_, i) => Boolean(rowAt(sr.top + ((i + 0.5) / ROWS) * sr.height)));
    paintInk();
  }

  function onScroll() {
    const mark = deck.getBoundingClientRect().top + deck.clientHeight * 0.35;
    let index = 0;
    sections.forEach((s, i) => {
      if (s.el.getBoundingClientRect().top <= mark) index = i;
    });
    if (deck.scrollTop + deck.clientHeight >= deck.scrollHeight - 4) index = sections.length - 1;
    setActive(index);
    queueTone();
  }

  function queueTone() {
    if (toneQueued) return;
    toneQueued = true;
    requestAnimationFrame(updateTone);
  }

  deck.addEventListener("scroll", onScroll, { passive: true });
  // Slide images load lazily; re-read the tone when one arrives.
  deck.addEventListener("load", queueTone, true);
  window.addEventListener("resize", () => {
    measure();
    bendY = centers[active] ?? 0;
    for (let i = 0; i < n; i += 1) prevTarget[i] = targetAt(i * SPACING);
    kick();
    onScroll();
  });
  window.addEventListener("load", () => onScroll());

  const start = () => {
    measure();
    onScroll();
    bendY = centers[active] ?? 0;
    for (let i = 0; i < n; i += 1) prevTarget[i] = targetAt(i * SPACING);
    render();
    updateTone();
    nav.classList.add("is-ready");
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else start();
})();
