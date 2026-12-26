// Projects. To add one, copy a line and change it.
// kind: "product" | "study" | "play". Leave url empty if there's nothing to link to yet.
const me = "https://raghavprasanna.co.uk/";
const projects = [
  { name: "Open Benchroom", kind: "product", img: "benchroom.jpg", note: "A thinking bench with an AI that stays on your own computer.", tag: "Local AI", stage: "Alpha", url: me + "openbenchroom.html" },
  { name: "AirPaste", kind: "product", img: "airpaste.jpg", note: "A free, open-source canvas for links, notes and images, made for visual thinkers.", tag: "Desktop app", stage: "Beta", url: "https://airpaste.co.uk/" },
  { name: "Listenr", kind: "product", img: "listenr.jpg", note: "Building and running the website and backend behind Listenr.", tag: "Web and backend", stage: "Live", url: "https://www.listenr.in/" },
  { name: "QUTE Display", kind: "product", img: "qute.jpg", note: "A CRT-inspired desktop dashboard for checklists, notes and music.", tag: "Desktop dashboard", stage: "Open source", url: "https://github.com/DEDROX2K/QUTE-display" },
  { name: "CareRelay", kind: "study", img: "carerelay.jpg", note: "An alert and escalation dashboard for remote patient monitoring.", tag: "Healthcare", stage: "Case study", url: me + "carerelay.html" },
  { name: "Waave", kind: "study", img: "waave.webp", note: "Budget nudges inside everyday UPI payments.", tag: "Fintech", stage: "Case study", url: me + "waave.html" },
  { name: "Tallybird", kind: "study", img: "tallybird.jpg", note: "A redesign of a UK Self Assessment tax filing app.", tag: "Fintech", stage: "Case study", url: me + "tallybird.html" },
  { name: "Opendatabay", kind: "study", img: "opendatabay.jpg", note: "Helping sellers and buyers trust an AI data marketplace.", tag: "Product design", stage: "Concept", url: me + "opendatabay.html" },
  { name: "Clear Breath", kind: "study", img: "clearbreath.jpg", note: "A CBT app for quitting smoking, with logging cut from 7 steps to 3.", tag: "Health", stage: "Case study", url: me + "Case1.html" },
  { name: "Air Buddy", kind: "study", img: "airbuddy.jpg", note: "AR wayfinding and a people finder for busy airports.", tag: "Travel", stage: "Case study", url: me + "Case2.html" },
  { name: "Research process", kind: "study", img: "research.jpg", note: "How a new app idea gets pressure-tested before any design starts.", tag: "UX research", stage: "Method", url: me + "case3.html" },
  { name: "Interactive Spaces", kind: "study", art: "spaces", note: "Interactive experiences that make real places more interesting to be in.", tag: "Installations", stage: "In pitch", url: "" },
  { name: "Pixel and Cove Icons", kind: "play", img: "icons.jpg", note: "Two icon families: 1,348 SVGs, with animations and cursors.", tag: "Icon design", stage: "Released", url: me + "icons.html" },
  { name: "Highlighter", kind: "play", art: "marker", note: "A text marker that never draws the same stroke twice.", tag: "Interaction", stage: "Try it", url: me + "play-highlighter.html" },
  { name: "Pull cord", kind: "play", art: "cord", note: "A lamp switch for dark mode, on a rope that swings and settles.", tag: "Physics", stage: "Try it", url: me + "play-pullcord.html" },
  { name: "Cozy Rally", kind: "play", img: "cozyrally.jpg", note: "A snowy night drive through a PS1-style blizzard.", tag: "Game", stage: "Play it", url: me + "games/cozy-rally/" },
];

const art = {
  spaces: '<svg viewBox="0 0 400 300" aria-hidden="true" fill="none" stroke="#c92a55" stroke-width="2"><path d="M40 40 130 90h140l90-50M40 270l90-70h140l90 70M130 90v110M270 90v110"/><g opacity=".55"><ellipse cx="200" cy="235" rx="22" ry="8"/><ellipse cx="200" cy="235" rx="48" ry="17"/><ellipse cx="200" cy="235" rx="78" ry="28"/></g><circle cx="200" cy="150" r="14" fill="#4a1f30" stroke="none"/><path d="M200 170v58" stroke="#4a1f30" stroke-width="16" stroke-linecap="round"/></svg>',
  marker: '<svg viewBox="0 0 400 300" aria-hidden="true"><path d="M62 132q70-9 140-3t136-6l-3 34q-80 8-142 3t-133 6z" fill="#c92a55" opacity=".35"/><g font-family="Fraunces, serif" font-size="34" fill="#4a1f30" text-anchor="middle"><text x="200" y="110">every stroke is</text><text x="200" y="157">a little different</text></g></svg>',
  cord: '<svg viewBox="0 0 400 300" aria-hidden="true" fill="none"><path d="M200 0c4 60 34 100 26 188" stroke="#4a1f30" stroke-width="3"/><circle cx="225" cy="208" r="21" fill="#c92a55"/><path d="M90 232q80 26 220 0" stroke="#c92a55" stroke-width="2" stroke-dasharray="3 9"/></svg>',
};

