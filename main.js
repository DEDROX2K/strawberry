// ---- Edit these ------------------------------------------------------------
// The two faces: this is also the logo. "img" is the still picture. For blinking
// clips, drop them into assets/team/ and write the file names in "video". If both people are in one clip, use the same file twice and
// set "crop" to "25% 50%" for the left person and "75% 50%" for the right one.
const team = [
  { name: "Raghav", img: "raghav.png", video: "", crop: "50% 50%" },
  { name: "", img: "partner.png", video: "", crop: "50% 50%" },
];
// The pictures in "Lately". Put your own in assets/stories/ and point to them
// like this: { img: "stories/studio.jpg", caption: "In the studio" }
const stories = [
  { img: "work/cozyrally.jpg", caption: "Cozy Rally" },
  { img: "work/clearbreath-app.jpg", caption: "Clear Breath" },
  { img: "work/benchroom-brand.jpg", caption: "Benchroom" },
  { img: "work/icons.jpg", caption: "Pixel and Cove Icons" },
  { img: "work/airpaste-canvas.jpg", caption: "AirPaste" },
  { img: "work/waave.webp", caption: "Waave" },
];
// Writing. To add a piece, put its picture in assets/work/ and copy a line.
const writing = [
  { title: "Designing an alert system where eight seconds matter", img: "carerelay.jpg", url: "https://raghavprasanna.co.uk/carerelay.html" },
  { title: "Researching an app idea before designing it", img: "research.jpg", url: "https://raghavprasanna.co.uk/case3.html" },
  { title: "A room of AI voices on your own PC", img: "benchroom-brand.jpg", url: "https://raghavprasanna.co.uk/openbenchroom.html" },
  { title: "Making an AI data marketplace people can trust", img: "opendatabay.jpg", url: "https://raghavprasanna.co.uk/opendatabay.html" },
];
// Where the "Start a project" form sends messages. While this is empty,
// the form copies the message so the visitor can paste it to you.
const contactEmail = "raghavprasanna2000@gmail.com";
// Where "Book a call" goes, and the other ways to reach you.
const bookingUrl = "https://raghavprasanna.co.uk/#about";
const contact = [
  ["Book a call", bookingUrl],
  ["Portfolio", "https://raghavprasanna.co.uk/"],
];
// ----------------------------------------------------------------------------

// The two main projects.
const main = [
  { name: "Benchroom", img: "benchroom-brand.jpg", note: "A thinking bench for the AI running on your own PC", url: "https://open-benchroom.pages.dev" },
  { name: "AirPaste", img: "airpaste-canvas.jpg", note: "A local-first canvas for saving links, text and images", url: "https://airpaste.co.uk/" },
];
// Design images. To add one, put the picture in assets/work/ and copy a line.
const me = "https://raghavprasanna.co.uk/";
const designs = [
  { name: "Waave", img: "waave.webp", note: "Finance app", url: me + "waave.html" },
  { name: "Pixel and Cove Icons", img: "icons.jpg", note: "Icon design", url: me + "icons.html" },
  { name: "CareRelay", img: "carerelay.jpg", note: "Patient monitoring dashboard", url: me + "carerelay.html" },
  { name: "Clear Breath", img: "clearbreath-app.jpg", note: "Quit smoking app", url: me + "Case1.html" },
  { name: "Tallybird", img: "tallybird.jpg", note: "Tax filing web app", url: me + "tallybird.html" },
  { name: "Opendatabay", img: "opendatabay.jpg", note: "Data marketplace concept", url: me + "opendatabay.html" },
  { name: "Cozy Rally", img: "cozyrally.jpg", note: "Game", url: me + "games/cozy-rally/" },
  { name: "Research process", img: "research.jpg", note: "UX research", url: me + "case3.html" },
  { name: "Clear Breath", img: "clearbreath.jpg", note: "Mobile screens", url: me + "Case1.html" },
];

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const external = 'target="_blank" rel="noopener"';

