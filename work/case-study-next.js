/* The end of every case study: a slingshot that fires you into the next one.

   Pull the ball back, aim at a project and let go. Scrolling at the bottom of the page
   draws it too (towards whichever card the pointer is over), and clicking a card takes
   the shot for you. The card you hit opens into the next page: its colour fills the
   screen while its phone travels to the exact spot it has on that case study's cover.

   Nothing here is an animation curve pretending to be physics:
   - The band slides freely round the ball, so both sides carry the same tension,
     T = k (l1 + l2 - L0), and the ball is pushed back between the posts. That is why
     you draw right to shoot left.
   - The dotted path is the same simulation run ahead of time, so it can't lie.
   - Once the ball has gone, the band is a chain of masses under real tension.
   Everything steps at a fixed 960 Hz, so it feels the same on any display. */
(function initCaseStudyNext() {
  const ASSETS = "../../assets/case-study-next/";
  const PROJECTS = [
    {
      slug: "hotel-cross-sell",
      key: "hotel",
      name: "Hotel Cross Sell",
      what: "Raised hotel cross\u2011selling by 4%",
      where: "MakeMyTrip, 2025",
      page: { bg: "#ffffff", ink: "#161616" },
      accent: "#2f74f5",
      card: {
        ink: "#ffffff",
        bg: "repeating-conic-gradient(from 0deg at calc(var(--u) * 329.5) calc(var(--u) * 287), #ffffff17 0 7deg, #fff0 7deg 14deg), linear-gradient(168deg, #1f63ee, #5fb2ff)",
        shadow: "0 calc(var(--u) * 26) calc(var(--u) * 50) calc(var(--u) * -24) #1f63eeb3",
      },
      compact: {
        ink: "#ffffff",
        bg: "repeating-conic-gradient(from 0deg at 74% 92%, #ffffff17 0 7deg, #fff0 7deg 14deg), linear-gradient(170deg, #1f63ee, #5fb2ff)",
        shadow: "0 calc(var(--u) * 16.8) calc(var(--u) * 32.4) calc(var(--u) * -15.5) #1f63eeb3",
      },
      second: [177, 119],
      main: [382, -124],
      coverPhone: -154, // top of the phone on the real cover, at 1440 wide
    },
    {
      slug: "spendtrack-ai",
      key: "spendtrack",
      name: "SpendTrack AI",
      what: "An assistant for enterprise finance",
      where: "Fiserv, 2024",
      page: { bg: "#101010", ink: "#f4f4f4" },
      accent: "#8f8cff",
      card: {
        ink: "#ffffff",
        bg: "radial-gradient(calc(var(--u) * 588) calc(var(--u) * 446) at 74% 97%, #8d7dff 0, #5143d6 24%, #231c63 48%, #0f0f14 74%)",
        shadow: "0 calc(var(--u) * 26) calc(var(--u) * 50) calc(var(--u) * -24) #2a2170b3",
      },
      compact: {
        ink: "#ffffff",
        bg: "radial-gradient(calc(var(--u) * 271) calc(var(--u) * 271) at 74% 96%, #8d7dff 0, #5143d6 24%, #231c63 48%, #0f0f14 74%)",
        shadow: "0 calc(var(--u) * 16.8) calc(var(--u) * 32.4) calc(var(--u) * -15.5) #2a2170b3",
      },
      second: [180, 119],
      main: [382, 40],
      coverPhone: 200,
    },
    {
      slug: "snakesafe",
      key: "snakesafe",
      name: "SnakeSafe",
      what: "A snake encounter assistant",
      where: "Personal project",
      page: { bg: "#ffffff", ink: "#161616" },
      accent: "#38cb81",
      card: { ink: "#2b2b2b", bg: "#ffffff", shadow: "none" },
      compact: {
        ink: "#2b2b2b",
        bg: "#d8f290",
        shadow: "0 calc(var(--u) * 16.8) calc(var(--u) * 32.4) calc(var(--u) * -15.5) #8fb52fb3",
      },
      second: [177, 119],
      main: [382.5, 46.8],
      coverPhone: 264.5,
    },
  ];
  const FLOWER =
    '<svg viewBox="0 0 271.967 288.345" aria-hidden="true"><path fill="#c3e667" fill-rule="evenodd" d="M67.281 104.564C62.0604 94.8226 59.1208 83.8181 59.1208 72.1689C59.1208 32.3111 93.5335 0 135.984 0V64.976C141.783 55.5352 149.832 47.4357 159.927 41.5641C194.381 21.5243 239.613 35.0257 260.956 71.7202L204.476 104.572C215.583 104.859 226.656 107.781 236.817 113.604C271.399 133.422 282.322 179.345 261.215 216.176L204.686 183.78C209.907 193.522 212.847 204.527 212.847 216.176C212.847 256.033 178.434 288.345 135.984 288.345V223.369C130.185 232.809 122.135 240.909 112.04 246.781C77.5866 266.82 32.3544 253.319 11.0112 216.624L67.4914 183.773C56.3844 183.485 45.3116 180.564 35.1506 174.741C0.568871 154.923 -10.3547 109 10.7521 72.169L67.281 104.564Z"/></svg>';

  const here = PROJECTS.findIndex((p) => location.pathname.includes(`/${p.slug}`));
  const deck = document.querySelector(".case-study-page .case-study-deck");
  const mobileArticle = document.querySelector(".cs-mobile");
  if (here < 0 || !deck) return;
  const me = PROJECTS[here];
  const choices = [PROJECTS[(here + 1) % 3], PROJECTS[(here + 2) % 3]];

  const ARRIVE_KEY = "case-study-next:arrive";
  const phoneQuery = window.matchMedia("(max-width: 720px)");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  /* ---- landing: keep the picture you arrived on until the real cover is ready ---- */
  (function land() {
    let from = null;
    try {
      from = sessionStorage.getItem(ARRIVE_KEY);
      sessionStorage.removeItem(ARRIVE_KEY);
    } catch {
      return;
    }
    if (from !== me.slug || phoneQuery.matches) return;
    const hold = document.createElement("div");
    hold.className = "csn-arrive";
    hold.style.backgroundImage = `url(${ASSETS}${me.key}-cover.webp)`;
    deck.appendChild(hold);
    const first = [...deck.querySelectorAll(".case-study-deck__slide")].slice(0, 2);
    const images = first.flatMap((s) => [...s.querySelectorAll("img")]);
    images.forEach((img) => (img.loading = "eager"));
    const video = first[0]?.querySelector("video");
    const loaded = Promise.all([
      ...images.map((img) => img.decode().catch(() => {})),
      video && video.readyState < 2 && new Promise((r) => video.addEventListener("loadeddata", r, { once: true })),
    ]);
    Promise.race([loaded, new Promise((r) => setTimeout(r, 12000))]).then(() => {
      document.documentElement.classList.remove("is-arriving");
      hold.classList.add("is-done");
      setTimeout(() => hold.remove(), 350);
    });
  })();

  /* ---- markup ---- */
  const cardVars = (p, compact) => {
    const c = compact ? p.compact : p.card;
    return `--card-bg:${c.bg};--card-ink:${c.ink};--card-shadow:${c.shadow}`;
  };
  const phoneHTML = (p, which) =>
    `<span class="csn-phone" data-phone="${which}"><i style="background-image:url(${ASSETS}${p.key}-${which}.webp)"></i></span>`;
  const insideHTML = (p) =>
    `<span class="csn-art">${p.key === "snakesafe" ? FLOWER : ""}</span>` +
    `<span class="csn-words"><b>${p.name}</b><span>${p.what}</span><i>${p.where}</i></span>`;

  const section = document.createElement("section");
  section.className = "csn";
  section.setAttribute("aria-label", "More case studies");
  section.style.setProperty("--csn-bg", me.page.bg);
  section.style.setProperty("--csn-ink", me.page.ink);
  section.innerHTML =
    choices
      .map(
        (p) =>
          `<a class="csn-card csn-card--${p.key}" href="../${p.slug}/" draggable="false" aria-label="${p.name}. ${p.what}. ${p.where}">${insideHTML(p)}${phoneHTML(p, "second")}${phoneHTML(p, "main")}</a>`,
      )
      .join("") +
    `<svg class="csn__svg" aria-hidden="true"><g></g><path></path><circle r="5.5" fill="${me.page.ink}"></circle><circle r="5.5" fill="${me.page.ink}"></circle><circle></circle></svg>` +
    `<div class="csn__grab" aria-hidden="true"></div>` +
    `<p class="csn__hint" aria-hidden="true">Pull back, aim, let go</p>`;

  const cards = [...section.querySelectorAll(".csn-card")];
  // Scoped to the overlay: the SnakeSafe card has an svg path of its own.
  const [postA, postB, ballEl] = section.querySelectorAll(".csn__svg > circle");
  const bandEl = section.querySelector(".csn__svg > path");
  const dotsEl = section.querySelector(".csn__svg > g");
  const grabEl = section.querySelector(".csn__grab");
  const hintEl = section.querySelector(".csn__hint");

  /* ---- layout ---- */
  let W = 1;
  let H = 1;
  let compact = false;
  let rects = [];
  let posts = [0, 0, 0, 0];
  let G = 1;

  // The deck scrolls itself on wide screens; the phone version scrolls the window.
  const scroller = () => (phoneQuery.matches ? document.scrollingElement : deck);
  const toEnd = () => {
    const s = scroller();
    return s.scrollHeight - s.clientHeight - s.scrollTop;
  };

  function layout() {
    W = section.clientWidth;
    H = section.clientHeight;
    compact = W < 1000;
    const w = compact ? Math.min(W * 0.43, H * 0.29) : Math.min(W * 0.4085, H * 0.6535);
    const h = compact ? w * 1.5 : (w * 312) / 588;
    const gap = compact ? Math.min(W * 0.06, 40) : w * 0.1;
    const y = H * (compact ? 0.13 : 0.1);
    rects = [
      { x: W / 2 - gap / 2 - w, y, w, h },
      { x: W / 2 + gap / 2, y, w, h },
    ];
    const half = Math.min(W * 0.17, H * 0.135);
    posts = [W / 2 - half, H * 0.7, W / 2 + half, H * 0.7];
    G = H * 3;
    cards.forEach((c, n) => {
      c.classList.toggle("is-compact", compact);
      c.style.cssText = `${cardVars(choices[n], compact)};--u:${unit(rects[n])}px;left:${rects[n].x}px;top:${y}px;width:${w}px;height:${h}px`;
    });
    [postA, postB].forEach((p, n) => {
      p.setAttribute("cx", posts[n * 2]);
      p.setAttribute("cy", posts[1]);
    });
    ballEl.setAttribute("r", radius());
    if (!fly && !hit) reload();
    render();
  }

  const unit = (r) => r.w / (compact ? 168 : 588);
  const radius = () => (compact && W < 720 ? 15 : 18);

  // Where a phone sits inside a card, before any lift.
  function phoneSpot(p, which, r) {
    const u = unit(r);
    if (compact) return { x: 31.9 * u, y: 105.8 * u, w: 104.2 * u, h: 221.9 * u };
    const [x, y] = p[which];
    return { x: x * u, y: y * u, w: 173 * u, h: 368.6 * u };
  }

  function placePhone(el, x, y, w, h) {
    const bezel = w * 0.036;
    const corner = w * 0.15;
    el.style.cssText = `transform:translate(${x}px,${y}px);width:${w}px;height:${h}px;border-radius:${corner}px;box-shadow:0 0 0 ${Math.max(1, w * 0.009)}px #7d7d84,0 ${w * 0.1}px ${w * 0.22}px ${-w * 0.05}px #0006`;
    el.firstChild.style.inset = `${bezel}px`;
    el.firstChild.style.borderRadius = `${corner - bezel}px`;
  }

  /* ---- the physics ---- */
  const DT = 1 / 960;

  // One step of the ball in the band. True once the band has gone flat and let go.
  function band(b, damp) {
    const ax = posts[0] - b.x;
    const ay = posts[1] - b.y;
    const cx = posts[2] - b.x;
    const cy = posts[3] - b.y;
    const l1 = Math.hypot(ax, ay) || 1e-6;
    const l2 = Math.hypot(cx, cy) || 1e-6;
    const T = 265 * Math.max(0, l1 + l2 - (posts[2] - posts[0]) * 0.86);
    b.vx = (b.vx + T * (ax / l1 + cx / l2) * DT) * (1 - damp * DT);
    b.vy = (b.vy + (T * (ay / l1 + cy / l2) + G) * DT) * (1 - damp * DT);
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    return b.vy < 0 && b.y < posts[1];
  }

  function air(b) {
    b.vy += G * DT;
    b.x += b.vx * DT;
    b.y += b.vy * DT;
  }

  const cardAt = (b) =>
    rects.findIndex((r) => b.x > r.x && b.x < r.x + r.w && b.y > r.y && b.y < r.y + r.h);

  // Fire an imaginary ball from (x, y); `each` sees every step of its flight.
  function shoot(x, y, each) {
    const b = { x, y, vx: 0, vy: 0 };
    let free = false;
    for (let k = 0; k < 2200; k += 1) {
      if (!free) free = band(b, 0);
      else {
        air(b);
        if (each(b, k)) return;
      }
      if (b.y > H * 1.2) return;
    }
  }

  function predict() {
    const dots = [];
    let target = -1;
    shoot(ball.x, ball.y, (b, k) => {
      if (k % 20 === 0) dots.push([b.x, b.y]);
      target = cardAt(b);
      return target >= 0 || b.x < -40 || b.x > W + 40;
    });
    return { dots, target };
  }

  // Auto-aim: the draw whose flight passes closest to the middle of a card.
  function solve(n) {
    const r = rects[n];
    const side = n ? 1 : -1;
    const X = r.x + r.w / 2;
    const Y = r.y + r.h / 2;
    let bestPull = 0.15;
    let bestAngle = 0.5;
    let best = Infinity;
    const attempt = (m, a) => {
      let d = Infinity;
      let penalty = 0;
      shoot(posts[0] / 2 + posts[2] / 2 - side * Math.sin(a) * H * m, posts[1] + Math.cos(a) * H * m, (b) => {
        d = Math.min(d, Math.hypot(b.x - X, b.y - Y));
        if (b.y < H * 0.03) penalty = H; // don't lob it off the top of the screen
        return b.vy > 0 && b.y > r.y + r.h;
      });
      if (d + penalty < best - 0.5) {
        best = d + penalty;
        bestPull = m;
        bestAngle = a;
      }
    };
    for (const m of [0.13, 0.16, 0.19]) for (let a = 0.06; a < 1.2; a += 0.1) attempt(m, a);
    for (let k = 0, s = 0.05; k < 3; k += 1, s /= 2.5) {
      const m = bestPull;
      const a = bestAngle;
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) attempt(clamp(m + i * s * 0.3, 0.1, 0.2), a + j * s);
    }
    return [-side * Math.sin(bestAngle) * H * bestPull, Math.cos(bestAngle) * H * bestPull];
  }

  // The empty band after a shot: equal masses joined by pre-stretched springs.
  const N = 61;
  const chain = { x: new Float64Array(N), y: new Float64Array(N), vx: new Float64Array(N), vy: new Float64Array(N) };

  function stepChain() {
    const { x, y, vx, vy } = chain;
    const L = (posts[2] - posts[0]) / (N - 1);
    const rest = L * 0.84;
    const k = Math.min((H * 3.4) ** 2 / (L * L * 0.16), 0.55 / (DT * DT));
    let fx = 0;
    let fy = 0;
    for (let i = 0; i < N; i += 1) {
      let nx = 0;
      let ny = 0;
      if (i < N - 1) {
        const dx = x[i + 1] - x[i];
        const dy = y[i + 1] - y[i];
        const l = Math.hypot(dx, dy) || 1e-6;
        const t = l > rest ? (k * (l - rest)) / l : 0; // a thread pulls, never pushes
        nx = t * dx + 70 * (vx[i + 1] - vx[i]);
        ny = t * dy + 70 * (vy[i + 1] - vy[i]);
      }
      if (i > 0 && i < N - 1) {
        vx[i] = (vx[i] + (nx - fx) * DT) * (1 - 4 * DT);
        vy[i] = (vy[i] + (ny - fy) * DT) * (1 - 4 * DT);
      }
      fx = nx;
      fy = ny;
    }
    for (let i = 1; i < N - 1; i += 1) {
      x[i] += vx[i] * DT;
      y[i] += vy[i] * DT;
    }
  }

  // Lay the band along post, tangent, under the ball, tangent, post.
  function wrap() {
    const r = radius();
    const tangent = (px, py) => {
      const d = Math.max(r + 0.01, Math.hypot(px - ball.x, py - ball.y));
      const m = Math.atan2(py - ball.y, px - ball.x);
      const o = Math.acos(r / d);
      let a = Math.sin(m + o) > Math.sin(m - o) ? m + o : m - o;
      while (a - Math.PI / 2 > Math.PI) a -= 2 * Math.PI;
      while (a - Math.PI / 2 < -Math.PI) a += 2 * Math.PI;
      return a;
    };
    const a = tangent(posts[0], posts[1]);
    const c = tangent(posts[2], posts[3]);
    const q = [[posts[0], posts[1]]];
    for (let i = 0; i <= 10; i += 1) {
      const t = mix(a, c, i / 10);
      q.push([ball.x + Math.cos(t) * r, ball.y + Math.sin(t) * r]);
    }
    q.push([posts[2], posts[3]]);
    const len = [0];
    for (let i = 1; i < q.length; i += 1) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const total = len[len.length - 1];
    for (let i = 0, j = 1; i < N; i += 1) {
      const at = (total * i) / (N - 1);
      while (j < len.length - 1 && len[j] < at) j += 1;
      const f = clamp((at - len[j - 1]) / (len[j] - len[j - 1] || 1));
      chain.x[i] = mix(q[j - 1][0], q[j][0], f);
      chain.y[i] = mix(q[j - 1][1], q[j][1], f);
      chain.vx[i] = 0;
      chain.vy[i] = 0;
    }
  }

  /* ---- state ---- */
  let ball = { x: 0, y: 0, vx: 0, vy: 0 };
  let drag = null; // a hand on the ball
  let auto = null; // the page taking the shot for you
  let fly = null; // the ball in the air
  let hit = null; // the card it landed on
  let armed = false; // drawn far enough to fire
  let loosed = false; // let go, band still pushing
  let aim = { dots: [], target: -1 };
  const lift = [0, 0];
  let spare = 0;

  function reload() {
    ball = { x: W / 2, y: posts[1] + 1, vx: 0, vy: 0 };
    for (let k = 0; k < 900; k += 1) band(ball, 12);
    wrap();
    fly = null;
    armed = false;
    loosed = false;
    aim = { dots: [], target: -1 };
  }

  // Pulling gets harder the further you go.
  function resist(dx, dy) {
    const max = H * 0.23;
    const l = Math.hypot(dx, dy);
    const r = l > 0 ? (max * Math.tanh(l / max)) / l : 0;
    return [dx * r, Math.max(-H * 0.03, dy * r)];
  }

  /* ---- scrolling as a hand ---- */
  // Past the bottom of the page, the wheel draws the ball back. The shot goes when the
  // gesture ends, or when a trackpad starts coasting on its own momentum.
  const wheel = { on: false, travel: 0, last: 0, peak: 0, prev: 0, quiet: 0, coasting: false, since: 0, pull: null };

  function onWheel(e) {
    if (hit) {
      e.preventDefault();
      return;
    }
    const now = performance.now();
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY * (e.deltaMode === 1 ? 16 : 1) : 0;
    const gap = now - wheel.last;
    wheel.last = now;
    wheel.quiet = 0;
    if (gap > 130) {
      wheel.coasting = false;
      wheel.peak = 0;
      wheel.prev = 0;
    }
    if (toEnd() > 3) {
      wheel.since = 0;
      return;
    }
    if (!wheel.since) {
      // The scroll that brought you here shouldn't also fire the slingshot.
      wheel.since = now;
      wheel.coasting = gap < 130;
    }
    if (wheel.coasting && d > wheel.prev * 1.5 && d > 14 && now - wheel.since > 200) {
      wheel.coasting = false;
      wheel.peak = d;
    }
    wheel.prev = d;
    if (d < 0) {
      wheel.on = false;
      wheel.pull = null;
      armed = false;
      return;
    }
    e.preventDefault();
    if (wheel.coasting || d === 0 || fly || auto || drag || loosed) return;
    wheel.peak = Math.max(wheel.peak, d);
    if (wheel.on && d < wheel.peak * 0.22) {
      wheel.coasting = true;
      wheel.on = false;
      return;
    }
    if (!wheel.on) {
      wheel.on = true;
      wheel.travel = 0;
      wheel.pull = solve(pointer !== null && pointer > W / 2 ? 1 : 0);
    }
    wheel.travel += d * 0.62;
    wake();
  }

  /* ---- each frame ---- */
  function update(dt) {
    const cx = (posts[0] + posts[2]) / 2;
    let held = false;
    wheel.quiet += Math.min(dt, 0.034);
    if (wheel.on && wheel.quiet > 0.12) wheel.on = false;

    if (!hit && !fly) {
      let q = null;
      if (auto) {
        auto.t += dt;
        const e = ease(clamp(auto.t / 0.5));
        q = auto.pull.map((v) => v * e);
        armed = e > 0.4;
        if (auto.t > 0.68) {
          ball = { x: cx + q[0], y: posts[1] + q[1], vx: 0, vy: 0 };
          auto = null;
          q = null;
          loosed = true;
        }
      } else if (drag) {
        q = resist(drag.x - drag.x0, drag.y - drag.y0);
        armed = Math.hypot(...q) > H * 0.05 && q[1] > H * 0.02;
        if (drag.done) {
          loosed = armed;
          drag = null;
          q = null;
        }
      } else if (wheel.on && wheel.pull) {
        const e = clamp(wheel.travel / (H * 0.42));
        q = wheel.pull.map((v) => v * e);
        armed = e > 0.5;
      } else if (wheel.pull) {
        // Drawn far enough: finish the pull, then let go. Otherwise it just springs back.
        if (armed) {
          auto = { pull: wheel.pull, t: 0.3 };
          q = [ball.x - cx, ball.y - posts[1]];
        }
        wheel.pull = null;
      }

      if (q) {
        const k = auto ? 1 : 1 - Math.exp(-dt * 38);
        ball.x = mix(ball.x, cx + q[0], k);
        ball.y = mix(ball.y, posts[1] + q[1], k);
        ball.vx = 0;
        ball.vy = 0;
        held = true;
      } else {
        spare = Math.min(spare + dt, 0.05);
        while (spare >= DT) {
          spare -= DT;
          if (band(ball, loosed ? 0 : 7) && loosed) {
            fly = { ...ball };
            loosed = false;
            armed = false;
            break;
          }
        }
      }
      wrap();
      if (fly) {
        // The empty band keeps some of the momentum, and twangs.
        for (let i = 1; i < N - 1; i += 1) {
          const w = 1 - Math.abs((2 * i) / (N - 1) - 1);
          chain.vx[i] = fly.vx * w * 0.8;
          chain.vy[i] = fly.vy * w * 0.8;
        }
      }
      if (held && armed) aim = predict();
      else aim = { dots: [], target: fly || loosed ? aim.target : -1 };
    } else {
      spare = Math.min(spare + dt, 0.05);
      while (spare >= DT) {
        spare -= DT;
        stepChain();
        if (fly && !hit) {
          air(fly);
          const n = cardAt(fly);
          if (n >= 0) {
            hit = { n, t: 0, x: fly.x, y: fly.y, vx: fly.vx, vy: fly.vy };
            open(n);
          } else if (fly.y > H + 60 || fly.x < -80 || fly.x > W + 80) {
            reload();
          }
        }
      }
    }
    if (hit) hit.t += dt;

    const target = hit ? hit.n : aim.target;
    let moving = held || loosed || !!fly || !!hit || !!auto || wheel.on || Math.hypot(ball.vx, ball.vy) > 2;
    lift.forEach((v, n) => {
      const to = n === target ? 1 : 0;
      lift[n] = v + (to - v) * (1 - Math.exp(-dt * 12));
      if (Math.abs(to - lift[n]) > 0.002) moving = true;
      else lift[n] = to;
    });
    render(held);
    if (hit) unfold();
    return moving;
  }

  function render(held = false) {
    const target = hit ? hit.n : aim.target;
    const busy = held || loosed || fly || hit;
    cards.forEach((c, n) => {
      const p = choices[n];
      const r = rects[n];
      let transform = `scale(${1 + lift[n] * 0.03})`;
      let jolt = 0;
      if (hit && hit.n === n) {
        const k = Math.sin(hit.t * 34) * Math.exp(-hit.t * 11);
        const a = (hit.x - r.x - r.w / 2) / r.w;
        transform = `translate(${hit.vx * 0.012 * k}px,${hit.vy * 0.014 * k}px) rotate(${-a * 7 * k}deg)`;
        jolt = Math.sin(hit.t * 30) * Math.exp(-hit.t * 9);
      }
      c.style.transform = transform;
      c.style.transition = "opacity .3s";
      c.style.opacity = busy && target >= 0 && target !== n ? 0.35 : 1;
      c.querySelectorAll(".csn-phone").forEach((el) => {
        const which = el.dataset.phone;
        if (compact && which === "second") {
          el.style.display = "none";
          return;
        }
        const s = phoneSpot(p, which, r);
        const depth = which === "main" ? 1 : 0.55; // the nearer phone moves more
        placePhone(el, s.x, s.y + (jolt * 0.06 - lift[n] * 0.1) * s.w * depth, s.w, s.h);
      });
    });

    const b = hit || fly || ball;
    const colour = target >= 0 ? choices[target].accent : null;
    ballEl.setAttribute("cx", b.x);
    ballEl.setAttribute("cy", b.y);
    ballEl.setAttribute("fill", colour || me.page.ink);
    ballEl.style.opacity = hit ? clamp(1 - hit.t * 9) : 1;
    grabEl.style.transform = `translate(${ball.x}px,${ball.y}px)`;

    let length = 0;
    let d = `M${chain.x[0]} ${chain.y[0]}`;
    for (let i = 1; i < N; i += 1) {
      length += Math.hypot(chain.x[i] - chain.x[i - 1], chain.y[i] - chain.y[i - 1]);
      d += `L${chain.x[i].toFixed(1)} ${chain.y[i].toFixed(1)}`;
    }
    bandEl.setAttribute("d", d);
    bandEl.setAttribute("stroke", colour || me.accent);
    // Elastic gets thinner as it stretches.
    bandEl.setAttribute("stroke-width", 4 / Math.sqrt(Math.max(0.6, (length / (posts[2] - posts[0])) ** 6)));

    dotsEl.innerHTML = aim.dots
      .map(
        ([x, y], i) =>
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(1.8, 4.2 - i * 0.06)}" fill="${colour || me.page.ink}" opacity="${clamp(1 - i * 0.02, 0.3, 1)}"/>`,
      )
      .join("");
    hintEl.style.opacity = busy ? 0 : "";
  }

  /* ---- opening the next page ---- */
  let sheet = null;

  function open(n) {
    const p = choices[n];
    document.body.style.pointerEvents = "none";
    sheet = document.createElement("div");
    sheet.className = "csn-open";
    sheet.style.cssText = `background:${p.page.bg};visibility:hidden`;
    sheet.innerHTML =
      `<div class="csn-open__box csn-card--${p.key}${compact ? " is-compact" : ""}">${insideHTML(p)}</div>` +
      `${compact ? "" : phoneHTML(p, "second")}${phoneHTML(p, "main")}` +
      `<div class="csn-open__cover" style="${phoneQuery.matches ? `background:${p.page.bg}` : `background-color:${p.page.bg};background-image:url(${ASSETS}${p.key}-cover.webp)`}"></div>`;
    document.body.appendChild(sheet);
  }

  function unfold() {
    if (hit.t < 0.2 || !sheet || hit.gone) return;
    const p = choices[hit.n];
    const r = rects[hit.n];
    const at = section.getBoundingClientRect();
    const VW = document.documentElement.clientWidth;
    const VH = window.innerHeight;
    const e = ease(clamp((hit.t - 0.2) / 0.62));
    const g = ease(clamp((hit.t - 0.2) / 0.5)); // the phone gets there first
    const x = mix(at.left + r.x, 0, e);
    const y = mix(at.top + r.y, 0, e);
    const w = mix(r.w, VW, e);
    const h = mix(r.h, VH, e);
    const u = unit(r);
    const [box] = sheet.children;
    const cover = sheet.lastElementChild;
    sheet.style.visibility = "visible";
    sheet.style.clipPath = `inset(${y}px ${VW - x - w}px ${VH - y - h}px ${x}px round ${mix(14 * u, 0, e)}px)`;
    // The colours are written in --u, so they have to live on the element that sets it.
    box.style.cssText = `${cardVars(p, compact)};left:${x}px;top:${y}px;width:${w}px;height:${h}px;--u:${u}px`;
    box.querySelector(".csn-words").style.opacity = clamp(1 - e * 3.5);

    sheet.querySelectorAll(".csn-phone").forEach((el) => {
      const which = el.dataset.phone;
      const s = phoneSpot(p, which, r);
      const sx = at.left + r.x + s.x;
      const sy = at.top + r.y + s.y - s.w * 0.1 * (which === "main" ? 1 : 0.55);
      if (which === "second") {
        // Drops out of the way.
        placePhone(el, sx + (x - at.left - r.x) * 0.6, sy + g * VH * 0.9, s.w, s.h);
      } else if (compact) {
        placePhone(el, mix(sx, VW / 2 - s.w / 2, g), mix(sy, VH * 0.2, g), s.w, s.h);
        el.style.opacity = 1 - clamp((e - 0.45) / 0.3);
      } else {
        const k = VW / 1440;
        placePhone(el, mix(sx, VW / 2 - 98.5 * k, g), mix(sy, p.coverPhone * k, g), mix(s.w, 197 * k, g), mix(s.h, 407 * k, g));
      }
    });
    cover.style.opacity = clamp((e - 0.76) / 0.22);

    if (e >= 1) {
      hit.gone = true;
      try {
        sessionStorage.setItem(ARRIVE_KEY, p.slug);
      } catch {
        // Without storage the next page simply loads as usual.
      }
      location.href = cards[hit.n].href;
    }
  }

  // Coming back through the back button: put everything where it was.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted || !hit) return;
    sheet?.remove();
    sheet = null;
    hit = null;
    document.body.style.pointerEvents = "";
    lift.fill(0);
    reload();
    render();
  });

  /* ---- input ---- */
  let pointer = null;
  const local = (e) => {
    const r = section.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const settle = () => {
    if (toEnd() > 1) scroller().scrollTo({ top: scroller().scrollHeight, behavior: "smooth" });
  };

  section.addEventListener("pointermove", (e) => {
    [pointer] = local(e);
  });
  section.addEventListener("pointerleave", () => {
    pointer = null;
  });

  grabEl.addEventListener("pointerdown", (e) => {
    if (fly || hit || auto || loosed || (e.pointerType === "mouse" && e.button !== 0)) return;
    settle();
    drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    grabEl.setPointerCapture(e.pointerId);
    wake();
  });
  grabEl.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  ["pointerup", "pointercancel"].forEach((type) =>
    grabEl.addEventListener(type, () => {
      if (drag) drag.done = true;
    }),
  );

  cards.forEach((c, n) => {
    c.addEventListener("dragstart", (e) => e.preventDefault());
    c.addEventListener("click", (e) => {
      // New tab, reduced motion: behave like the plain link it is.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || still.matches) return;
      e.preventDefault();
      if (fly || hit || auto || drag || loosed) return;
      settle();
      auto = { pull: solve(n), t: 0 };
      wake();
    });
  });
  window.addEventListener("wheel", (e) => {
    if (!still.matches && !document.querySelector(".is-research-popup-open")) onWheel(e);
  }, { passive: false });

  /* ---- running only while there's something to see ---- */
  let raf = 0;
  let last = 0;
  let visible = false;

  function frame(now) {
    raf = 0;
    const dt = clamp((now - (last || now)) / 1000, 0, 0.05);
    last = now;
    const moving = update(dt);
    if (visible && (moving || dt === 0)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  let warmed = false;
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      document.documentElement.classList.toggle("is-at-ending", entry.intersectionRatio > 0.3);
      if (!visible) return;
      wake();
      if (warmed) return;
      warmed = true;
      // Have both possible next pages ready before anyone picks one.
      choices.forEach((p) => {
        const link = document.createElement("link");
        link.rel = "prefetch";
        link.href = `../${p.slug}/`;
        document.head.appendChild(link);
        if (!phoneQuery.matches) new Image().src = `${ASSETS}${p.key}-cover.webp`;
      });
    },
    { threshold: [0, 0.3, 0.6] },
  ).observe(section);

  function mount() {
    (phoneQuery.matches && mobileArticle ? mobileArticle : deck).appendChild(section);
    layout();
  }
  phoneQuery.addEventListener("change", mount);
  new ResizeObserver(() => {
    if (!hit && (section.clientWidth !== W || section.clientHeight !== H)) layout();
  }).observe(section);
  mount();
})();