const grid = document.getElementById("grid");
grid.innerHTML = projects.map(p => {
  const tag = p.url ? "a" : "div";
  const link = p.url ? `href="${p.url}" target="_blank" rel="noopener"` : "";
  const media = p.img ? `<img src="assets/work/${p.img}" alt="" loading="lazy">` : art[p.art];
  return `<li data-kind="${p.kind}"><${tag} class="card" ${link}>
    <div class="shot">${media}</div>
    <div class="info"><h3>${p.name}</h3><p>${p.note}</p>
    <div class="meta"><span>${p.tag}</span><b>${p.stage}</b></div></div></${tag}></li>`;
}).join("");

const buttons = document.querySelectorAll("[data-filter]");
buttons.forEach(button => button.addEventListener("click", () => {
  const want = button.dataset.filter;
  buttons.forEach(b => b.setAttribute("aria-pressed", b === button));
  let shown = 0;
  [...grid.children].forEach(li => {
    li.hidden = want !== "all" && li.dataset.kind !== want;
    if (!li.hidden) shown++;
  });
  document.getElementById("count").textContent = `${shown} projects shown`;
}));

// The berry: 200 seeds spread by the golden angle over a strawberry-shaped surface.
(() => {
  const canvas = document.getElementById("berry");
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const golden = Math.PI * (3 - Math.sqrt(5));

  // t runs from 0 (stem) to 1 (tip); returns the radius of the berry at that height
  const radius = t => Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, t * .88 + .06)))) * (1 - .56 * t * t);
  const surface = (t, a, swell = 1) => {
    const r = radius(t) * .82 * swell;
    return [Math.cos(a) * r, t * 1.9 - .9, Math.sin(a) * r];
  };
  const seeds = Array.from({ length: 200 }, (_, i) => surface((i + .5) / 200, i * golden));
  const rings = Array.from({ length: 9 }, (_, i) => Array.from({ length: 61 }, (_, j) => surface((i + .5) / 9, j / 60 * Math.PI * 2)));
  const leaves = Array.from({ length: 6 }, (_, i) => {
    const a = i / 6 * Math.PI * 2;
    const at = (r, da, y) => [Math.cos(a + da) * r, y, Math.sin(a + da) * r];
    return [at(.05, 0, -.98), at(.4, -.34, -1.02), at(.78, 0, -.8), at(.4, .34, -1.02)];
  });
  const stem = [[0, -.98, 0], [.04, -1.14, 0], [.14, -1.25, 0]];

  let size = 0, angle = 0, tilt = -.3, pointer = null, visible = true, frame = 0;

  const project = ([x, y, z]) => {
    const x1 = x * Math.cos(angle) - z * Math.sin(angle);
    const z1 = x * Math.sin(angle) + z * Math.cos(angle);
    const y1 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
    const s = size * .33 * (3.6 / (3.6 + z2));
    return [size / 2 + x1 * s, size / 2 + y1 * s, z2];
  };
  const path = points => {
    ctx.beginPath();
    points.map(project).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  };

  function draw() {
    ctx.clearRect(0, 0, size, size);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(201,42,85,.16)";
    rings.forEach(ring => { path(ring); ctx.stroke(); });

    seeds.map(project).sort((a, b) => b[2] - a[2]).forEach(([x, y, z]) => {
      const near = (1 - z) / 2;                       // 0 at the back, 1 at the front
      const d = pointer ? Math.hypot(x - pointer[0], y - pointer[1]) : Infinity;
      const lift = Math.max(0, 1 - d / (size * .18)); // seeds swell under the pointer
      ctx.fillStyle = `rgba(201,42,85,${.18 + .82 * Math.max(0, Math.min(1, near))})`;
      ctx.beginPath();
      ctx.arc(x, y, size * (.004 + .006 * near + .009 * lift), 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(79,122,84,.82)";
    leaves.forEach(leaf => { path(leaf); ctx.closePath(); ctx.fill(); });
    ctx.strokeStyle = "#4f7a54";
    ctx.lineWidth = size * .016;
    ctx.lineCap = "round";
    path(stem); ctx.stroke();
  }

  function tick() {
    angle += .0035;
    draw();
    frame = visible && !still ? requestAnimationFrame(tick) : 0;
  }
  const start = () => { if (!frame) frame = requestAnimationFrame(tick); };

  new ResizeObserver(() => {
    size = canvas.clientWidth;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
    start();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); }).observe(canvas);

  canvas.addEventListener("pointermove", e => {
    const box = canvas.getBoundingClientRect();
    pointer = [e.clientX - box.left, e.clientY - box.top];
    if (still) draw();
  });
  canvas.addEventListener("pointerleave", () => { pointer = null; if (still) draw(); });
})();