// Faces
const face = (p, label) => p.video
  ? `<span class="face"><video src="assets/team/${p.video}" style="object-position:${p.crop}" muted loop playsinline ${still ? "" : "autoplay"} preload="auto"></video>${label}</span>`
  : p.img
    ? `<span class="face"><img src="assets/team/${p.img}" alt="${p.name}" draggable="false">${label}</span>`
    : `<span class="face empty">${label}</span>`;
document.querySelectorAll(".flyer, .small").forEach(el => el.innerHTML = team.map(p => face(p, "")).join(""));
document.querySelectorAll(".spot, .mini").forEach(el => el.innerHTML = team.map(() => '<span class="face"></span>').join(""));
document.querySelector(".pair").innerHTML = team.map(p => face(p, p.name ? `<span>${p.name}</span>` : "")).join("");

document.querySelectorAll("[data-book]").forEach(a => Object.assign(a, { href: bookingUrl, target: "_blank", rel: "noopener" }));
document.getElementById("contact").innerHTML = contact.map(([t, u]) => `<li><a href="${u}" ${external}>${t}</a></li>`).join("");

// Main projects and design grid
const card = (p, cursor) => `<li><a class="card" href="${p.url}" ${external} ${cursor ? `data-cursor="${cursor}"` : ""}><div class="shot"><img src="assets/work/${p.img}" alt="${p.name}" loading="lazy"></div><p><b>${p.name}.</b> ${p.note}</p></a></li>`;
document.getElementById("grid-main").innerHTML = main.map(p => card(p, "View project")).join("");
document.getElementById("grid-design").innerHTML = designs.map(p => card(p)).join("");

// Smooth scrolling. Without the library, or with reduced motion, the page scrolls normally.
const lenis = !still && window.Lenis ? new Lenis({ lerp: .09 }) : null;
if (lenis) requestAnimationFrame(function raf(time) { lenis.raf(time); requestAnimationFrame(raf); });
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
  const target = document.querySelector(a.getAttribute("href"));
  e.preventDefault();
  const top = a.getAttribute("href") === "#top" ? 0 : target.getBoundingClientRect().top + scrollY - (target.id === "start" ? 0 : 112);
  if (lenis) lenis.scrollTo(top); else scrollTo(0, top);
}));
// The two faces start large in the hero, then shrink into the top bar as you scroll.
const flyer = document.querySelector(".flyer");
const spot = document.querySelector(".spot");
const dock = document.querySelector(".mini");
let from, to;
function measure() {
  const s = spot.getBoundingClientRect(), d = dock.getBoundingClientRect();
  from = { x: s.left + s.width / 2, y: s.top + scrollY + s.height / 2, w: s.width, h: s.height };
  to = { x: d.left + d.width / 2, y: d.top + d.height / 2, w: d.width };
  fly();
}
function fly() {
  const distance = from.y - to.y;
  const p = Math.min(1, Math.max(0, scrollY / distance));
  const ease = p * p * (3 - 2 * p);
  const scale = 1 + (to.w / from.w - 1) * ease;
  const x = from.x + (to.x - from.x) * ease;
  const y = from.y - Math.min(scrollY, distance);
  flyer.style.transform = `translate(${x - from.w / 2}px, ${y - from.h / 2}px) scale(${scale})`;
}
addEventListener("scroll", fly, { passive: true });
new ResizeObserver(measure).observe(document.body);
addEventListener("resize", measure);
measure();

// "Lately": the strip of pictures and the story viewer
const strip = document.getElementById("strip");
strip.innerHTML = stories.map((s, i) => `<li><button type="button" data-cursor="View story" data-index="${i}"><img src="assets/${s.img}" alt="${s.caption}" draggable="false"></button></li>`).join("");

