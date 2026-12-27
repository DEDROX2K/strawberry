// Arrivals, borrowed from Benchroom and softened. The order is the same (the surface, then its words,
// then the answers one by one) but eased instead of stepped. Nothing shifts, and everything can be
// clicked while it is still arriving. With reduced motion, it is all simply there.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

  const ease = "cubic-bezier(.22, 1, .36, 1)";
  const moves = {
    // Benchroom's dot, line, whole surface, as one smooth opening
    open: [{ opacity: 0, clipPath: "inset(44% 36% round 48px)" }, { opacity: 1, clipPath: "inset(36% 0% round 32px)", offset: .35 }, { opacity: 1, clipPath: "inset(0% 0% round 10px)" }],
    grow: [{ opacity: 0, scale: .7 }, { opacity: 1, scale: 1 }],
    word: [{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }],
  };
  const length = { open: 700, grow: 450, word: 420 };

  const play = (el, kind, delay) => {
    el.classList.remove("pending");
    el.animate(moves[kind], { duration: length[kind], delay, easing: ease, fill: "backwards" });
  };

  // Wrap each word in a span so a line of text can form word by word
  function words(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    const spans = [];
    texts.forEach(text => {
      const parts = text.textContent.split(/(\s+)/).map(part => {
        if (!part.trim()) return part;
        const span = Object.assign(document.createElement("span"), { className: "w pending", textContent: part });
        spans.push(span);
        return span;
      });
      text.replaceWith(...parts);
    });
    return spans;
  }

  // What arrives when something scrolls into view
  const jobs = new Map();
  const add = (selector, kind) => document.querySelectorAll(selector).forEach(el => {
    el.classList.add("pending");
    jobs.set(el, delay => play(el, kind, delay));
  });
  const addWords = selector => document.querySelectorAll(selector).forEach(el => {
    const spans = words(el);
    jobs.set(el, delay => spans.forEach((s, i) => play(s, "word", delay + Math.min(i, 24) * 35)));
  });

  add(".shot, .strip button, .stage, .pair, .sentence", "open");
  add(".list button, .about .pill, .send, footer li, footer h2", "grow");
  addWords(".hero h1, .hero p, .card p, .posts .title, .lately h2, .about p, .start h2, .direct");

  const seen = new IntersectionObserver(entries => {
    let turn = 0;
    entries.filter(e => e.isIntersecting).forEach(e => {
      seen.unobserve(e.target);
      jobs.get(e.target)(Math.min(turn++, 8) * 70);
    });
  }, { rootMargin: "0px 0px -24px 0px" });
  jobs.forEach((_, el) => seen.observe(el));

  // On load: the two faces bloom, then the buttons arrive one by one
  document.querySelectorAll(".flyer .face").forEach((face, i) => play(face, "grow", 80 + i * 110));
  document.querySelectorAll(".top .pill").forEach((pill, i) => play(pill, "grow", 260 + i * 60));
})();
