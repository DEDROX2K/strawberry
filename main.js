// ---- Edit these ------------------------------------------------------------
// The two faces. Drop the blinking clips into assets/team/ and write the file
// names in "video". If both people are in one clip, use the same file twice and
// set "crop" to "25% 50%" for the left person and "75% 50%" for the right one.
const team = [
  { name: "Raghav", video: "", crop: "50% 50%" },
  { name: "", video: "", crop: "50% 50%" },
];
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
  : `<span class="face empty">${label}</span>`;
document.querySelectorAll(".faces").forEach(el => el.innerHTML = team.map(p => face(p, "")).join(""));
document.querySelector(".pair").innerHTML = team.map(p => face(p, p.name ? `<span>${p.name}</span>` : "")).join("");

document.querySelectorAll("[data-book]").forEach(a => Object.assign(a, { href: bookingUrl, target: "_blank", rel: "noopener" }));
document.getElementById("contact").innerHTML = contact.map(([t, u]) => `<li><a href="${u}" ${external}>${t}</a></li>`).join("");

// Main projects and design grid
const card = p => `<li><a class="card" href="${p.url}" ${external}><div class="shot"><img src="assets/work/${p.img}" alt="${p.name}" loading="lazy"></div><p><b>${p.name}.</b> ${p.note}</p></a></li>`;
document.getElementById("grid-main").innerHTML = main.map(card).join("");
document.getElementById("grid-design").innerHTML = designs.map(card).join("");

// Smooth scrolling. Without the library, or with reduced motion, the page scrolls normally.
const lenis = !still && window.Lenis ? new Lenis({ lerp: .09 }) : null;
if (lenis) requestAnimationFrame(function raf(time) { lenis.raf(time); requestAnimationFrame(raf); });
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
  const target = document.querySelector(a.getAttribute("href"));
  e.preventDefault();
  const top = a.getAttribute("href") === "#top" ? 0 : target.getBoundingClientRect().top + scrollY - 112;
  if (lenis) lenis.scrollTo(top); else scrollTo(0, top);
}));
// Small faces appear in the header once the big ones have scrolled away
new IntersectionObserver(([e]) => document.body.classList.toggle("scrolled", !e.isIntersecting))
  .observe(document.querySelector(".big"));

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