const viewer = document.querySelector(".story");
const viewerImage = viewer.querySelector("img");
const viewerBars = viewer.querySelector(".story-bars");
viewerBars.innerHTML = stories.map(() => "<i></i>").join("");
let current = 0;
function showStory(i) {
  if (i < 0) i = 0;
  if (i >= stories.length) return viewer.close();
  current = i;
  viewerImage.src = "assets/" + stories[i].img;
  viewerImage.alt = stories[i].caption;
  viewer.querySelector("p").textContent = stories[i].caption;
  [...viewerBars.children].forEach((bar, n) => bar.className = n < i ? "done" : "");
  if (!viewer.open) { viewer.showModal(); lenis?.stop(); }
  void viewer.offsetWidth; // restarts the timer bar
  viewerBars.children[i].className = "on";
}
viewer.addEventListener("close", () => lenis?.start());
viewer.addEventListener("animationend", () => showStory(current + 1));
viewer.addEventListener("click", e => {
  if (e.target.closest(".close")) return viewer.close();
  showStory(current + (e.clientX < innerWidth / 3 ? -1 : 1));
});
viewer.addEventListener("keydown", e => {
  if (e.key === "ArrowRight") showStory(current + 1);
  if (e.key === "ArrowLeft") showStory(current - 1);
});

// The writing row
const posts = document.getElementById("posts");
posts.innerHTML = writing.map(w => `<li><a href="${w.url}" ${external} draggable="false" data-cursor="Read" data-cursor-icon="notebook"><span class="shot"><img src="assets/work/${w.img}" alt="" loading="lazy" draggable="false"></span><span class="title">${w.title}</span></a></li>`).join("");

// Drag either row sideways with the mouse. A drag doesn't count as a click.
let grab = null, dragged = false;
[strip, posts].forEach(row => {
  row.addEventListener("pointerdown", e => {
    dragged = false;
    if (e.pointerType === "mouse" && e.button === 0) grab = { row, x: e.clientX, left: row.scrollLeft };
  });
  row.addEventListener("click", e => { if (dragged) e.preventDefault(); });
});
addEventListener("pointermove", e => {
  if (!grab) return;
  if (Math.abs(e.clientX - grab.x) > 5) dragged = true;
  grab.row.scrollLeft = grab.left - (e.clientX - grab.x);
});
addEventListener("pointerup", () => grab = null);
strip.addEventListener("click", e => {
  const button = e.target.closest("button");
  if (button && !dragged) showStory(Number(button.dataset.index));
});

// A frosted label follows the mouse over anything marked with data-cursor
const cursor = document.querySelector(".cursor");
let pointer = null;
function label() {
  const target = pointer && document.elementFromPoint(pointer.x, pointer.y)?.closest("[data-cursor]");
  if (target) {
    const icon = target.dataset.cursorIcon;
    cursor.classList.toggle("has-icon", Boolean(icon));
    cursor.innerHTML = icon ? `<i class="icon" style="--icon:url(assets/icons/${icon}.svg)"></i>` : target.dataset.cursor;
  }
  if (pointer) cursor.style.translate = `${pointer.x}px ${pointer.y}px`;
  cursor.classList.toggle("show", Boolean(target));
}
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  addEventListener("pointermove", e => { pointer = { x: e.clientX, y: e.clientY }; label(); });
  addEventListener("scroll", label, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { pointer = null; label(); });
}

// "Start a project": a sentence with blanks instead of a form
const brief = document.getElementById("brief");
const blanks = [...brief.querySelectorAll(".sentence input")];
const ruler = document.body.appendChild(document.createElement("span"));
ruler.className = "ruler";
function fit(field) {
  ruler.style.font = getComputedStyle(field).font;
  ruler.style.letterSpacing = getComputedStyle(field).letterSpacing;
  ruler.textContent = field.value || field.placeholder;
  field.style.width = Math.ceil(ruler.offsetWidth) + 4 + "px";
}
const fitAll = () => blanks.forEach(fit);
blanks.forEach(field => field.addEventListener("input", () => fit(field)));
addEventListener("resize", fitAll);
document.fonts.ready.then(fitAll);
fitAll();

