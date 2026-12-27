// Globe maker: image in, printable globe strips or wall poster out. All lengths are in millimetres.
(() => {
  const $ = id => document.getElementById(id);
  const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const PAPER = { A5: [148, 210], A4: [210, 297], A3: [297, 420] };
  const MARGIN = 10, GAP = 4, CAP = 14 * Math.PI / 180;
  const PRINT_DPI = 200, MAX_POSTER_PAGES = 100;

  // A size box, held inside its limits even while it is being typed in
  const num = id => { const el = $(id); return Math.min(+el.max, Math.max(+el.min, (el.value === "" ? +el.defaultValue : +el.value))); };

  let img = null;     // the chosen picture, as a canvas
  let name = "";
  let source = null;  // 2:1 picture that wraps the globe: { canvas, data, frac… }
  let job = null;     // { pages: [draw(ctx)…], paper: [w, h], specs, … }
  let busy = false;   // true while the PDF is being made

  const canvasOf = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });

  /* ---------- loading ---------- */

  const load = (src, label) => {
    const el = new Image();
    el.onload = () => {
      // Cap very large pictures so browsers don't run out of memory; SVGs may report no size
      const w = el.naturalWidth || 2048, h = el.naturalHeight || 1024;
      const k = Math.min(1, 8192 / Math.max(w, h));
      img = canvasOf(w * k, h * k);
      const g = img.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, img.width, img.height);
      g.drawImage(el, 0, 0, img.width, img.height);
      name = label;
      source = null;
      $("colour").value = average(img);
      $("drop-title").textContent = label;
      $("drop-note").textContent = `${w} × ${h} px` + (is2to1() ? " · 2:1 panorama" : "");
      update();
    };
    el.onerror = () => {
      $("drop-title").textContent = "That file couldn’t be opened";
      $("drop-note").textContent = "Try a JPG, PNG or WebP (HEIC isn’t supported by most browsers)";
    };
    el.src = src;
  };
  const open = file => file && !busy && load(URL.createObjectURL(file), file.name);
  const is2to1 = () => Math.abs(img.width / img.height - 2) < .05;

  const average = c => {
    const t = canvasOf(1, 1).getContext("2d");
    t.drawImage(c, 0, 0, 1, 1);
    return "#" + [...t.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, "0")).join("");
  };

  const sample = () => {
    const c = canvasOf(4096, 2048), g = c.getContext("2d");
    g.fillStyle = "#3381ff";
    g.fillRect(0, 0, 4096, 2048);
    g.fillStyle = "#ffcf5c";
    [[700, 700, 420, 260], [1100, 1350, 230, 400], [2200, 650, 500, 300], [2350, 1200, 280, 380], [3200, 700, 620, 330], [3500, 1450, 300, 200], [2048, 2000, 2400, 130]]
      .forEach(([x, y, rx, ry]) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); });
    g.strokeStyle = "rgb(255 255 255 / .6)";
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 1; i < 12; i++) { g.moveTo(i * 4096 / 12, 0); g.lineTo(i * 4096 / 12, 2048); }
    for (let i = 1; i < 6; i++) { g.moveTo(0, i * 2048 / 6); g.lineTo(4096, i * 2048 / 6); }
    g.stroke();
    load(c.toDataURL(), "Sample map");
  };

  /* ---------- turning any picture into a 2:1 globe texture ---------- */

  const buildSource = () => {
    const fit = is2to1() ? "stretch" : picked("fit");
    const colour = $("colour").value;
    const key = fit + (fit === "patch" ? colour : "");
    if (source && source.key === key) return;

    const ar = img.width / img.height;
    // Share of the circumference and of pole-to-pole height that one copy of the picture covers
    let fracW = 1, fracH = 1, tiles = 1;
    if (fit === "patch") {
      fracW = Math.min(.5, .6 * ar / 2);
      fracH = fracW * 2 / ar;
    } else if (fit === "wrap") {
      tiles = Math.max(2, 2 * Math.round(1 / ar)); // even, so the mirrored edges meet
      fracW = 1 / tiles;
    }
    const W = Math.round(Math.min(8192, Math.max(2048, img.width / fracW)) / 2) * 2, H = W / 2;
    const c = canvasOf(W, H), g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    if (fit === "patch") {
      g.fillStyle = colour;
      g.fillRect(0, 0, W, H);
      g.drawImage(img, W * (1 - fracW) / 2, H * (1 - fracH) / 2, W * fracW, H * fracH);
    } else {
      const tw = W / tiles;
      for (let i = 0; i < tiles; i++) {
        g.save();
        g.translate((i + i % 2) * tw, 0);
        g.scale(i % 2 ? -1 : 1, 1);
        g.drawImage(img, 0, 0, tw, H);
        g.restore();
      }
    }
    source = { key, fit, canvas: c, data: g.getImageData(0, 0, W, H).data, fracW, fracH };
    paintBall();
  };

  // Colour of the globe at longitude/latitude (radians), blended from four pixels
  const sampleAt = (lon, lat, out, o) => {
    const { data, canvas: { width: W, height: H } } = source;
    let x = (lon / (2 * Math.PI) + .5) * W - .5;
    x = ((x % W) + W) % W;
    const y = Math.min(H - 1, Math.max(0, (.5 - lat / Math.PI) * H - .5));
    const x0 = x | 0, y0 = y | 0, x1 = (x0 + 1) % W, y1 = Math.min(H - 1, y0 + 1), fx = x - x0, fy = y - y0;
    const a = (y0 * W + x0) * 4, b = (y0 * W + x1) * 4, c = (y1 * W + x0) * 4, d = (y1 * W + x1) * 4;
    for (let k = 0; k < 3; k++)
      out[o + k] = (data[a + k] * (1 - fx) + data[b + k] * fx) * (1 - fy) + (data[c + k] * (1 - fx) + data[d + k] * fx) * fy;
    out[o + 3] = 255;
  };

  /* ---------- drawing helpers (context is already scaled to millimetres) ---------- */

  const text = (g, str, x, y, size = 3.2, align = "left") => {
    g.fillStyle = "#222";
    g.font = `${size}px "Open Runde", system-ui, sans-serif`;
    g.textAlign = align;
    g.fillText(str, x, y);
  };

  const paragraph = (g, str, x, y, width, size = 3.4) => {
    g.font = `${size}px "Open Runde", system-ui, sans-serif`;
    let line = "";
    for (const word of str.split(" ")) {
      if (line && g.measureText(line + " " + word).width > width) {
        text(g, line, x, y, size);
        y += size * 1.45;
        line = word;
      } else line = line ? line + " " + word : word;
    }
    text(g, line, x, y, size);
    return y + size * 2.2;
  };

  const line = (g, pts, dash = [], colour = "#222", width = .2) => {
    g.beginPath();
    pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.setLineDash(dash);
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.stroke();
    g.setLineDash([]);
  };

  const mark = (g, pts, dash = []) => {
    line(g, pts, [], "#fff", .7);
    line(g, pts, dash, "#000", .25);
  };

  const ruler = (g, x, y, mm, tall = 3.5) => {
    line(g, [[x, y], [x + mm, y]]);
    for (let k = 0; k <= mm / 10; k++) line(g, [[x + k * 10, y - (k % 5 ? tall * .6 : tall)], [x + k * 10, y]]);
  };

  // Every sheet says what it is and lets you check the print scale
  const footer = (g, [w, h], label) => {
    text(g, label, MARGIN + 4, h - 3.8, 2.4);
    ruler(g, w - MARGIN - 54, h - 3.8, 50, 1.8);
    text(g, "5 cm", w - MARGIN - 56, h - 3.8, 2.4, "right");
  };

  // Paint a w×h mm box pixel by pixel; at(u, v) returns [lon, lat] or null for blank paper
  const project = (g, x, y, w, h, at) => {
    const s = g.getTransform().a;
    const c = canvasOf(Math.ceil(w * s), Math.ceil(h * s)), cg = c.getContext("2d");
    const out = cg.createImageData(c.width, c.height);
    for (let j = 0; j < c.height; j++)
      for (let i = 0; i < c.width; i++) {
        const p = at((i + .5) / s, (j + .5) / s);
        if (p) sampleAt(p[0], p[1], out.data, (j * c.width + i) * 4);
      }
    cg.putImageData(out, 0, 0);
    g.drawImage(c, x, y, c.width / s, c.height / s);
  };

  /* ---------- globe pieces ---------- */

  // One strip between two latitudes. The right-hand side carries a glue tab.
  const gore = (i, n, R, top, bottom, label, extra, TAB) => {
    const a = Math.PI * R / n;                       // half width at the equator
    const h = R * (top - bottom) + extra;            // extra: tab below the equator on top halves
    const lonC = -Math.PI + (i + .5) * 2 * Math.PI / n;
    const half = v => a * Math.max(0, Math.cos(top - v / R));
    const tab = v => Math.min(TAB, half(v));
    return {
      w: 2 * a + TAB, h,
      draw(g, x, y) {
        project(g, x, y, this.w, h, (u, v) => {
          const lat = top - v / R, dx = u - a, hw = half(v);
          if (dx < -hw - .15 || dx > hw + tab(v) + .15) return null;
          return [lonC + dx / (R * Math.max(.02, Math.cos(lat))), lat];
        });
        const steps = 80, vs = Array.from({ length: steps + 1 }, (_, k) => h * k / steps);
        const left = vs.map(v => [x + a - half(v), y + v]);
        const edge = vs.map(v => [x + a + half(v), y + v]);
        const outer = vs.map(v => [x + a + half(v) + tab(v), y + v]);
        mark(g, [...left, ...outer.slice().reverse(), left[0]]);
        if (TAB) mark(g, edge, [1.5, 1]);
        if (extra) mark(g, [[x + a - half(h - extra), y + h - extra], [x + a + half(h - extra), y + h - extra]], [1.5, 1]);
        text(g, label, x + .5, top > 0 && bottom >= 0 ? y + 4 : y + h - 1, 3.5);
      }
    };
  };

  // Round patch that hides where the strip points meet
  const cap = (sign, R) => {
    const r = R * CAP;
    return {
      w: 2 * r, h: 2 * r,
      draw(g, x, y) {
        project(g, x, y, 2 * r, 2 * r, (u, v) => {
          const dx = u - r, dy = v - r, d = Math.hypot(dx, dy);
          return d > r ? null : [Math.atan2(dx, dy * sign), sign * (Math.PI / 2 - d / R)];
        });
        mark(g, Array.from({ length: 73 }, (_, k) => [x + r + r * Math.cos(k * Math.PI / 36), y + r + r * Math.sin(k * Math.PI / 36)]));
        const my = -sign; // mark at longitude 180, where strip 1 starts
        const tick = [[x + r, y + r + my * r * .65], [x + r, y + r + my * r]];
        line(g, tick, [], "#fff", 1.6); // white edge keeps it visible on dark pictures
        line(g, tick, [], "#000", .7);
        text(g, sign > 0 ? "N" : "S", x, y + 3.5, 3.5);
      }
    };
  };

  // Fill pages left to right, row by row
  const pack = (items, uw, uh) => {
    const pages = [[]];
    let x = 0, y = 0, row = 0;
    for (const it of items) {
      if (x + it.w > uw) { x = 0; y += row + GAP; row = 0; }
      if (y + it.h > uh) { x = 0; y = 0; row = 0; pages.push([]); }
      pages[pages.length - 1].push({ it, x: MARGIN + x, y: MARGIN + y });
      x += it.w + GAP;
      row = Math.max(row, it.h);
    }
    return pages;
  };

  // Instruction sheet: print settings, ruler, steps and a numbered map
  const coverPage = (title, size, specs, steps, plan) => g => {
    const [pw, ph] = size, w = pw - 30;
    let y = 20;
    text(g, title, 15, y, 8);
    y += 10;
    for (const [k, v] of specs) {
      text(g, k, 15, y, 3.2);
      g.font = '3.2px "Open Runde", system-ui, sans-serif';
      y = paragraph(g, v, 50, y, w - 35, 3.2) - 2.4;
    }
    y += 6;
    text(g, "Check the print size: this line must measure exactly 10 cm", 15, y, 3.2);
    y += 7;
    ruler(g, 15, y, 100);
    y += 9;
    steps.forEach((s, i) => y = paragraph(g, `${i + 1}. ${s}`, 15, y, w, 3.2) - 2);
    const room = ph - y - 16;
    if (room > 25) {
      const [iw, ih] = plan.mapSize(), k = Math.min(w / iw, room / ih);
      const c = canvasOf(1400, 1400 * ih / iw);
      drawMap(c.getContext("2d"), c.width, c.height, plan, { cuts: true, overlap: true, numbers: true });
      g.drawImage(c, 15, y + 2, iw * k, ih * k);
    }
  };

  const planGlobe = () => {
    const paper = picked("paper"), D = num("diameter") * 10, n = +picked("gores"), tab = num("tab");
    const [pw, ph] = PAPER[paper], R = D / 2, quarter = Math.PI * R / 2;
    const wide = 2 * Math.PI * R / n + tab;
    const fits = h => [[pw, ph], [ph, pw]].filter(([w, hh]) => wide <= w - 2 * MARGIN && h <= hh - 2 * MARGIN);

    let split = false, options = fits(2 * quarter);
    if (!options.length) { split = true; options = fits(quarter + tab); }
    if (!options.length) {
      const max = Math.floor((ph - 2 * MARGIN - tab) * 4 / Math.PI / 10);
      return { error: `Too big for ${paper}. The largest globe on ${paper} is about ${max} cm. Choose a smaller size or bigger paper` };
    }

    const items = [];
    for (let i = 0; i < n; i++) {
      if (split) items.push(gore(i, n, R, Math.PI / 2, 0, `${i + 1}N`, tab, tab));
      else items.push(gore(i, n, R, Math.PI / 2, -Math.PI / 2, `${i + 1}`, 0, tab));
    }
    if (split) for (let i = 0; i < n; i++) items.push(gore(i, n, R, 0, -Math.PI / 2, `${i + 1}S`, 0, tab));
    items.push(cap(1, R), cap(-1, R));

    const best = options.map(size => ({ size, sheets: pack(items, size[0] - 2 * MARGIN, size[1] - 2 * MARGIN) }))
      .sort((a, b) => a.sheets.length - b.sheets.length)[0];
    // Centre what's on each sheet so the blank paper is shared evenly
    for (const sheet of best.sheets) {
      const dx = (best.size[0] - MARGIN - Math.max(...sheet.map(p => p.x + p.it.w))) / 2;
      const dy = (best.size[1] - MARGIN - Math.max(...sheet.map(p => p.y + p.it.h))) / 2;
      sheet.forEach(p => { p.x += dx; p.y += dy; });
    }

    const total = best.sheets.length + 1;
    const around = (Math.PI * D / 10).toFixed(1);
    const way = size => size[0] < size[1] ? "portrait" : "landscape";
    const specs = [
      ["Paper", `${total} × ${paper}, ${way(best.size)}${way(best.size) === "landscape" ? " (instructions portrait)" : ""}`],
      ["Scale", "100% or “Actual size”, never “Fit to page”"],
      ["Sides", "One side, in colour"],
      ["Paper type", "Matte, about 90 to 120 gsm, bends round a ball best"],
      ["Pieces", `${split ? n * 2 + " half strips" : n + " strips"} and 2 pole caps`],
      ["Each strip", `${(2 * Math.PI * R / n / 10).toFixed(1)} cm wide, ${((split ? quarter : 2 * quarter) / 10).toFixed(1)} cm long`],
      ["Overlap", tab ? `${tab} mm glue edge on the right of each strip` : "None, strips meet edge to edge"],
      ["Ball", `${D / 10} cm across, ${around} cm around`]
    ];
    const plan = { kind: "globe", paper: best.size, coverPaper: PAPER[paper], D, n, tab, split, specs, mapSize: () => [2, 1] };
    const steps = [
      `Find a ball ${around} cm around. Draw its equator and mark ${n} equal points on it`,
      tab ? "Cut along the outer lines. The dashed line is where the next strip’s edge sits" : "Cut along the outlines",
      split ? "Glue the top halves (1N, 2N…) in order, moving east, then each S half under its N half"
        : `Glue strip 1 with its middle on the equator, then strip 2${tab ? " over its glue edge" : " against it"}, and carry on in order`,
      "Add the two round caps, each short mark pointing at the left edge of strip 1"
    ];
    plan.pages = [coverPage("Your paper globe", PAPER[paper], specs, steps, plan),
      ...best.sheets.map((sheet, i) => g => {
        sheet.forEach(p => p.it.draw(g, p.x, p.y));
        footer(g, best.size, `Page ${i + 2} of ${total} · ${paper} · Print at 100%`);
      })];
    plan.summary = `${total} ${paper} pages`;
    return plan;
  };

  /* ---------- poster ---------- */

  const columnName = c => (c >= 26 ? columnName(Math.floor(c / 26) - 1) : "") + String.fromCharCode(65 + c % 26);

  const planPoster = () => {
    const paper = picked("paper"), width = num("width") * 10, ov = num("overlap"), fill = picked("size") === "fill";
    const height = width * img.height / img.width;
    const grid = ([pw, ph]) => {
      const uw = pw - 2 * MARGIN, uh = ph - 2 * MARGIN;
      const count = (len, page) => len <= page + .01 ? 1 : Math.ceil((len - ov) / (page - ov) - .001);
      return { size: [pw, ph], uw, uh, cols: count(width, uw), rows: count(height, uh) };
    };
    const [pw, ph] = PAPER[paper];
    const t = [grid([pw, ph]), grid([ph, pw])].sort((a, b) => a.cols * a.rows - b.cols * b.rows)[0];
    const count = t.cols * t.rows;
    if (count > MAX_POSTER_PAGES) return { error: `That needs ${count} pages. Keep it under ${MAX_POSTER_PAGES}: use a smaller width or bigger paper` };

    // Finished size, and which part of the picture it shows (mm per picture pixel = k)
    const W = fill ? t.cols * t.uw - (t.cols - 1) * ov : width;
    const H = fill ? t.rows * t.uh - (t.rows - 1) * ov : height;
    const k = Math.max(W / img.width, H / img.height);
    const sx = (img.width - W / k) / 2, sy = (img.height - H / k) / 2;

    const total = count + 1, cm = v => (v / 10).toFixed(1).replace(/\.0$/, "");
    const trimmed = Math.round((1 - W * H / (img.width * img.height * k * k)) * 100);
    const specs = [
      ["Paper", `${total} × ${paper}, ${t.size[0] < t.size[1] ? "portrait" : "landscape (instructions portrait)"}`],
      ["Scale", "100% or “Actual size”, never “Fit to page”"],
      ["Sides", "One side, in colour"],
      ["Finished size", `${cm(W)} × ${cm(H)} cm${trimmed ? `, ${trimmed}% of the picture trimmed` : ""}`],
      ["Layout", `${t.cols} across × ${t.rows} down`],
      ["Overlap", ov ? `${ov} mm between neighbouring pages` : "None, pages meet edge to edge"]
    ];
    const plan = { kind: "poster", paper: t.size, coverPaper: PAPER[paper], W, H, k, sx, sy, ov, grid: t, specs, mapSize: () => [W, H] };
    const steps = [
      "Start at A1, top left. Letters run across, numbers run down",
      ov ? "Except in column A, cut off the white left edge. Except in row 1, cut off the white top edge"
        : "Cut off the white edges on every side that meets another page",
      ov ? "Lay each cut edge on the small dashed marks of the page before it, and tape on the back"
        : "Butt the pages edge to edge and tape on the back"
    ];
    plan.pages = [coverPage("Your wall poster", PAPER[paper], specs, steps, plan)];
    for (let r = 0; r < t.rows; r++)
      for (let c = 0; c < t.cols; c++)
        plan.pages.push(g => {
          const x0 = c * (t.uw - ov), y0 = r * (t.uh - ov);
          const w = Math.min(t.uw, W - x0), h = Math.min(t.uh, H - y0);
          g.drawImage(img, sx + x0 / k, sy + y0 / k, w / k, h / k, MARGIN, MARGIN, w, h);
          const L = MARGIN, T = MARGIN, Rt = MARGIN + w, B = MARGIN + h;
          [[L, T, -1, -1], [Rt, T, 1, -1], [L, B, -1, 1], [Rt, B, 1, 1]].forEach(([x, y, dx, dy]) => {
            line(g, [[x + dx, y], [x + dx * 3.5, y]]);
            line(g, [[x, y + dy], [x, y + dy * 3.5]]);
          });
          if (ov && c < t.cols - 1) {
            const x = MARGIN + t.uw - ov;
            line(g, [[x, 4], [x, T - .5]], [1, .5]);
            line(g, [[x, B + .5], [x, B + 3.5]], [1, .5]);
          }
          if (ov && r < t.rows - 1) {
            const y = MARGIN + t.uh - ov;
            line(g, [[4, y], [L - .5, y]], [1, .5]);
            line(g, [[Rt + .5, y], [Rt + 6, y]], [1, .5]);
          }
          footer(g, t.size, `${columnName(c)}${r + 1} · Page ${r * t.cols + c + 2} of ${total} · Print at 100%`);
        });
    plan.summary = `${total} ${paper} pages`;
    return plan;
  };

  /* ---------- flat map: where to cut and where pieces overlap ---------- */

  const drawMap = (g, cw, ch, plan, show) => {
    const u = cw / 900; // line and text size
    const stroke = (pts, dash = []) => {
      const path = () => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
      path(); g.setLineDash([]); g.strokeStyle = "#fff"; g.lineWidth = 4 * u; g.stroke();
      path(); g.setLineDash(dash.map(v => v * u)); g.strokeStyle = "#000"; g.lineWidth = 1.5 * u; g.stroke();
      g.setLineDash([]);
    };
    const band = pts => {
      g.beginPath();
      pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.fillStyle = "rgb(230 0 126 / .6)";
      g.fill();
      g.strokeStyle = "#fff"; g.lineWidth = u; g.stroke();
    };
    const tag = (str, x, y, size = 15) => {
      g.font = `500 ${size * u}px "Open Runde", system-ui, sans-serif`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.strokeStyle = "#fff"; g.lineWidth = 4 * u; g.lineJoin = "round"; g.strokeText(str, x, y);
      g.fillStyle = "#000"; g.fillText(str, x, y);
    };

    if (plan.kind === "globe") {
      g.drawImage(source.canvas, 0, 0, cw, ch);
      const { n, tab, split, D } = plan, R = D / 2, a = Math.PI * R / n;
      const capY = CAP / Math.PI * ch;
      if (show.overlap && tab)
        for (let i = 0; i < n; i++) {
          const x = i * cw / n;
          const side = Array.from({ length: 61 }, (_, j) => {
            const y = capY + j / 60 * (ch - 2 * capY), c2 = Math.cos((.5 - y / ch) * Math.PI);
            return [x + Math.min(tab, a * c2) / (R * c2) / (2 * Math.PI) * cw, y];
          });
          band([[x, capY], ...side, [x, ch - capY]]);
        }
      if (show.overlap && tab && split) band([[0, ch / 2], [cw, ch / 2], [cw, ch / 2 + tab / (Math.PI * R) * ch], [0, ch / 2 + tab / (Math.PI * R) * ch]]);
      if (show.cuts) {
        for (let i = 0; i <= n; i++) stroke([[i * cw / n, 0], [i * cw / n, ch]]);
        if (split) stroke([[0, ch / 2], [cw, ch / 2]]);
        [capY, ch - capY].forEach(y => stroke([[0, y], [cw, y]], [8, 6]));
      }
      if (show.numbers) {
        for (let i = 0; i < n; i++) {
          const x = (i + .5) * cw / n, size = n > 18 ? 12 : 15;
          if (split) { tag(`${i + 1}N`, x, ch * .36, size); tag(`${i + 1}S`, x, ch * .64, size); }
          else tag(`${i + 1}`, x, ch / 2, size);
        }
        tag("North cap", cw / 2, capY / 2, 13);
        tag("South cap", cw / 2, ch - capY / 2, 13);
      }
    } else {
      const { W, H, k, sx, sy, ov, grid: t } = plan, p = cw / W;
      g.drawImage(img, sx, sy, W / k, H / k, 0, 0, cw, ch);
      const xs = Array.from({ length: t.cols }, (_, c) => c * (t.uw - ov) * p);
      const ys = Array.from({ length: t.rows }, (_, r) => r * (t.uh - ov) * p);
      if (show.overlap && ov) {
        xs.slice(1).forEach(x => band([[x, 0], [x + ov * p, 0], [x + ov * p, ch], [x, ch]]));
        ys.slice(1).forEach(y => band([[0, y], [cw, y], [cw, y + ov * p], [0, y + ov * p]]));
      }
      if (show.cuts) {
        xs.slice(1).forEach(x => stroke([[x, 0], [x, ch]]));
        ys.slice(1).forEach(y => stroke([[0, y], [cw, y]]));
        stroke([[0, 0], [cw, 0], [cw, ch], [0, ch], [0, 0]]);
      }
      if (show.numbers)
        ys.forEach((y, r) => xs.forEach((x, c) => tag(`${columnName(c)}${r + 1}`,
          (x + Math.min(cw, x + t.uw * p)) / 2, (y + Math.min(ch, y + t.uh * p)) / 2, 18)));
    }
  };

  /* ---------- sharpness ---------- */

  const sharpness = (mode, plan) => {
    let dpi;
    if (mode === "poster") dpi = 25.4 / plan.k;
    else {
      const around = Math.PI * plan.D / 25.4;
      dpi = Math.min(img.width / (around * source.fracW), img.height / (around / 2 * source.fracH));
    }
    const word = dpi >= 200 ? "Sharp" : dpi >= 150 ? "OK" : dpi >= 100 ? "A little soft" : "Will look blurry";
    return { dpi: Math.round(dpi), word };
  };

  /* ---------- screen ---------- */

  const sizeOf = (j, i) => i ? j.paper : j.coverPaper;

  const renderPage = (plan, i, dpi) => {
    const [w, h] = sizeOf(plan, i), s = dpi / 25.4;
    const c = canvasOf(w * s, h * s), g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.scale(s, s);
    plan.pages[i](g);
    return c;
  };

  const layers = () => ({ cuts: $("show-cuts").checked, overlap: $("show-overlap").checked, numbers: $("show-numbers").checked });

  const LEGEND = {
    globe: {
      ball: "Drag to turn. Solid lines are where strips meet, pink is where one strip is glued over the next",
      map: "Your picture laid flat. Solid lines: cut and join. Dashed lines: edge of the pole caps. Pink: glued underneath the next strip",
      pages: "Exactly what prints. Cut on the solid outlines, stick the next strip’s edge on the dashed line. Click a page to enlarge"
    },
    poster: {
      map: "Your poster. Solid lines: where each page’s cut edge lands. Pink: covered by the next page",
      pages: "Exactly what prints. Corner marks show the picture edge. Click a page to enlarge"
    }
  };

  // Show the chosen view; drawn again whenever a layer is switched
  const show = () => {
    const mode = picked("mode");
    let view = picked("view");
    if (mode === "poster" && view === "ball") {
      view = "map";
      document.querySelector('input[name="view"][value="map"]').checked = true;
    }
    $("ball").hidden = view !== "ball" || !gl;
    $("map").hidden = view !== "map";
    $("sheets").hidden = view !== "pages";
    $("layers").hidden = view === "pages";
    $("show-numbers").parentElement.hidden = view === "ball";
    $("legend").textContent = LEGEND[mode][view];
    if (!job) return;
    if (view === "ball") spin();
    if (view === "map") {
      const c = $("map"), [w, h] = job.mapSize(), k = 1400 / Math.max(w, h);
      c.width = w * k;
      c.height = h * k;
      // Text and lines are sized for a 900px wide picture, so tall ones stay readable
      drawMap(c.getContext("2d"), c.width, c.height, job, layers());
    }
    if (view === "pages" && !$("sheets").childElementCount) thumbnails();
  };

  let timer, turn = 0, made = 0;
  const thumbnails = async () => {
    const mine = turn, plan = job;
    if (made === mine) return;
    made = mine;
    for (let i = 0; i < plan.pages.length; i++) {
      await new Promise(requestAnimationFrame);
      if (mine !== turn) return;
      const b = Object.assign(document.createElement("button"), { type: "button", title: `Enlarge page ${i + 1}` });
      b.append(renderPage(plan, i, 45), `Page ${i + 1}`);
      b.addEventListener("click", () => zoom(i));
      $("sheets").append(b);
    }
  };

  let zoomed = 0;
  const zoom = i => {
    zoomed = Math.max(0, Math.min(job.pages.length - 1, i));
    $("zoom-page").replaceChildren(renderPage(job, zoomed, 120));
    $("zoom-label").textContent = `Page ${zoomed + 1} of ${job.pages.length}`;
    $("prev").disabled = zoomed === 0;
    $("next").disabled = zoomed === job.pages.length - 1;
    if (!$("zoom").open) $("zoom").showModal();
  };

  const update = () => {
    clearTimeout(timer);
    $("download").disabled = true;
    const mode = picked("mode");
    const odd = img && !is2to1();
    document.querySelectorAll("[data-mode]").forEach(el => el.hidden = el.dataset.mode !== mode);
    $("fit-set").hidden = mode !== "globe" || !odd;
    $("colour-row").hidden = picked("fit") !== "patch";
    $("fit-note").textContent = { patch: "The picture sits on the front, with plain colour around it", wrap: "The picture is mirrored and repeated around the globe", stretch: "The picture fills the whole globe and will look distorted" }[picked("fit")];
    $("empty").hidden = !!img;
    $("preview").hidden = !img;
    if (!img) return;

    const mine = ++turn;
    job = null;
    timer = setTimeout(() => {
      if (mine !== turn) return;
      if (mode === "globe") buildSource();
      const plan = mode === "globe" ? planGlobe() : planPoster();
      job = plan.error ? null : plan;
      $("summary").textContent = plan.error || "";
      $("verdict").textContent = "";
      $("print").hidden = !job;
      $("preview").hidden = !job;
      $("sheets").replaceChildren();
      if (!job) return;

      $("specs").replaceChildren(...job.specs.flatMap(([k, v]) => [
        Object.assign(document.createElement("dt"), { textContent: k }),
        Object.assign(document.createElement("dd"), { textContent: v })]));
      const q = sharpness(mode, job);
      $("verdict").textContent = `${q.word}: about ${q.dpi} dpi at this size`;
      $("verdict").classList.toggle("warn", q.dpi < 150);
      $("download").textContent = `Download PDF, ${job.summary}`;
      $("download").disabled = false;
      show();
    }, 200);
  };

  /* ---------- PDF: one full-page JPEG per sheet ---------- */

  const makePdf = async progress => {
    const current = job;
    const enc = new TextEncoder(), parts = [], offsets = [];
    let size = 0;
    const put = x => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); size += b.length ?? b.size; };
    const obj = (id, body, stream) => {
      offsets[id] = size;
      put(`${id} 0 obj\n${body}\n`);
      if (stream) { put("stream\n"); put(stream); put("\nendstream\n"); }
      put("endobj\n");
    };

    const count = current.pages.length;
    put("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>");
    obj(2, `<< /Type /Pages /Count ${count} /Kids [${current.pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
    for (let i = 0; i < count; i++) {
      progress(i + 1, count);
      await new Promise(r => setTimeout(r, 20));
      const c = renderPage(current, i, PRINT_DPI);
      const jpg = await new Promise(r => c.toBlob(r, "image/jpeg", .92));
      const [w, h] = sizeOf(current, i).map(v => (v * 72 / 25.4).toFixed(2));
      const id = 3 + i * 3, draw = `q ${w} 0 0 ${h} 0 0 cm /Im Do Q`;
      obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      obj(id + 1, `<< /Length ${draw.length} >>`, draw);
      obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.size} >>`, jpg);
    }
    const xref = size, total = 3 + count * 3;
    put(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let i = 1; i < total; i++) put(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  };

  const download = async () => {
    const button = $("download"), mode = picked("mode"), label = button.textContent;
    const lock = on => { busy = on; [$("controls"), document.querySelector(".modes")].forEach(el => el.inert = on); };
    lock(true);
    try {
      const blob = await makePdf((i, n) => button.textContent = `Making page ${i} of ${n}…`);
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${name.replace(/\.\w+$/, "")}-${mode}.pdf` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (e) {
      console.error(e);
      $("summary").textContent = "The PDF couldn’t be made. Try a smaller size or fewer pages.";
    }
    button.textContent = label;
    lock(false);
  };

  /* ---------- 3D preview: a ray-traced ball ---------- */

  const ball = $("ball"), gl = ball.getContext("webgl", { alpha: true });
  let yaw = 0, pitch = .35, uniform;
  if (gl) {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 v; void main() { v = p * 1.04; gl_Position = vec4(p, 0., 1.); }"],
     [gl.FRAGMENT_SHADER, `precision highp float;
      varying vec2 v; uniform sampler2D map; uniform float yaw, pitch, gores, cuts, over, lap, split;
      const float PI = 3.14159265;
      void main() {
        float d = dot(v, v);
        if (d > 1.) discard;
        vec3 n = vec3(v, sqrt(1. - d));
        vec3 q = vec3(n.x, n.y * cos(pitch) + n.z * sin(pitch), n.z * cos(pitch) - n.y * sin(pitch));
        float lon = atan(q.x, q.z) + yaw, lat = asin(clamp(q.y, -1., 1.));
        float u = fract(lon / (2. * PI) + .5);
        vec3 c = texture2D(map, vec2(u, .5 - lat / PI)).rgb;
        float edge = PI / 2. - ${CAP.toFixed(4)};
        float seam = abs(fract(u * gores + .5) - .5) / gores * 2. * PI * cos(lat);
        float line = abs(lat) < edge ? seam : 9.;
        line = min(line, abs(abs(lat) - edge));
        if (split > .5) line = min(line, abs(lat));
        float east = fract(u * gores) / gores * 2. * PI * cos(lat);
        if (over > .5 && abs(lat) < edge && east < lap) c = mix(c, vec3(.9, 0., .5), .7);
        if (cuts > .5) {
          if (line < .009) c = vec3(0.);
          if (line < .004) c = vec3(1.);
        }
        float light = .65 + .35 * max(0., dot(n, normalize(vec3(-.5, .6, .7))));
        gl_FragColor = vec4(c * light, 1.);
      }`]].forEach(([type, code]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(program, s);
    });
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    uniform = k => gl.getUniformLocation(program, k);
  } else ball.hidden = true;

  const spin = () => {
    if (!gl || !source) return;
    gl.uniform1f(uniform("yaw"), yaw);
    gl.uniform1f(uniform("pitch"), pitch);
    gl.uniform1f(uniform("gores"), +picked("gores"));
    const l = layers();
    gl.uniform1f(uniform("cuts"), +l.cuts);
    gl.uniform1f(uniform("over"), +l.overlap);
    gl.uniform1f(uniform("lap"), num("tab") / (num("diameter") * 5));
    gl.uniform1f(uniform("split"), +!!(job && job.split));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const paintBall = () => {
    if (!gl) return;
    const small = canvasOf(2048, 1024);
    small.getContext("2d").drawImage(source.canvas, 0, 0, 2048, 1024);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, small);
    spin();
  };

  let held = null;
  ball.addEventListener("pointerdown", e => { held = [e.clientX, e.clientY]; ball.setPointerCapture(e.pointerId); });
  ball.addEventListener("pointermove", e => {
    if (!held) return;
    yaw -= (e.clientX - held[0]) * .01;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - held[1]) * .01));
    held = [e.clientX, e.clientY];
    spin();
  });
  ["pointerup", "pointercancel"].forEach(t => ball.addEventListener(t, () => held = null));

  /* ---------- wiring ---------- */

  $("file").addEventListener("change", e => open(e.target.files[0]));
  $("sample").addEventListener("click", sample);
  // Dropping anywhere on the page works, and never navigates away
  addEventListener("dragover", e => { e.preventDefault(); $("drop").classList.add("over"); });
  addEventListener("dragleave", e => { if (!e.relatedTarget) $("drop").classList.remove("over"); });
  addEventListener("drop", e => { e.preventDefault(); $("drop").classList.remove("over"); open(e.dataTransfer.files[0]); });
  $("file").addEventListener("click", e => e.target.value = ""); // so the same file can be picked again
  $("controls").addEventListener("input", e => { if (e.target.id !== "file") update(); });
  document.querySelector(".modes").addEventListener("input", update);
  $("views").addEventListener("input", show);
  $("layers").addEventListener("input", show);
  $("prev").addEventListener("click", () => zoom(zoomed - 1));
  $("next").addEventListener("click", () => zoom(zoomed + 1));
  $("close").addEventListener("click", () => $("zoom").close());
  $("zoom").addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") zoom(zoomed - 1);
    if (e.key === "ArrowRight") zoom(zoomed + 1);
  });
  document.querySelectorAll(".presets button").forEach(b => b.addEventListener("click", () => {
    $(b.parentElement.dataset.for).value = b.value;
    update();
  }));
  // Keep typed sizes inside their limits
  document.querySelectorAll('input[type="number"]').forEach(el => el.addEventListener("change", () => {
    el.value = num(el.id);
    update();
  }));
  $("download").addEventListener("click", download);
  update();
})();
