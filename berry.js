// The hero strawberry, modelled and lit in WebGL. No libraries, no images.
(() => {
  const canvas = document.getElementById("berry");
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true });
  const fallback = () => canvas.parentElement.classList.add("no-webgl");
  if (!gl) return fallback();

  const TAU = Math.PI * 2;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // Body: t runs from 0 (stem) to 1 (tip)
  const body = (t, a) => {
    const lumps = 1 + .025 * Math.sin(3 * a + 1) * Math.sin(Math.PI * t) + .015 * Math.sin(5 * a);
    const r = .9 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), .62) * (1 - .4 * Math.pow(t, 1.7)) * lumps;
    const y = .84 - 1.86 * t - .15 * Math.exp(-Math.pow(t / .09, 2));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const bodyNormal = (t, a) => {
    const u = Math.min(.999, Math.max(.001, t)), e = .001;
    return norm(cross(sub(body(u, a + e), body(u, a - e)), sub(body(u + e, a), body(u - e, a))));
  };

  // Spread the seeds evenly by surface area, a golden angle apart
  const area = [0];
  for (let i = 1; i <= 400; i++) {
    const p = body((i - .5) / 400, 0), d = Math.hypot(...sub(body(i / 400, 0), body((i - 1) / 400, 0)));
    area.push(area[i - 1] + Math.hypot(p[0], p[2]) * d);
  }
  const tAt = f => area.findIndex(v => v >= f * area[400]) / 400;
  const seeds = Array.from({ length: 200 }, (_, i) => {
    const t = tAt(.045 + .94 * (i + .5) / 200), a = i * golden;
    return { t, p: body(t, a), n: bodyNormal(t, a) };
  });

  const meshes = [];
  // Builds a grid mesh. point(u, v) returns a position, color(u, v, p) a colour.
  function surface(cols, rows, point, color, gloss) {
    const pos = [], col = [], idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const p = point(i / cols, j / rows);
      pos.push(p);
      col.push(color(i / cols, j / rows, p));
    }
    const normals = pos.map(() => [0, 0, 0]);
    const w = cols + 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * w + i, quad = [[a, a + 1, a + w], [a + 1, a + w + 1, a + w]];
      quad.forEach(tri => {
        idx.push(...tri);
        const [x, y, z] = tri.map(k => pos[k]);
        const n = cross(sub(y, x), sub(z, x));
        tri.forEach(k => normals[k] = add(normals[k], n));
      });
    }
    // Join the normals where a closed surface meets itself
    for (let j = 0; j <= rows; j++) {
      const first = j * w, last = first + cols;
      if (Math.hypot(...sub(pos[first], pos[last])) < 1e-6) normals[first] = normals[last] = add(normals[first], normals[last]);
    }
    meshes.push({ pos, col, nor: normals.map(norm), idx, gloss });
  }

  // Skin, dimpled around every seed
  const skin = hex("#d81f45"), shoulder = hex("#ec5a62"), pit = hex("#97102f");
  const dent = new Map();
  surface(260, 220, (u, v) => {
    const a = u * TAU, p = body(v, a);
    let depth = 0;
    for (const s of seeds) {
      const d = sub(p, s.p), q = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      if (q < .03) depth = Math.max(depth, Math.exp(-q / .0034));
    }
    const out = sub(p, mul(bodyNormal(v, a), .05 * depth));
    dent.set(out.join(), depth);
    return out;
  }, (u, v, p) => {
    const blush = Math.max(0, 1 - v / .2), d = dent.get(p.join()) || 0;
    return skin.map((c, i) => (c + (shoulder[i] - c) * blush) * (1 - d * .7) + pit[i] * d * .7);
  }, .55);

  // Seeds: small golden drops lying along the surface
  const gold = hex("#f4c95d");
  seeds.forEach(s => {
    const along = norm(sub([0, -1, 0], mul(s.n, -s.n[1])));
    const side = cross(s.n, along);
    const centre = sub(s.p, mul(s.n, .032));
    surface(10, 8, (u, v) => {
      const a = u * TAU, b = v * Math.PI;
      return add(centre, add(add(
        mul(side, Math.cos(a) * Math.sin(b) * .02),
        mul(along, -Math.cos(b) * .032)),
        mul(s.n, -Math.sin(a) * Math.sin(b) * .017)));
    }, () => gold, .9);
  });

  // Leaves: pointed, toothed, arched over the shoulders
  const deep = hex("#2f6b3c"), fresh = hex("#69a04e");
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * TAU + (k % 2 ? .12 : 0);
    const length = k % 2 ? .66 : .88;
    const dir = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
    surface(12, 28, (u, v) => {
      const across = u * 2 - 1;
      const teeth = 1 + .12 * Math.abs(Math.sin(v * 22));
      const width = .17 * Math.pow(Math.sin(Math.PI * Math.min(.999, v * .85 + .08)), .9) * (1 - v * v * .7) * teeth * (1 - Math.pow(v, 8));
      const lift = .72 + .25 * Math.sin(v * Math.PI * .8) - .36 * v * v + (k % 2 ? .035 : 0) + .2 * v * v * v * (k % 3 ? 0 : 1);
      return add(add(mul(dir, .03 + v * length), mul(side, across * width)), [0, lift + .06 * across * across, 0]);
    }, (u, v) => {
      const rib = Math.exp(-Math.pow((u - .5) * 14, 2)) + .35 * Math.max(0, Math.sin((v * 9 - Math.abs(u - .5) * 7) * Math.PI));
      return deep.map((c, i) => c + (fresh[i] - c) * Math.min(1, rib * .8 + v * .25));
    }, .18);
  }

  // Stem
  surface(14, 20, (u, v) => {
    const a = u * TAU, r = .058 - .018 * v + (v > .96 ? -.02 : 0);
    return [Math.cos(a) * r + .22 * v * v, .72 + .48 * v, Math.sin(a) * r];
  }, (u, v) => fresh.map((c, i) => c * (1 - v * .25) + deep[i] * v * .25), .2);

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec3 p, n, c;
    uniform float yaw, pitch;
    varying vec3 N, C, P;
    vec3 turn(vec3 v) {
      v.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * v.xz;
      v.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * v.yz;
      return v;
    }
    void main() {
      vec3 q = turn(p);
      N = turn(n); C = c; P = q;
      float w = 1.0 - q.z * 0.14;
      gl_Position = vec4(q.x * 0.76, (q.y - 0.05) * 0.76, -q.z * 0.3 * w, w);
    }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform float gloss;
    varying vec3 N, C, P;
    void main() {
      vec3 n = normalize(N);
      vec3 v = normalize(vec3(0.0, 0.0, 4.0) - P);
      if (dot(n, v) < 0.0 && gloss < 0.3) n = -n;
      vec3 key = normalize(vec3(-0.55, 0.65, 0.6));
      float wrap = clamp((dot(n, key) + 0.45) / 1.45, 0.0, 1.0);
      vec3 ambient = mix(vec3(0.36, 0.20, 0.27), vec3(0.56, 0.50, 0.50), n.y * 0.5 + 0.5);
      vec3 col = C * (ambient + vec3(0.82, 0.76, 0.72) * wrap);
      col += vec3(1.0, 0.93, 0.92) * pow(max(dot(n, normalize(key + v)), 0.0), 46.0) * gloss;
      col += vec3(1.0, 0.62, 0.70) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.38;
      gl_FragColor = vec4(col, 1.0);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const buffer = (data, target = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  };
  const ready = meshes.map(m => ({
    attributes: { p: buffer(new Float32Array(m.pos.flat())), n: buffer(new Float32Array(m.nor.flat())), c: buffer(new Float32Array(m.col.flat())) },
    index: buffer(new Uint16Array(m.idx), gl.ELEMENT_ARRAY_BUFFER),
    count: m.idx.length,
    gloss: m.gloss,
  }));
  const at = Object.fromEntries(["p", "n", "c"].map(k => [k, gl.getAttribLocation(program, k)]));
  Object.values(at).forEach(l => gl.enableVertexAttribArray(l));
  const yawAt = gl.getUniformLocation(program, "yaw");
  const pitchAt = gl.getUniformLocation(program, "pitch");
  const glossAt = gl.getUniformLocation(program, "gloss");

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let yaw = .5, pitch = .34, drag = null, visible = true, frame = 0;

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(yawAt, yaw);
    gl.uniform1f(pitchAt, pitch);
    for (const m of ready) {
      for (const k in at) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.attributes[k]);
        gl.vertexAttribPointer(at[k], 3, gl.FLOAT, false, 0, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.index);
      gl.uniform1f(glossAt, m.gloss);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }
  }
  function tick() {
    if (!drag) yaw += .004;
    draw();
    frame = visible && !still ? requestAnimationFrame(tick) : 0;
  }
  const start = () => { if (!frame) frame = requestAnimationFrame(tick); };

  new ResizeObserver(() => {
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
    canvas.width = canvas.height = size;
    draw();
    start();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); }).observe(canvas);

  canvas.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * .01;
    pitch = Math.max(-.2, Math.min(.8, pitch + (e.clientY - drag[1]) * .006));
    drag = [e.clientX, e.clientY];
    if (still) draw();
  });
  ["pointerup", "pointercancel"].forEach(n => canvas.addEventListener(n, () => drag = null));
})();