// Our own dropdown. The real <select> stays hidden underneath and still holds the value.
const make = (tag, props) => Object.assign(document.createElement(tag), props);
brief.querySelectorAll("select").forEach(select => {
  const box = make("span", { className: "pick" });
  const word = make("button", { type: "button", className: "pick-word" });
  const menu = make("span", { className: "pick-menu", id: `pick-${select.name}`, hidden: true });
  const options = [...select.options].map((o, i) => make("span", { id: `${menu.id}-${i}`, textContent: o.text }));
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", select.getAttribute("aria-label"));
  options.forEach(o => o.setAttribute("role", "option"));
  menu.append(...options);
  Object.entries({ role: "combobox", "aria-haspopup": "listbox", "aria-controls": menu.id, "aria-expanded": "false", "aria-label": select.getAttribute("aria-label") })
    .forEach(([k, v]) => word.setAttribute(k, v));
  select.hidden = true;
  select.after(box);
  box.append(word, menu);

  let at = select.selectedIndex;
  const mark = i => {
    at = (i + options.length) % options.length;
    options.forEach((o, n) => o.classList.toggle("at", n === at));
    word.setAttribute("aria-activedescendant", options[at].id);
  };
  const sync = () => {
    word.textContent = select.options[select.selectedIndex].text;
    options.forEach((o, n) => o.setAttribute("aria-selected", n === select.selectedIndex));
  };
  function open() {
    menu.hidden = false;
    word.setAttribute("aria-expanded", "true");
    mark(select.selectedIndex);
    // keep the whole menu on screen
    menu.style.translate = "0 0";
    menu.classList.remove("up");
    const r = menu.getBoundingClientRect();
    menu.style.translate = `${Math.min(0, document.documentElement.clientWidth - 16 - r.right)}px 0`;
    menu.classList.toggle("up", r.bottom > innerHeight - 16);
  }
  function close() {
    menu.hidden = true;
    word.setAttribute("aria-expanded", "false");
    word.removeAttribute("aria-activedescendant");
  }
  const choose = i => { select.selectedIndex = i; sync(); close(); };

  word.addEventListener("click", () => menu.hidden ? open() : close());
  word.addEventListener("keydown", e => {
    const steps = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 };
    if (e.key in steps) { e.preventDefault(); if (menu.hidden) open(); else mark(steps[e.key]); }
    else if ((e.key === "Enter" || e.key === " ") && !menu.hidden) { e.preventDefault(); choose(at); }
    else if (e.key === "Escape") close();
    else if (e.key === "Tab" && !menu.hidden) choose(at);
  });
  options.forEach((o, i) => {
    o.addEventListener("pointermove", () => mark(i));
    o.addEventListener("click", () => { choose(i); word.focus(); });
  });
  menu.addEventListener("pointerdown", e => e.preventDefault()); // focus stays on the word
  word.addEventListener("blur", close);
  addEventListener("pointerdown", e => { if (!box.contains(e.target)) close(); });
  sync();
});

const direct = document.getElementById("direct");
direct.innerHTML = contactEmail
  ? `Or write to us directly<br><a href="mailto:${contactEmail}">${contactEmail}</a>`
  : `Or find us here<br><a href="${bookingUrl}" ${external}>Founder’s portfolio</a>`;

// Our own messages in place of the browser's pop-up bubbles
const status = brief.querySelector(".status");
brief.noValidate = true;
function problem() {
  const { name, email, phone, consent } = brief.elements;
  if (!name.value.trim()) return [name, "Add your name"];
  if (email.validity.typeMismatch) return [email, "That email address doesn’t look complete"];
  if (!email.value && !phone.value.trim()) return [email, "Add an email address or a phone number"];
  if (!consent.checked) return [consent, "Tick the box so we can contact you"];
}
brief.addEventListener("input", () => {
  status.textContent = "";
  brief.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
});
brief.addEventListener("submit", async e => {
  e.preventDefault();
  const wrong = problem();
  if (wrong) {
    const [field, message] = wrong;
    status.textContent = message;
    field.setAttribute("aria-invalid", "true");
    field.focus();
    return;
  }
  const f = Object.fromEntries(new FormData(brief));
  const reach = [f.email, f.phone].filter(Boolean).join(" or ");
  const message = `My name is ${f.name} and I’d like to talk about ${f.what} that is ${f.stage}. Reach me at ${reach}.`;
  if (contactEmail) {
    location.href = `mailto:${contactEmail}?subject=${encodeURIComponent("New project from " + f.name)}&body=${encodeURIComponent(message)}`;
    status.textContent = "Your email app should open with the message ready to send";
    return;
  }
  try {
    await navigator.clipboard.writeText(message);
    status.textContent = "Not sent yet. Your message is copied, so paste it to us using the link on this page";
  } catch {
    status.textContent = "Not sent yet. Copy this and send it to us: " + message;
  }
});

