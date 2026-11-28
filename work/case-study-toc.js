/* "On this page" section nav for case-study pages.
   One label per section (slides marked data-section-start). A hairline runs beside
   the labels and bends into a curve at the active section; the bend glides to the
   next section as you scroll or click, and a faint grey bend follows the hover. */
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
  };

  const starts = [...deck.querySelectorAll("[data-section-start]")];
  if (starts.length < 2) return;
  const sections = starts.map((el) => {
    const id = el.dataset.sectionStart;
    return { id, el, label: el.dataset.navLabel || LABELS[id] || id.replace(/-/g, " ") };
  });

  const TRACK_X = 1.5; // hairline position inside the svg
  const BEND = 6; // how far the curve bows out
  const HALF = 13; // half-height of the bend

  const nav = document.createElement("nav");
  nav.className = "cs-toc";
  nav.setAttribute("aria-label", "On this page");
  nav.innerHTML = `
    <p class="cs-toc__title">On this page</p>
    <div class="cs-toc__body">
      <svg class="cs-toc__track" aria-hidden="true"><path class="cs-toc__line"></path><path class="cs-toc__active"></path></svg>
      <ol class="cs-toc__list">
        ${sections.map((s, i) => `<li><a class="cs-toc__link" href="#${s.id}" data-index="${i}">${s.label}</a></li>`).join("")}
      </ol>
    </div>`;
  document.body.appendChild(nav);

  const body = nav.querySelector(".cs-toc__body");
  const svg = nav.querySelector(".cs-toc__track");
  const line = nav.querySelector(".cs-toc__line");
  const activePath = nav.querySelector(".cs-toc__active");
  const links = [...nav.querySelectorAll(".cs-toc__link")];

  let centers = [];
  let height = 0;
  let active = 0;
  let hover = -1;
  // animated values
  let activeY = 0;
  let hoverY = 0;
  let hoverAmp = 0;
  let raf = 0;

  function measure() {
    const top = body.getBoundingClientRect().top;
    centers = links.map((a) => {
      const r = a.getBoundingClientRect();
      return r.top - top + r.height / 2;
    });
    height = body.getBoundingClientRect().height;
    svg.setAttribute("viewBox", `0 0 ${BEND + 4} ${height}`);
    svg.style.height = `${height}px`;
  }

  // A vertical line from 0 to height with smooth bends at the given centres.
  function bendPath(bends) {
    const x = TRACK_X;
    let d = `M ${x} 0`;
    bends
      .filter((b) => b.amp > 0.05)
      .sort((a, b) => a.c - b.c)
      .forEach(({ c, amp }) => {
        const a = c - HALF;
        const b = c + HALF;
        d += ` L ${x} ${a.toFixed(2)}`;
        d += ` C ${x} ${(c - HALF / 2).toFixed(2)} ${(x + amp).toFixed(2)} ${(c - HALF / 2).toFixed(2)} ${(x + amp).toFixed(2)} ${c.toFixed(2)}`;
        d += ` C ${(x + amp).toFixed(2)} ${(c + HALF / 2).toFixed(2)} ${x} ${(c + HALF / 2).toFixed(2)} ${x} ${b.toFixed(2)}`;
      });
    return `${d} L ${x} ${height}`;
  }

  function bendOnly(c, amp) {
    const x = TRACK_X;
    return `M ${x} ${(c - HALF).toFixed(2)} C ${x} ${(c - HALF / 2).toFixed(2)} ${(x + amp).toFixed(2)} ${(c - HALF / 2).toFixed(2)} ${(x + amp).toFixed(2)} ${c.toFixed(2)} C ${(x + amp).toFixed(2)} ${(c + HALF / 2).toFixed(2)} ${x} ${(c + HALF / 2).toFixed(2)} ${x} ${(c + HALF).toFixed(2)}`;
  }

  function draw() {
    raf = 0;
    const targetY = centers[active] ?? 0;
    activeY += (targetY - activeY) * 0.2;
    if (Math.abs(targetY - activeY) < 0.05) activeY = targetY;

    const showHover = hover >= 0 && hover !== active;
    if (showHover) {
      if (hoverAmp < 0.05) hoverY = centers[hover];
      hoverY += (centers[hover] - hoverY) * 0.3;
    }
    const targetAmp = showHover ? BEND * 0.75 : 0;
    hoverAmp += (targetAmp - hoverAmp) * 0.25;
    if (Math.abs(targetAmp - hoverAmp) < 0.02) hoverAmp = targetAmp;

    const bends = [{ c: activeY, amp: BEND }];
    // Keep the hover bend apart from the active one so the two don't merge.
    if (hoverAmp > 0.05 && Math.abs(hoverY - activeY) > HALF * 2) bends.push({ c: hoverY, amp: hoverAmp });
    line.setAttribute("d", bendPath(bends));
    activePath.setAttribute("d", bendOnly(activeY, BEND));

    const settled = activeY === targetY && hoverAmp === targetAmp && (!showHover || Math.abs(centers[hover] - hoverY) < 0.05);
    if (!settled) raf = requestAnimationFrame(draw);
  }

  function queue() {
    if (!raf) raf = requestAnimationFrame(draw);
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
    queue();
  }

  // Active section: the last one whose top has passed a line 35% down the viewport.
  function onScroll() {
    const line35 = deck.getBoundingClientRect().top + deck.clientHeight * 0.35;
    let index = 0;
    sections.forEach((s, i) => {
      if (s.el.getBoundingClientRect().top <= line35) index = i;
    });
    if (deck.scrollTop + deck.clientHeight >= deck.scrollHeight - 4) index = sections.length - 1;
    setActive(index);
  }

  links.forEach((a, i) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const top = sections[i].el.getBoundingClientRect().top - deck.getBoundingClientRect().top + deck.scrollTop;
      deck.scrollTo({ top, behavior: "smooth" });
      setActive(i);
    });
    a.addEventListener("pointerenter", () => {
      hover = i;
      links.forEach((l, j) => l.classList.toggle("is-hover", j === i));
      queue();
    });
  });
  body.addEventListener("pointerleave", () => {
    hover = -1;
    links.forEach((l) => l.classList.remove("is-hover"));
    queue();
  });

  deck.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    measure();
    activeY = centers[active] ?? 0;
    queue();
  });

  const start = () => {
    measure();
    onScroll();
    activeY = centers[active] ?? 0;
    queue();
    nav.classList.add("is-ready");
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else start();
})();
