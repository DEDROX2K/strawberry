// Globe maker: image in, printable globe strips or wall poster out. All lengths are in millimetres.
(() => {
  const $ = id => document.getElementById(id);
  const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const PAPER = { A5: [148, 210], A4: [210, 297], A3: [297, 420] };
  const MARGIN = 10, GAP = 4, CAP = 14 * Math.PI / 180;
  const PRINT_DPI = 200, MAX_POSTER_PAGES = 100;

  // A size box, held inside its limits even while it is being typed in
  const num = id => { const el = $(id); return Math.min(+el.max, Math.max(+el.min, (el.value === "" ? +el.defaultValue : +el.value))); };

  let swatchSets = null;
  let full = null;    // the chosen picture, as a canvas
  let img = null;     // the part of it in use
  let poster = null;  // the same, with text on it
  let box = null;     // the crop, as fractions of the whole picture
  let labels = [];    // { text, x, y, size, colour }, placed as fractions of the picture
  let picked_label = -1;
  let credit = "";
  let name = "";
  let source = null;  // 2:1 picture that wraps the globe: { canvas, data, frac… }
  let job = null;     // { pages: [draw(ctx)…], paper: [w, h], specs, … }
  let busy = false;   // true while the PDF is being made

  const canvasOf = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });

  /* ---------- loading ---------- */

  const load = (src, label, from = "") => {
    const el = new Image();
    const wanted = ++loading;
    if (from) el.crossOrigin = "anonymous"; // lets the canvas read pictures from another site
    el.onload = () => {
      if (wanted !== loading) return;
      // Cap very large pictures so browsers don't run out of memory; SVGs may report no size
      const w = el.naturalWidth || 2048, h = el.naturalHeight || 1024;
      const k = Math.min(1, 8192 / Math.max(w, h));
      full = canvasOf(w * k, h * k);
      const g = full.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, full.width, full.height);
      g.drawImage(el, 0, 0, full.width, full.height);
      name = label;
      credit = from;
      labels = [];
      picked_label = -1;
      $("pos-x").value = $("pos-y").value = 0;
      $("pos-size").value = 100;
      $("colour").value = average(full);
      $("drop-title").textContent = label;
      $("credit").textContent = from;
      $("edit").hidden = false;
      listLabels();
      setCrop(null, `${w} × ${h} px`);
    };
    el.onerror = () => {
      if (wanted !== loading) return;
      $("drop-title").textContent = from ? "That map couldn’t be loaded" : "That file couldn’t be opened";
      $("drop-note").textContent = from ? "Check your connection and try again" : "Try a JPG, PNG or WebP (HEIC isn’t supported by most browsers)";
    };
    el.src = src;
  };
  let loading = 0, pixels = "";
  const open = file => file && !busy && load(URL.createObjectURL(file), file.name);

  const setCrop = (next, size) => {
    box = next;
    if (size) pixels = size;
    const b = box || { x: 0, y: 0, w: 1, h: 1 };
    img = canvasOf(Math.max(1, full.width * b.w), Math.max(1, full.height * b.h));
    img.getContext("2d").drawImage(full, full.width * b.x, full.height * b.y, img.width, img.height, 0, 0, img.width, img.height);
    source = null;
    $("drop-note").textContent = (box ? `Cropped to ${img.width} × ${img.height} px` : pixels) + (is2to1() ? " · 2:1 panorama" : "");
    $("uncrop").hidden = !box;
    drawCrop();
    update();
  };

  const drawCrop = (b = box) => {
    const c = $("crop"), k = Math.min(600 / full.width, 400 / full.height);
    c.width = full.width * k;
    c.height = full.height * k;
    const g = c.getContext("2d");
    g.drawImage(full, 0, 0, c.width, c.height);
    if (!b) return;
    g.fillStyle = "rgb(18 18 18 / .6)";
    g.beginPath();
    g.rect(0, 0, c.width, c.height);
    g.rect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height);
    g.fill("evenodd");
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.strokeRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height);
  };

  const READY = [
    ["Earth", "9/91/Land_shallow_topo_2048.jpg/3840px-Land_shallow_topo_2048.jpg", "NASA Blue Marble, public domain"],
    ["Moon", "4/4b/CGI_Moon_Kit_-_Lroc_color_poles.tif/lossless-page1-3840px-CGI_Moon_Kit_-_Lroc_color_poles.tif.png", "NASA LRO CGI Moon Kit, public domain"],
    ["Mars", "1/1f/Mars_Viking_MDIM21_ClrMosaic_1km.jpg/3840px-Mars_Viking_MDIM21_ClrMosaic_1km.jpg", "NASA and USGS Viking mosaic, public domain"],
    ["Mercury", "0/04/Mercury_Global_View.jpg/3840px-Mercury_Global_View.jpg", "NASA MESSENGER, public domain"],
    ["Venus", "1/19/Cylindrical_Map_of_Venus.jpg/3840px-Cylindrical_Map_of_Venus.jpg", "NASA Magellan radar, public domain"],
    ["Jupiter", "/1/1e/Jupiter_Cylindrical_Map_-_Dec_2000_PIA07782.jpg", "NASA Cassini, public domain"]
  ];
  const ready = ([world, path, from]) => {
    if (busy) return;
    $("drop-title").textContent = `Loading ${world}…`;
    $("drop-note").textContent = "From Wikimedia Commons";
    const site = path.startsWith("/") ? "https://upload.wikimedia.org/wikipedia/commons" : "https://thumb.wikimedia.org/wikipedia/commons/thumb/";
    load(site + path, world, from);
  };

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

  // What the picture covers: share of the way round and of pole to pole
  const layout = () => {
    const fit = is2to1() ? "stretch" : picked("fit"), ar = img.width / img.height;
    let fracW = 1, fracH = 1, tiles = 1;
    if (fit === "patch") {
      fracW = Math.min(.5, .6 * ar / 2) * $("pos-size").value / 100;
      fracH = fracW * 2 / ar;
    } else if (fit === "wrap") {
      tiles = Math.max(2, 2 * Math.round(1 / ar)); // even, so the mirrored edges meet
      fracW = 1 / tiles;
    }
    return { fit, fracW, fracH, tiles };
  };

  // Mean colour of a horizontal slice
  const sliceColour = (c, top, height) => {
    const t = canvasOf(64, 8).getContext("2d");
    t.drawImage(c, 0, top, c.width, height, 0, 0, 64, 8);
    const d = t.getImageData(0, 0, 64, 8).data, sum = [0, 0, 0];
    for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum[i % 4] += d[i];
    return "#" + sum.map(v => Math.round(v / 512).toString(16).padStart(2, "0")).join("");
  };

  // Text on a globe: stretch each row more the nearer it is to a pole, so it reads true on the ball
  const lettering = l => {
    const h = 200, font = `500 ${h * .72}px "Open Runde", system-ui, sans-serif`;
    const m = canvasOf(1, 1).getContext("2d");
    m.font = font;
    const c = canvasOf(m.measureText(l.text).width + h * .4, h), g = c.getContext("2d");
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = h * .12;
    const [r, gr, b] = [1, 3, 5].map(i => parseInt(l.colour.slice(i, i + 2), 16));
    g.strokeStyle = r * .3 + gr * .6 + b * .1 > 140 ? "#000" : "#fff";
    g.strokeText(l.text, c.width / 2, h / 2);
    g.fillStyle = l.colour;
    g.fillText(l.text, c.width / 2, h / 2);
    return c;
  };

  const compose = W => {
    const { fit, fracW, fracH, tiles } = layout(), H = W / 2;
    const c = canvasOf(W, H), g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    const turnBy = $("pos-x").value / 360 * W;
    if (fit === "patch") {
      g.fillStyle = $("colour").value;
      g.fillRect(0, 0, W, H);
      const w = W * fracW, hh = H * fracH, y = H * (.5 - $("pos-y").value / 180) - hh / 2;
      for (const wrap of [-W, 0, W]) g.drawImage(img, (W - w) / 2 + turnBy + wrap, y, w, hh);
    } else {
      const tw = W / tiles;
      for (const wrap of [-W, 0, W])
        for (let i = 0; i < tiles; i++) {
          g.save();
          g.translate((i + i % 2) * tw + turnBy + wrap, 0);
          g.scale(i % 2 ? -1 : 1, 1);
          g.drawImage(img, 0, 0, tw, H);
          g.restore();
        }
    }

    const poles = picked("poles");
    if (poles !== "keep") {
      const band = H / 6; // 30°
      [[0, 0, band], [H - band, H, H - band]].forEach(([top, pole, start]) => {
        const colour = poles === "colour" ? $("pole-colour").value : sliceColour(c, pole ? H - band / 2 : 0, band / 2);
        const fade = g.createLinearGradient(0, start, 0, pole);
        fade.addColorStop(0, colour + "00");
        fade.addColorStop(.8, colour);
        g.fillStyle = fade;
        g.fillRect(0, top, W, band);
      });
    }

    for (const l of labels) {
      const t = lettering(l), height = l.size / 100 * H, width = t.width * height / t.height, top = l.y * H - height / 2;
      for (let j = 0; j < height; j++) {
        const lat = (.5 - (top + j) / H) * Math.PI, w = width / Math.max(.15, Math.cos(lat));
        for (const wrap of [-W, 0, W]) g.drawImage(t, 0, j / height * t.height, t.width, t.height / height, l.x * W - w / 2 + wrap, top + j, w, 1.5);
      }
    }
    return c;
  };

  const flatten = () => {
    const c = canvasOf(img.width, img.height), g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    for (const l of labels) {
      const t = lettering(l), height = l.size / 100 * c.height, width = t.width * height / t.height;
      g.drawImage(t, l.x * c.width - width / 2, l.y * c.height - height / 2, width, height);
    }
    return c;
  };

  const buildSource = () => {
    const { fit, fracW, fracH } = layout();
    const key = JSON.stringify([fit, fracW, $("colour").value, $("pos-x").value, $("pos-y").value, picked("poles"), $("pole-colour").value, labels]);
    if (source && source.key === key) return;
    const W = Math.round(Math.min(8192, Math.max(2048, img.width / fracW)) / 2) * 2;
    const c = compose(W);
    source = { key, fit, canvas: c, data: c.getContext("2d").getImageData(0, 0, c.width, c.height).data, fracW, fracH };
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
    const north = bottom >= 0, south = top <= 0, marked = TAB >= 2;
    const next = `${i + 2 > n ? 1 : i + 2}${label.replace(/\d+/, "")}`;
    // Heights of the line-up marks, 45° above and below the equator
    const notches = marked ? [Math.PI / 4, -Math.PI / 4].filter(l => l < top && l > bottom).map(l => R * (top - l)).filter(v => half(v) > 2 * TAB) : [];
    return {
      w: 2 * a + TAB, h,
      // Left and right edges at a given height, so tapered pieces can slot together
      profile: marked && (north || south) ? v => [a - half(v), a + half(v) + tab(v)] : null,
      draw(g, x, y) {
        project(g, x, y, this.w, h, (u, v) => {
          const lat = top - v / R, dx = u - a, hw = half(v);
          if (dx < -hw - .15 || dx > hw + tab(v) + .15) return null;
          return [lonC + dx / (R * Math.max(.02, Math.cos(lat))), lat];
        });
        const steps = 80, vs = Array.from({ length: steps + 1 }, (_, k) => h * k / steps);
        const left = vs.filter(v => notches.every(m => Math.abs(v - m) > 1.5)).map(v => [x + a - half(v), y + v]);
        for (const m of notches) left.push([x + a - half(m - 1.5), y + m - 1.5], [x + a - half(m) + 1.2, y + m], [x + a - half(m + 1.5), y + m + 1.5]);
        left.sort((p, q) => p[1] - q[1]);
        const edge = vs.map(v => [x + a + half(v), y + v]);
        const outer = vs.map(v => [x + a + half(v) + tab(v), y + v]);
        mark(g, [...left, ...outer.slice().reverse(), left[0]]);
        if (TAB) mark(g, edge, [1.5, 1]);
        if (extra) mark(g, [[x + a - half(h - extra), y + h - extra], [x + a + half(h - extra), y + h - extra]], [1.5, 1]);
        // The tick on this strip shows through the notch of the strip glued over it
        for (const m of notches) mark(g, [[x + a + half(m), y + m], [x + a + half(m) + 1.6, y + m]]);
        if (!marked) return text(g, label, x + .5, north && !south ? y + 4 : y + h - 1, 3.5);
        // Numbers sit in the glue edge, so they're hidden once the next strip is on
        const v = h * (north && !south ? .7 : south && !north ? .3 : .42);
        g.save();
        g.translate(x + a + half(v) + tab(v) / 2, y + v);
        g.rotate(Math.atan2(-1, -(half(v + 1) - half(v - 1)) / 2));
        g.font = '2.2px "Open Runde", system-ui, sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineWidth = .6;
        g.lineJoin = "round";
        g.strokeStyle = "#fff";
        g.strokeText(`${label} · glue ${next} here`, 0, 0);
        g.fillStyle = "#000";
        g.fillText(`${label} · glue ${next} here`, 0, 0);
        g.restore();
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

  // Long paper bands for marking up the ball, cut into lengths that fit the page
  const bands = (title, length, marks, room) => {
    const join = 8, count = Math.ceil(length / (room - join)), part = length / count;
    return Array.from({ length: count }, (_, k) => {
      const start = k * part, tail = k < count - 1 ? join : 0;
      return {
        w: 14, h: part + tail,
        draw(g, x, y) {
          mark(g, [[x, y], [x + 14, y], [x + 14, y + part + tail], [x, y + part + tail], [x, y]]);
          if (tail) {
            mark(g, [[x, y + part], [x + 14, y + part]], [1.5, 1]);
            text(g, "glue", x + 7, y + part + 5, 2.6, "center");
          }
          for (const [at, name] of marks) {
            if (at < start - .01 || at > start + part + .01) continue;
            const my = y + at - start;
            line(g, [[x, my], [x + 5, my]], [], "#000", .4);
            text(g, name, x + 5.5, Math.min(y + part - .5, Math.max(y + 2.5, my + 1)), 2.6);
          }
          g.save();
          g.translate(x + 12.5, y + part / 2);
          g.rotate(-Math.PI / 2);
          text(g, `${title} ${k + 1} of ${count}`, 0, 0, 2.6, "center");
          g.restore();
        }
      };
    });
  };

  // Fill pages row by row, sliding each piece left until it nearly touches what's there
  const pack = (items, uw, uh) => {
    const pages = [[]];
    let y = 0, row = 0, edge = [];
    const newRow = () => { y += row + GAP; row = 0; edge = []; };
    for (const it of items) {
      const shape = it.profile || (() => [0, it.w]);
      const vs = Array.from({ length: Math.ceil(it.h) + 1 }, (_, k) => Math.min(k, it.h));
      const place = () => Math.max(0, ...vs.map((v, k) => (edge[k] ?? -GAP) + GAP - shape(v)[0]));
      let x = place();
      if (x + it.w > uw) { newRow(); x = 0; }
      if (y + it.h > uh) { y = 0; row = 0; edge = []; x = 0; pages.push([]); }
      pages[pages.length - 1].push({ it, x: MARGIN + x, y: MARGIN + y });
      vs.forEach((v, k) => edge[k] = Math.max(edge[k] ?? -GAP, x + shape(v)[1]));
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

    // With half strips, top and bottom halves alternate so their points slot together
    const strips = [];
    for (let i = 0; i < n; i++) {
      if (split) strips.push(gore(i, n, R, Math.PI / 2, 0, `${i + 1}N`, tab, tab), gore(i, n, R, 0, -Math.PI / 2, `${i + 1}S`, 0, tab));
      else strips.push(gore(i, n, R, Math.PI / 2, -Math.PI / 2, `${i + 1}`, 0, tab));
    }
    const caps = [cap(1, R), cap(-1, R)];
    const marking = room => {
      if (!$("bands").checked) return [];
      const around = 2 * Math.PI * R, pole = Math.PI * R;
      const equator = Array.from({ length: n }, (_, i) => [i * around / n, `${i + 1}`]);
      const meridian = [[0, "N"], [R * CAP, "cap"], [pole / 4, "45°"], [pole / 2, "0°"], [pole * 3 / 4, "45°"], [pole - R * CAP, "cap"], [pole, "S"]];
      return [...bands("Equator", around, equator, room), ...bands("Pole to pole", pole, meridian, room)];
    };

    const best = options.map(size => ({ size, sheets: pack([...strips, ...caps, ...marking(size[1] - 2 * MARGIN)], size[0] - 2 * MARGIN, size[1] - 2 * MARGIN) }))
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
      ["Pieces", `${split ? n * 2 + " half strips" : n + " strips"}, 2 pole caps${$("bands").checked ? " and marking bands" : ""}`],
      ["Each strip", `${(2 * Math.PI * R / n / 10).toFixed(1)} cm wide, ${((split ? quarter : 2 * quarter) / 10).toFixed(1)} cm long`],
      ["Overlap", tab ? `${tab} mm glue edge on the right of each strip` : "None, strips meet edge to edge"],
      ["Ball", `${D / 10} cm across, ${around} cm around`],
      ...(credit ? [["Map", credit]] : []),
      ...(tab >= 2 ? [["Line-up marks", "Cut the small V notches. Each sits over a tick on the strip below"]] : [])
    ];
    const plan = { kind: "globe", paper: best.size, coverPaper: PAPER[paper], D, n, tab, split, specs, mapSize: () => [2, 1] };
    const steps = [
      $("bands").checked ? `Find a ball ${around} cm around. Wrap the equator band round it and copy its ${n} numbers, then use the pole to pole band to mark both poles`
        : `Find a ball ${around} cm around. Draw its equator and mark ${n} equal points on it`,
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

    // One page with strip 1, to check the fit before printing the rest
    const sample = strips.slice(0, split ? 2 : 1);
    plan.test = {
      paper: best.size, coverPaper: best.size,
      pages: [g => {
        const placed = pack(sample, best.size[0] - 2 * MARGIN, best.size[1] - 2 * MARGIN);
        placed[0].forEach(p => p.it.draw(g, p.x, p.y));
        const x = Math.max(...placed[0].map(p => p.x + p.it.w)) + 8, room = best.size[0] - x - MARGIN;
        if (room > 35) paragraph(g, `Test strip for a ${D / 10} cm globe. Cut it out and hold it on your ball: it should run from ${split ? "the pole to the equator" : "pole to pole"} and be 1/${n} of the way round at its widest.`, x, 20, room);
        footer(g, best.size, "Test strip · Print at 100%");
      }]
    };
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
      ...(credit ? [["Map", credit]] : []),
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
          g.drawImage(poster, sx + x0 / k, sy + y0 / k, w / k, h / k, MARGIN, MARGIN, w, h);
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
      g.drawImage(poster, sx, sy, W / k, H / k, 0, 0, cw, ch);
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
      build: "Watch the pieces go on in order. Drag to turn the ball",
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
    if (mode === "poster" && view === "build") {
      view = "map";
      document.querySelector('input[name="view"][value="map"]').checked = true;
    }
    stop();
    $("ball").hidden = (view !== "ball" && view !== "build") || !gl;
    $("player").hidden = view !== "build";
    $("map").hidden = view !== "map";
    $("sheets").hidden = view !== "pages";
    $("layers").hidden = view === "pages" || view === "build";
    $("show-numbers").parentElement.hidden = view === "ball";
    $("legend").textContent = LEGEND[mode][view];
    if (!job) return;
    if (view === "ball") spin();
    if (view === "build") go(+$("step").value);
    if (view === "map") {
      const c = $("map"), [w, h] = job.mapSize(), k = 1400 / Math.max(w, h);
      c.width = w * k;
      c.height = h * k;
      // Text and lines are sized for a 900px wide picture, so tall ones stay readable
      drawMap(c.getContext("2d"), c.width, c.height, job, layers());
    }
    if (view === "pages" && !$("sheets").childElementCount) thumbnails();
  };

  // Ink used, counted in solid black pages, from a small render of every sheet
  let ink = 0;
  const measureInk = plan => plan.pages.reduce((sum, _, i) => {
    const c = renderPage(plan, i, 10), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let used = 0;
    for (let k = 0; k < d.length; k += 4) used += 765 - d[k] - d[k + 1] - d[k + 2];
    return sum + used / (765 * d.length / 4);
  }, 0);

  const showCost = () => {
    if (!job) return;
    const sheets = job.pages.length, paper = +$("price-paper").value, per = +$("price-ink").value;
    const total = sheets * paper + ink * per;
    $("cost").textContent = `${sheets} sheets, ink for about ${ink.toFixed(1)} solid pages` + (total ? `. Cost about ${total.toFixed(2)}` : "");
  };

  let timer, turn = 0, made = 0;
  const thumbnails = async () => {
    const mine = turn, plan = job;
    if (made === mine) return;
    made = mine;
    for (let i = 0; i < plan.pages.length; i++) {
      await new Promise(requestAnimationFrame);
      if (mine !== turn) return;
      const b = Object.assign(document.createElement("button"), { type: "button", ariaLabel: `Enlarge page ${i + 1}` });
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

  // Assembly: step 0 is the bare, marked ball; each step after adds one piece
  const pieces = () => job.n * (job.split ? 2 : 1) + 2;
  let built = 0, frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    $("play").textContent = "Play";
  };
  const stepText = k => {
    const { n, split } = job, strips = n * (split ? 2 : 1);
    if (k === 0) return `Mark the ball: the equator, ${n} points round it and both poles`;
    if (k > strips + 1) return "South cap on. Your globe is finished";
    if (k === strips + 1) return "Add the north cap, its mark towards strip 1";
    if (!split) return k === 1 ? "Glue strip 1, its middle on the equator" : `Glue strip ${k} over the glue edge of strip ${k - 1}`;
    return k <= n ? `Glue ${k}N from the equator up to the north pole` : `Glue ${k - n}S under ${k - n}N, down to the south pole`;
  };
  // Turn the ball to face the piece being glued
  const face = k => {
    const { n, split } = job, strips = n * (split ? 2 : 1), i = (Math.max(1, k) - 1) % n;
    if (k > strips) return [yaw, k === strips + 1 ? 1.1 : -1.1];
    return [-Math.PI + (i + .5) * 2 * Math.PI / n, split ? (k <= n ? .5 : -.5) : .25];
  };
  const caption = k => {
    $("step").max = pieces();
    $("step").value = k;
    $("step-text").textContent = `Step ${k} of ${pieces()}. ${stepText(k)}`;
  };
  const go = k => {
    if (!job) return;
    built = Math.max(0, Math.min(pieces(), k));
    [yaw, pitch] = face(built);
    caption(built);
    spin();
  };
  const play = () => {
    if (frame) return stop();
    if (!job) return;
    if (built >= pieces()) built = 0;
    built = Math.floor(built);
    $("play").textContent = "Pause";
    let last = performance.now();
    const tick = now => {
      const before = built;
      built = Math.min(pieces(), built + (now - last) / 1100);
      last = now;
      const k = Math.ceil(built), [ty, tp] = face(k), turnTo = Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw));
      yaw += turnTo * .12;
      pitch += (tp - pitch) * .12;
      if (Math.ceil(before) !== k) caption(k);
      spin();
      if (built >= pieces()) return stop();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  const update = () => {
    clearTimeout(timer);
    stop();
    $("download").disabled = $("test").disabled = true;
    const mode = picked("mode");
    const odd = img && !is2to1();
    document.querySelectorAll("[data-mode]").forEach(el => el.hidden = el.dataset.mode !== mode);
    $("fit-set").hidden = mode !== "globe" || !odd;
    $("colour-row").hidden = picked("fit") !== "patch";
    $("fit-note").textContent = { patch: "The picture sits on the front, with plain colour around it", wrap: "The picture is mirrored and repeated around the globe", stretch: "The picture fills the whole globe and will look distorted" }[picked("fit")];
    document.querySelectorAll(".patch-only").forEach(el => el.hidden = !odd || picked("fit") !== "patch");
    $("pole-row").hidden = picked("poles") !== "colour";
    paintSwatches();
    $("empty").hidden = !!img;
    $("preview").hidden = !img;
    if (!img) return;

    const mine = ++turn;
    job = null;
    timer = setTimeout(() => {
      if (mine !== turn) return;
      if (mode === "globe") buildSource();
      else poster = flatten();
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
      $("test").disabled = false;
      show();
      $("cost").textContent = "Working out ink…";
      setTimeout(() => { if (mine !== turn) return; ink = measureInk(job); showCost(); }, 50);
    }, 200);
  };

  /* ---------- PDF: one full-page JPEG per sheet ---------- */

  const makePdf = async (current, progress) => {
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

  const download = async (plan, button, suffix) => {
    const mode = picked("mode"), label = button.textContent;
    const lock = on => { busy = on; [$("controls"), document.querySelector(".modes")].forEach(el => el.inert = on); };
    lock(true);
    try {
      const blob = await makePdf(plan, (i, n) => button.textContent = `Making page ${i} of ${n}…`);
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${name.replace(/\.\w+$/, "")}-${suffix || mode}.pdf` });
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
      varying vec2 v; uniform sampler2D map; uniform float yaw, pitch, gores, cuts, over, lap, split, built;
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
        if (built >= 0.) {
          float i = floor(u * gores), south = step(lat, 0.);
          float index = abs(lat) < edge ? i + split * south * gores : (1. + split) * gores + south;
          float placed = clamp(built - index, 0., 1.);
          bool on = abs(lat) < edge ? placed > 0. && abs(lat) <= placed * edge : placed > .3;
          if (!on) {
            c = vec3(.87, .83, .76);
            if (min(seam, abs(lat)) < .006) c = vec3(.55, .5, .43);
          } else if (placed < 1.) c = mix(c, vec3(1.), .2);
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
    const building = !$("player").hidden;
    gl.uniform1f(uniform("built"), building ? built : -1);
    gl.uniform1f(uniform("cuts"), +(l.cuts && !building));
    gl.uniform1f(uniform("over"), +(l.overlap && !building));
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
  ball.addEventListener("pointerdown", e => { stop(); held = [e.clientX, e.clientY]; ball.setPointerCapture(e.pointerId); });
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
  $("controls").addEventListener("input", e => { if (!["file", "label-text", "step"].includes(e.target.id) && !e.target.classList.contains("price")) update(); });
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
  $("download").addEventListener("click", e => download(job, e.currentTarget));
  $("test").addEventListener("click", e => download(job.test, e.currentTarget, "test-strip"));
  for (const id of ["price-paper", "price-ink"]) {
    const el = $(id);
    try { el.value = localStorage.getItem(id) || ""; } catch {}
    el.addEventListener("input", () => { try { localStorage.setItem(id, el.value); } catch {} showCost(); });
  }
  /* ---------- controls of our own, in place of the browser's ---------- */
  document.querySelector(".fold-button").addEventListener("click", e => {
    const body = $("edit-body");
    body.hidden = !body.hidden;
    e.currentTarget.setAttribute("aria-expanded", !body.hidden);
  });
  const showSources = open => {
    $("sources").hidden = !open;
    $("sources-open").hidden = open;
    $("sources-open").setAttribute("aria-expanded", open);
    $(open ? "sources-close" : "sources-open").focus({ preventScroll: true });
    if (open) $("sources").scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  $("sources-open").addEventListener("click", () => showSources(true));
  $("sources-close").addEventListener("click", () => showSources(false));

  // Colour: swatches and a hex box instead of the system colour picker
  const SWATCHES = ["#ffffff", "#121212", "#ffe000", "#ff9d02", "#e6007e", "#3381ff", "#1f9d57", "#888888"];
  swatchSets = [...document.querySelectorAll(".swatches")].map(row => {
    const input = $(row.dataset.for), list = document.createElement("div");
    list.className = "swatch-list";
    const choose = v => {
      input.value = v;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      paintSwatches();
    };
    const buttons = SWATCHES.map(v => {
      const b = Object.assign(document.createElement("button"), { type: "button", ariaLabel: v });
      b.style.background = v;
      b.addEventListener("click", () => choose(v));
      return b;
    });
    const hex = Object.assign(document.createElement("input"), { type: "text", maxLength: 7, spellcheck: false, ariaLabel: "Colour code", className: "hex" });
    hex.addEventListener("input", e => {
      e.stopPropagation();
      const v = "#" + hex.value.replace(/^#/, "");
      if (/^#[0-9a-f]{6}$/i.test(v)) choose(v.toLowerCase());
    });
    list.append(...buttons, hex);
    row.append(list);
    return () => {
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", SWATCHES[i] === input.value));
      if (document.activeElement !== hex) hex.value = input.value;
    };
  });
  function paintSwatches() { if (swatchSets) swatchSets.forEach(paint => paint()); }

  // Numbers: drag the unit sideways to change the value, as in design tools
  document.querySelectorAll(".unit").forEach(unit => {
    const input = unit.parentElement.querySelector("input");
    let start = null;
    unit.addEventListener("pointerdown", e => { e.preventDefault(); start = [e.clientX, +input.value]; unit.setPointerCapture(e.pointerId); });
    unit.addEventListener("pointermove", e => {
      if (!start) return;
      const step = +input.step || 1, v = start[1] + Math.round((e.clientX - start[0]) / 6) * step;
      input.value = Math.min(+input.max, Math.max(+input.min, v));
      update();
    });
    ["pointerup", "pointercancel"].forEach(t => unit.addEventListener(t, () => start = null));
  });

  // The page's scrollbar, the same as the homepage's. Touch screens keep theirs, which stays out of the way
  if (matchMedia("(pointer: fine)").matches) {
    const root = document.documentElement;
    root.classList.add("own-scroll");
    const bar = document.body.appendChild(Object.assign(document.createElement("div"), { className: "scrollbar" }));
    bar.setAttribute("aria-hidden", "true");
    const thumb = bar.appendChild(document.createElement("i"));
    let grab = null;
    const size = () => {
      const track = innerHeight - 8, page = root.scrollHeight, height = Math.max(40, track * innerHeight / page);
      return { height, room: track - height, scroll: page - innerHeight };
    };
    const place = () => {
      const { height, room, scroll } = size();
      bar.hidden = scroll <= 0;
      thumb.style.height = height + "px";
      thumb.style.translate = `0 ${scroll > 0 ? room * scrollY / scroll : 0}px`;
    };
    addEventListener("scroll", place, { passive: true });
    addEventListener("resize", place);
    new ResizeObserver(place).observe(document.body);
    bar.addEventListener("pointerdown", e => {
      e.preventDefault();
      const { height, room, scroll } = size();
      const top = e.target === thumb ? scrollY : (e.clientY - 4 - height / 2) * scroll / room;
      scrollTo(0, top);
      grab = { y: e.clientY, top };
      bar.setPointerCapture(e.pointerId);
      bar.classList.add("held");
    });
    bar.addEventListener("pointermove", e => {
      if (!grab) return;
      const { room, scroll } = size();
      scrollTo(0, grab.top + (e.clientY - grab.y) * scroll / room);
    });
    ["pointerup", "pointercancel"].forEach(t => bar.addEventListener(t, () => { grab = null; bar.classList.remove("held"); }));
  }

  $("ready").append(...READY.map(r => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: r[0] });
    b.addEventListener("click", () => ready(r));
    return b;
  }));

  $("play").addEventListener("click", play);
  $("back").addEventListener("click", () => { stop(); go(Math.ceil(built) - 1); });
  $("forward").addEventListener("click", () => { stop(); go(Math.floor(built) + 1); });
  $("step").addEventListener("input", e => { stop(); go(+e.target.value); });

  // Pointer position as fractions of an element
  const within = (el, e) => {
    const r = el.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };

  const cropper = $("crop");
  let from = null, drawn = null;
  cropper.addEventListener("pointerdown", e => { from = within(cropper, e); drawn = null; cropper.setPointerCapture(e.pointerId); });
  cropper.addEventListener("pointermove", e => {
    if (!from) return;
    const [x, y] = within(cropper, e);
    drawn = { x: Math.min(x, from[0]), y: Math.min(y, from[1]), w: Math.abs(x - from[0]), h: Math.abs(y - from[1]) };
    drawCrop(drawn);
  });
  cropper.addEventListener("pointerup", () => {
    from = null;
    if (drawn && drawn.w > .05 && drawn.h > .05) setCrop(drawn);
    else drawCrop();
  });
  cropper.addEventListener("pointercancel", () => { from = null; drawCrop(); });
  $("uncrop").addEventListener("click", () => setCrop(null));

  const listLabels = () => {
    $("labels").replaceChildren(...labels.map((l, i) => {
      const li = document.createElement("li");
      const choose = Object.assign(document.createElement("button"), { type: "button", textContent: l.text });
      choose.setAttribute("aria-pressed", i === picked_label);
      choose.addEventListener("click", () => { picked_label = i; listLabels(); });
      const remove = Object.assign(document.createElement("button"), { type: "button", textContent: "Remove", className: "link" });
      remove.addEventListener("click", () => { labels.splice(i, 1); picked_label = labels.length - 1; listLabels(); update(); });
      li.append(choose, remove);
      return li;
    }));
    const l = labels[picked_label];
    $("label-style").hidden = !l;
    if (l) {
      $("label-size").value = l.size;
      $("label-colour").value = l.colour;
    }
  };
  const addLabel = () => {
    const str = $("label-text").value.trim();
    if (!str || !img) return;
    labels.push({ text: str, x: .5, y: Math.min(.8, .27 + labels.length * .1), size: 6, colour: "#ffffff" });
    picked_label = labels.length - 1;
    $("label-text").value = "";
    listLabels();
    update();
  };
  $("label-add").addEventListener("click", addLabel);
  $("label-text").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); addLabel(); } });
  for (const [id, key] of [["label-size", "size"], ["label-colour", "colour"]])
    $(id).addEventListener("input", e => { if (labels[picked_label]) labels[picked_label][key] = key === "size" ? +e.target.value : e.target.value; });

  // Drag text, or the picture itself, on the flat view
  const map = $("map");
  let drag = null, pending = 0;
  const preview = () => {
    pending = 0;
    if (!job) return;
    const g = map.getContext("2d");
    if (job.kind === "poster") {
      poster = flatten();
      return drawMap(g, map.width, map.height, job, layers());
    }
    const kept = source;
    source = { ...kept, canvas: compose(1400) };
    drawMap(g, map.width, map.height, job, layers());
    source = kept;
  };
  const spot = e => {
    let [x, y] = within(map, e);
    if (job.kind === "poster") {
      x = (job.sx + x * job.W / job.k) / img.width;
      y = (job.sy + y * job.H / job.k) / img.height;
    }
    return [x, y];
  };
  map.addEventListener("pointerdown", e => {
    if (!job) return;
    const [x, y] = spot(e), ratio = job.kind === "poster" ? img.width / img.height : 2;
    const hit = labels.findLastIndex(l => Math.abs(y - l.y) < l.size / 100 && Math.abs(x - l.x) < l.text.length * l.size / 100 * .35 / ratio + .02);
    if (hit >= 0) {
      picked_label = hit;
      listLabels();
      drag = { label: labels[hit], dx: labels[hit].x - x, dy: labels[hit].y - y };
    } else if (job.kind === "globe") drag = { x, y, turn: +$("pos-x").value, lift: +$("pos-y").value };
    else return;
    map.setPointerCapture(e.pointerId);
  });
  map.addEventListener("pointermove", e => {
    if (!drag) return;
    const [x, y] = spot(e);
    if (drag.label) {
      drag.label.x = x + drag.dx;
      drag.label.y = y + drag.dy;
    } else {
      $("pos-x").value = ((drag.turn + (x - drag.x) * 360 + 540) % 360) - 180;
      if (layout().fit === "patch") $("pos-y").value = drag.lift - (y - drag.y) * 180;
    }
    pending ||= requestAnimationFrame(preview);
  });
  ["pointerup", "pointercancel"].forEach(t => map.addEventListener(t, () => {
    if (!drag) return;
    drag = null;
    update();
  }));

  update();
})();