// What we do: three cards drive the picture beside them
const shots = [["icons.jpg", "clearbreath-app.jpg", "research.jpg"], ["airpaste-canvas.jpg", "carerelay.jpg", "waave.webp"], ["cozyrally.jpg", "benchroom-brand.jpg", "opendatabay.jpg"]];
const services = document.querySelector(".services");
const buttons = [...services.querySelectorAll("button")];
const image = services.querySelector(".stage img");
const bars = [...services.querySelectorAll(".bars i")];
let group = 0, slide = 0;
function show(g, s) {
  group = g; slide = s;
  buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === g));
  image.src = "assets/work/" + shots[g][s];
  bars.forEach(b => b.classList.remove("on"));
  void services.offsetWidth; // restarts the bar animation
  bars[s].classList.add("on");
}
buttons.forEach((b, i) => {
  b.addEventListener("click", () => show(i, 0));
  b.addEventListener("pointerenter", () => { if (group !== i) show(i, 0); });
});
services.addEventListener("animationend", () => show(group, (slide + 1) % 3));
new IntersectionObserver(([e]) => services.classList.toggle("paused", !e.isIntersecting)).observe(services);
show(0, 0);

// A thin scrollbar of our own, for mouse users. Touch screens keep their own, which already stays out of the way.
if (matchMedia("(pointer: fine)").matches) {
  const root = document.documentElement;
  root.classList.add("own-scroll");
  const bar = document.body.appendChild(make("div", { className: "scrollbar" }));
  bar.setAttribute("aria-hidden", "true");
  const thumb = bar.appendChild(make("i", {}));
  let rest, held = null;
  const size = () => {
    const track = innerHeight - 8, page = root.scrollHeight;
    const height = Math.max(40, track * innerHeight / page);
    return { height, room: track - height, scroll: page - innerHeight };
  };
  const go = top => lenis ? lenis.scrollTo(top, { immediate: true }) : scrollTo(0, top);
  function place() {
    const { height, room, scroll } = size();
    bar.hidden = scroll <= 0;
    thumb.style.height = height + "px";
    thumb.style.translate = `0 ${scroll > 0 ? room * scrollY / scroll : 0}px`;
  }
  addEventListener("scroll", () => {
    place();
    bar.classList.add("on");
    clearTimeout(rest);
    rest = setTimeout(() => bar.classList.remove("on"), 900);
  }, { passive: true });
  bar.addEventListener("pointerdown", e => {
    e.preventDefault();
    const { height, room, scroll } = size();
    if (e.target !== thumb) go((e.clientY - 4 - height / 2) * scroll / room);
    held = { y: e.clientY, top: e.target === thumb ? scrollY : (e.clientY - 4 - height / 2) * scroll / room };
    bar.setPointerCapture(e.pointerId);
    bar.classList.add("held");
  });
  bar.addEventListener("pointermove", e => {
    if (!held) return;
    const { room, scroll } = size();
    go(held.top + (e.clientY - held.y) * scroll / room);
  });
  bar.addEventListener("lostpointercapture", () => { held = null; bar.classList.remove("held"); });
  new ResizeObserver(place).observe(document.body);
  addEventListener("resize", place);
  place();
}
