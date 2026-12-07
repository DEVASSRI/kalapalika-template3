/* House of Kalapalika : DEH — template 3 sketch story
   p5.brush paints every part once per style (pencil, watercolor, charcoal) into sprites.
   A plain 2D canvas then animates those sprites at full frame rate:
   a jointed artisan with a real walk cycle, two bone arms that reach for things,
   and a camera that rises over the bowl and comes back down.
   Frames mode (config.js) still scrubs real image sequences instead. */
(() => {
  "use strict";
  const story = document.getElementById("story");
  const heroCanvas = document.querySelector(".hero-canvas");
  if (!story) return;

  const CFG = window.DEH_STORY;
  const CLIPS = CFG.clips;
  const LAST = CLIPS.length;
  const ART = window.DEHArt;
  const SP = ART.SPRITES;
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = () => reduceMQ.matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mj = (t) => t * t * t * (t * (t * 6 - 15) + 10); // minimum jerk: how people move their hands
  const ramp = (k, a, b) => mj(clamp((k - a) / (b - a)));
  const fade = (k, a, b, f = 0.08) => Math.min(clamp((k - (a - f)) / f), clamp((b + f - k) / f));
  const TAU = Math.PI * 2;
  const narrowMQ = window.matchMedia("(max-width: 899px)");
  const narrow = () => narrowMQ.matches;
  const isMobile = () => window.innerWidth < 768;

  /* ---------- Scroll length per clip ---------- */
  const totalVh = CLIPS.reduce((s, c) => s + c.vh, 0) + (CFG.endHoldVh || 0);
  const vhScale = () => (isMobile() ? 0.8 : 1);
  const setHeight = () => { story.style.height = `calc(${(totalVh * vhScale()).toFixed(1)}vh + 100vh)`; };
  setHeight();
  const locate = () => {
    const dist = story.offsetHeight - window.innerHeight;
    const p = clamp(-story.getBoundingClientRect().top / dist);
    let s = p * totalVh;
    for (let i = 0; i < CLIPS.length; i++) {
      if (s < CLIPS[i].vh) return { p, k: i + s / CLIPS[i].vh };
      s -= CLIPS[i].vh;
    }
    return { p, k: LAST };
  };

  /* ---------- Tracks: [[k, value, arc]] blended with minimum jerk easing.
     Arc lifts a hand on its way between two points, the way a real reach curves. ---------- */
  const track = (stops, k) => {
    if (k <= stops[0][0]) return stops[0][1];
    for (let i = 0; i < stops.length - 1; i++) {
      const [k0, v0] = stops[i], [k1, v1, arc] = stops[i + 1];
      if (k <= k1) {
        const t = mj(clamp((k - k0) / (k1 - k0)));
        if (!Array.isArray(v0)) return v0 + (v1 - v0) * t;
        const out = v0.map((v, j) => v + (v1[j] - v) * t);
        if (arc) out[1] -= arc * Math.sin(Math.PI * t);
        return out;
      }
    }
    return stops[stops.length - 1][1];
  };

  /* =========================================================
     Choreography (stage is 1600 × 900)
     ========================================================= */
  const S = 0.95, HIP_Y = 652, STRIDE = 460, UL = 86, FL = 86, BS = 0.66; // BS: front bowl scale
  // front view stations
  const AT = { olives: [380, 592], cruet: [575, 558], leaves: [650, 598], bowl: [800, 543], jar: [1050, 592], oats: [1165, 592], comb: [1270, 594], molds: [580, 594], rect: [474, 592], oval: [680, 592] };
  const ART_X = [[0, -300], [0.95, 800], [1.15, 800], [1.4, 745], [2.4, 745], [2.6, 800], [9.0, 800], [9.2, 790], [9.45, 660], [9.6, 690], [9.85, 765], [11, 765]];
  const HEAD = [[0, 0.7], [0.85, 0.7], [1.0, 0], [1.12, -0.95], [1.55, -0.95], [1.85, -0.25], [2.5, -0.25], [2.6, 0], [8.45, 0], [8.6, -0.6], [9.6, -0.7], [9.8, 0.4], [9.95, -0.9], [11, -0.9]];
  const HL = [[0.95, [715, 574]], [1.15, [700, 574]], [1.42, [575, 560], 34], [1.5, [575, 563]], [1.82, [722, 468], 30], [2.05, [732, 464]],
    [2.4, [736, 466]], [2.6, [722, 480]], [8.4, [715, 574]], [8.6, [715, 574]]];
  const HR = [[0.95, [885, 574]], [1.4, [830, 574]], [1.65, [893, 540], 18], [2.45, [895, 538]], [2.6, [885, 574]], [8.6, [885, 574]]];
  const ENGAGE = [[0.85, 0], [1.1, 1], [9.8, 1], [11, 1]];
  const CRUET_R = [[1.55, 0], [1.85, 0.25], [2.05, 1.9], [2.4, 2.05], [2.55, 0.25]];
  const BOWL = [[8.85, [800, 543, 0]], [9.08, [780, 440, 0], 10], [9.2, [780, 440, -0.5]], [9.32, [780, 440, -0.5]], [9.45, [610, 440, -0.5]],
    [9.55, [610, 440, -0.5]], [9.62, [640, 436, 0]], [9.8, [880, 543, 0], 20]];
  const REST_END = [[9.8, [750, 576], [848, 574]]];
  // high angle view
  const TOP = { bowl: [800, 520], dipper: [472, 168, 0.72], spoon: [1150, 200, -0.51], wax: [450, 450], paddle: [1078, 600, -1.2] };
  const TB = [[2.6, [800, 105]], [3.0, [800, 105]], [3.3, [720, 135]], [3.9, [740, 230]], [4.35, [740, 230]], [4.6, [720, 135]], [4.85, [800, 120]],
    [4.95, [900, 150]], [5.15, [860, 230]], [5.35, [860, 230]], [5.55, [900, 150]], [5.75, [800, 140]], [5.85, [700, 230]], [6.15, [740, 260]],
    [6.3, [800, 180]], [6.45, [900, 320]], [6.6, [740, 320]], [7.95, [740, 320]], [8.3, [800, 105]]];
  const THL = [[2.6, [650, 330]], [3.0, [650, 330]], [3.3, [472, 168]], [3.38, [474, 171]], [3.55, [520, 176]], [3.9, [700, 400]], [4.35, [700, 400]],
    [4.6, [472, 168]], [4.68, [472, 168]], [4.85, [650, 330]], [5.62, [650, 330]], [5.82, [450, 450]], [5.88, [452, 452]], [6.12, [730, 500]],
    [6.22, [730, 500]], [6.45, [640, 400]], [7.95, [640, 400]], [8.3, [650, 330]]];
  const THR = [[2.6, [950, 330]], [4.62, [950, 330]], [4.8, [1150, 200]], [4.86, [1152, 202]], [4.95, [1180, 250]], [5.15, [880, 430]], [5.35, [880, 430]],
    [5.55, [1150, 200]], [5.62, [1150, 200]], [5.85, [950, 330]], [6.28, [950, 330]], [6.45, [1078, 600]], [6.5, [1078, 600]], [6.6, [862, 520]]];
  const STIR_FROM = 6.6, STIR_TO = 7.95, TA = 1.75;
  const D_R = [[3.3, 0.72], [3.55, 0.4], [3.9, 0.15], [4.35, 0.15], [4.6, 0.72]];
  const D_SY = [[3.3, 1], [3.55, 0.75], [3.9, 0.42], [4.35, 0.42], [4.6, 1]];
  const SPN_R = [[4.8, -0.51], [4.95, -0.62], [5.15, 0.35], [5.35, 0.35], [5.55, -0.51]];

  /* =========================================================
     Baking: p5.brush paints each sprite once per style
     ========================================================= */
  const FRONT_SET = ["plateFront", "table", "torso", "head", "head3q", "upperArm", "forearm", "thigh", "shin", "foot",
    "olives", "cruet", "leaves", "honeyJar", "bowlFront", "oilFront", "oatsBowl", "combFront"];
  const LATE_SET = ["plateTop", "topBody", "topHead", "oilDisk", "swirl", "oatsLayer", "dipper", "spoon", "spoonFull", "waxChunk", "oatFlake",
    "plateTopWash", "batter", "paddle", "batterFront", "moldTray", "moldFillOval", "moldFillRect", "barSide", "ovalSide", "bandStrip"];
  const ALL = FRONT_SET.concat(LATE_SET);
  const sets = {};       // style -> { name: canvas }
  const baking = {};     // style -> promise
  let p5i = null, bakeScale = 1, p5el = null, job = null;

  const seedOf = (name) => { let h = 7; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 100000; return h; };
  const pickScale = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    const base = w >= h ? Math.max(w / 1600, h / 900) : w / 680;
    return clamp(base * dpr * 1.1, 0.6, w < 768 ? 1.25 : 1.6);
  };
  const initP5 = () => new Promise((resolve, reject) => {
    if (!window.p5 || !window.brush) { reject(new Error("p5 or p5.brush missing")); return; }
    bakeScale = pickScale();
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1";
    document.body.appendChild(host);
    new window.p5((p) => {
      window.brush.instance(p);
      p.setup = () => {
        const r = p.createCanvas(Math.ceil(1600 * bakeScale), Math.ceil(900 * bakeScale), p.WEBGL);
        p5el = (r && (r.elt || r.canvas)) || host.querySelector("canvas");
        p.pixelDensity(1);
        p.angleMode(p.DEGREES);
        window.brush.scaleBrushes(1.5 * bakeScale);
        p.noLoop();
        p5i = p;
        // p5 turns off touch scrolling on every canvas after setup; give ours back to the page
        setTimeout(() => document.querySelectorAll(".sketch-canvas, .hero-canvas, .story-canvas").forEach((c) => { c.style.touchAction = "pan-y pinch-zoom"; }), 0);
        resolve();
      };
      // brush fills dry at the end of p5's draw, so every sprite is painted inside a redraw
      p.draw = () => { if (job) { const j = job; job = null; j(); } };
    }, host);
  });
  // one p5 canvas is shared, so sprites are painted strictly one after another
  let chain = Promise.resolve();
  const bakeOne = (name, style) => (chain = chain.then(() => bakeNow(name, style)));
  const bakeNow = async (name, style) => {
    const p = p5i, d = SP[name], s = bakeScale * (d.res || 1);
    job = () => paintOne(p, name, style, d, s);
    await p.redraw();
    const c = document.createElement("canvas");
    c.width = Math.ceil(d.w * s); c.height = Math.ceil(d.h * s);
    c.getContext("2d").drawImage(p5el, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
    return c;
  };
  const paintOne = (p, name, style, d, s) => {
    ART.setStyle(style);
    p.push();
    p.background(d.opaque ? ART.STYLES[style].paper : "#FFFFFF");
    p.translate(-p.width / 2, -p.height / 2);
    p.scale(s);
    p.translate(0, d.oy || 0);
    p.randomSeed(seedOf(name));
    p.noiseSeed(seedOf(name));
    ART.P[name](ART.A, d.w, d.h);
    p.pop();
  };
  const nextTask = () => new Promise((r) => setTimeout(r, 0));
  let p5ready = null;
  const bake = (style, onProgress) => {
    if (baking[style]) return baking[style];
    baking[style] = (async () => {
      p5ready = p5ready || initP5();
      await p5ready;
      const set = sets[style] || (sets[style] = {});
      for (let i = 0; i < ALL.length; i++) {
        const n = ALL[i];
        if (!set[n]) set[n] = await bakeOne(n, style);
        if (onProgress) onProgress((i + 1) / ALL.length, i + 1 === FRONT_SET.length);
        await nextTask();
      }
      return set;
    })();
    return baking[style];
  };

  /* =========================================================
     Drawing helpers (2D canvas, stage units)
     ========================================================= */
  let shown = null;      // style currently on screen
  const silCache = {};
  const silPath = (name) => {
    if (name in silCache) return silCache[name];
    const f = ART.SIL[name];
    let path = null;
    if (f) {
      const d = SP[name];
      path = new Path2D();
      for (const poly of f()) {
        poly.forEach(([x, y], i) => (i ? path.lineTo(x - d.px, y - d.py) : path.moveTo(x - d.px, y - d.py)));
        path.closePath();
      }
    }
    return (silCache[name] = path);
  };
  const paperOf = () => ART.STYLES[shown || "pencil"].paper;
  // draw a sprite with its pivot at (x, y); multiply lets pigment sit on the paper like real media
  const spr = (ctx, name, x, y, o = {}) => {
    const set = sets[shown];
    const img = set && set[name];
    if (!img) return;
    const a = o.a == null ? 1 : o.a;
    if (a <= 0.004) return;
    const d = SP[name];
    ctx.save();
    ctx.translate(x, y);
    if (o.r) ctx.rotate(o.r);
    const sx = (o.sx == null ? (o.s == null ? 1 : o.s) : o.sx) * (o.flip ? -1 : 1);
    const sy = o.sy == null ? (o.s == null ? 1 : o.s) : o.sy;
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.globalAlpha = a;
    if (!d.opaque) {
      const path = silPath(name);
      if (path && o.sil !== false) { ctx.fillStyle = paperOf(); ctx.fill(path); }
      ctx.globalCompositeOperation = "multiply";
    }
    ctx.drawImage(img, -d.px, -d.py - (d.oy || 0), d.w, d.h);
    ctx.restore();
  };

  // live strokes (pours, drips) drawn in the same medium as the baked art
  const jit = (i, seed) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
  const INK = {
    honey: { pencil: "#3A3A3A", watercolor: "#D08A1A", charcoal: "#1E1C1A" },
    oil: { pencil: "#444444", watercolor: "#C2A23A", charcoal: "#24211E" },
    batter: { pencil: "#555555", watercolor: "#CDAE74", charcoal: "#3A3632" },
  };
  const stream = (ctx, pts, kind, width = 6, seed = 1) => {
    const style = shown || "pencil";
    const col = INK[kind][style];
    const path = (off, sj) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const jx = jit(i, seed + sj) * (style === "charcoal" ? 2.4 : 0.8);
        i ? ctx.lineTo(x + off + jx, y) : ctx.moveTo(x + off + jx, y);
      });
    };
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.globalCompositeOperation = "multiply";
    if (style === "watercolor") {
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = width; path(0, 0); ctx.stroke();
      ctx.globalAlpha = 0.35; ctx.lineWidth = width * 0.45; path(width * 0.2, 3); ctx.stroke();
      ctx.strokeStyle = "#4A3826"; ctx.globalAlpha = 0.5; ctx.lineWidth = 0.7; path(-width / 2, 5); ctx.stroke(); path(width / 2, 7); ctx.stroke();
    } else if (style === "pencil") {
      ctx.strokeStyle = col; ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.85; path(-width / 2, 0); ctx.stroke(); path(width / 2, 2); ctx.stroke();
      ctx.globalAlpha = 0.3; ctx.lineWidth = 0.7;
      for (let j = 1; j < 3; j++) { path(-width / 2 + (j * width) / 3, 4 + j); ctx.stroke(); }
    } else {
      ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.lineWidth = width * 0.8; path(0, 0); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.lineWidth = 1.6; path(-width / 2, 2); ctx.stroke(); path(width / 2, 4); ctx.stroke();
    }
    ctx.restore();
  };
  const curve = (x0, y0, cx, cy, x1, y1, n = 18) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  });

  /* ---------- Two bone IK: shoulder → elbow → hand. sign picks which way the elbow points ---------- */
  const ik = (sx, sy, tx, ty, L1, L2, sign) => {
    let dx = tx - sx, dy = ty - sy;
    let d = Math.hypot(dx, dy);
    // a hand that is close to the shoulder in the picture is reaching toward the camera:
    // shorten the arm (foreshortening) instead of folding the elbow out sideways
    const f = clamp(d / ((L1 + L2) * 0.9), 0.62, 1);
    L1 *= f; L2 *= f;
    const max = L1 + L2 - 0.5;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    d = Math.max(d, Math.abs(L1 - L2) + 8);
    const base = Math.atan2(dy, dx);
    const A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const t1 = base + sign * A;
    const ex = sx + L1 * Math.cos(t1), ey = sy + L1 * Math.sin(t1);
    const hx = sx + dx, hy = sy + dy;
    const t2 = Math.atan2(hy - ey, hx - ex);
    return { a1: t1 - Math.PI / 2, a2: t2 - Math.PI / 2, ex, ey, hx, hy, f };
  };
  const dir = (a, L) => [-Math.sin(a) * L, Math.cos(a) * L];

  /* =========================================================
     Front view
     ========================================================= */
  const drawFront = (ctx, k, time, still) => {
    const calm = reduce() || still;
    const breath = calm ? 0 : Math.sin(time * TAU / 4.2);
    spr(ctx, "plateFront", 0, 0);

    // walk amount comes from how fast the hips travel, so steps ease in and out on their own
    const x = track(ART_X, k);
    const v = Math.abs(track(ART_X, k + 0.01) - track(ART_X, k - 0.01)) / 0.02;
    const w = calm ? 0 : clamp(v / 900);
    const w2 = clamp(w * 3);
    const phi = (TAU * x) / STRIDE;
    const bob = (w * (2.5 - 5 * Math.abs(Math.cos(phi)))) * S + breath * 0.6;
    const hipY = HIP_Y + bob;
    const tilt = w * 0.035 + w * 0.018 * Math.sin(2 * phi);
    const P = (lx, ly) => [x + S * (lx * Math.cos(tilt) - ly * Math.sin(tilt)), hipY + S * (lx * Math.sin(tilt) + ly * Math.cos(tilt))];

    // legs
    const legs = [0, 1].map((i) => {
      const psi = phi + i * Math.PI;
      const side = i ? 1 : -1;
      const a = -w * 0.42 * Math.sin(psi) - side * 0.035 * (1 - w);
      const bend = w * (0.06 + 0.95 * Math.pow(Math.max(0, Math.cos(psi)), 2));
      const a2 = a + bend;
      const hip = [x + side * 22 * S, hipY];
      const knee = [hip[0] + dir(a, 92 * S)[0], hip[1] + dir(a, 92 * S)[1]];
      const ank = [knee[0] + dir(a2, 92 * S)[0], knee[1] + dir(a2, 92 * S)[1]];
      return { hip, knee, ank, a, a2, i };
    });
    // the leg swinging forward is drawn in front
    const order = Math.cos(phi) > 0 ? [1, 0] : [0, 1];
    for (const i of order) {
      const L = legs[i];
      spr(ctx, "thigh", L.hip[0], L.hip[1], { r: L.a, s: S });
      spr(ctx, "shin", L.knee[0], L.knee[1], { r: L.a2, s: S });
      const fsx = i === 0 ? lerp(-0.6, 1, w2) : lerp(0.6, 1, w2);
      spr(ctx, "foot", L.ank[0], L.ank[1], { r: clamp(L.a2 * 0.6, -0.4, 0.5) * w2, sx: fsx * S, sy: S });
    }

    // arms: hand targets either swing (walking) or follow the task track
    const engage = calm && k < 0.95 ? 1 : track(ENGAGE, k);
    const shoulders = [P(-60, -194 - breath * 1.6), P(60, -194 - breath * 1.6)];
    const bowlT = track(BOWL, k);
    const bowlOn = k > 8.85 && k < 9.8;
    const rot = (lx, ly, b) => [b[0] + lx * Math.cos(b[2]) - ly * Math.sin(b[2]), b[1] + lx * Math.sin(b[2]) + ly * Math.cos(b[2])];
    const arms = [0, 1].map((i) => {
      const side = i ? 1 : -1;
      const psi = phi + i * Math.PI;
      const sh = shoulders[i];
      const u = -side * 0.12 + w * 0.35 * Math.sin(psi);
      const b = 0.18 + 0.25 * w * Math.max(0, -Math.sin(psi));
      const fk = [sh[0] + dir(u, UL * S)[0] + dir(u - side * b, FL * S)[0], sh[1] + dir(u, UL * S)[1] + dir(u - side * b, FL * S)[1]];
      let task;
      if (bowlOn) task = rot(i ? 88 : -88, 4, bowlT);
      else if (k >= 9.8) task = i ? REST_END[0][2] : REST_END[0][1];
      else task = track(i ? HR : HL, k);
      if (!bowlOn && k > 8.6 && k < 8.85) { const t = ramp(k, 8.6, 8.85); const tgt = rot(i ? 88 : -88, 4, bowlT); task = [lerp(task[0], tgt[0], t), lerp(task[1], tgt[1], t) - 14 * Math.sin(Math.PI * t)]; }
      if (k >= 9.8 && k < 9.95) { const t = ramp(k, 9.8, 9.95); const from = rot(i ? 88 : -88, 4, track(BOWL, 9.8)); task = [lerp(from[0], task[0], t), lerp(from[1], task[1], t)]; }
      const tgt = [lerp(fk[0], task[0], engage), lerp(fk[1], task[1], engage)];
      const sol = ik(sh[0], sh[1], tgt[0], tgt[1], UL * S, FL * S, side < 0 ? 1 : -1);
      sol.sh = sh;
      sol.behind = engage < 0.5 && sol.hy > 578;
      return sol;
    });
    const drawArm = (A) => { spr(ctx, "upperArm", A.sh[0], A.sh[1], { r: A.a1, sx: S, sy: S * A.f }); spr(ctx, "forearm", A.ex, A.ey, { r: A.a2, sx: S, sy: S * A.f }); };

    // torso and head
    arms.forEach((A) => { if (A.behind) drawArm(A); });
    spr(ctx, "torso", x, hipY, { r: tilt, s: S, sy: S * (1 + breath * 0.008) });
    const neck = P(0, -214 - breath * 1.6);
    const turn = track(HEAD, k);
    const nod = (calm ? 0 : Math.sin(time * TAU / 6.5) * 0.015) - w * 0.02 * Math.cos(2 * phi);
    const at = Math.abs(turn);
    spr(ctx, "head", neck[0], neck[1], { r: tilt + nod, s: S, a: 1 - clamp((at - 0.15) / 0.5) });
    spr(ctx, "head3q", neck[0], neck[1], { r: tilt + nod, s: S, flip: turn < 0, a: clamp((at - 0.15) / 0.5) });

    // table, then what sits on it
    spr(ctx, "table", 250, 552);
    const stations = k < 5.5;
    if (stations) {
      spr(ctx, "olives", ...AT.olives);
      spr(ctx, "leaves", ...AT.leaves);
      spr(ctx, "honeyJar", ...AT.jar);
      spr(ctx, "oatsBowl", ...AT.oats);
      spr(ctx, "combFront", ...AT.comb);
    } else {
      spr(ctx, "leaves", ...AT.leaves, { a: 1 - ramp(k, 9.6, 9.9) });
      // one tray: oval cavities fill first, then the rectangular ones
      const tray = fade(k, 8.95, 11, 0.12) * (1 - ramp(k, 9.6, 9.76));
      spr(ctx, "moldTray", ...AT.molds, { a: tray });
      spr(ctx, "moldFillOval", ...AT.molds, { a: tray * ramp(k, 9.22, 9.34) });
      spr(ctx, "moldFillRect", ...AT.molds, { a: tray * ramp(k, 9.45, 9.56) });
      // bars come out of the mould and are stacked by hand, one at a time
      const stacks = [["barSide", AT.rect, 15, 0], ["ovalSide", AT.oval, 11, 0.03]];
      let topJx = 0;
      for (const [name, base, step, delay] of stacks) {
        for (let i = 0; i < 5; i++) {
          const t0 = 9.66 + delay + i * 0.06;
          const t = ramp(k, t0, t0 + 0.1);
          if (t <= 0) continue;
          const jx = jit(i, name.length) * 4;
          if (name === "barSide" && i === 4) topJx = jx;
          spr(ctx, name, base[0] + jx, base[1] - i * step - 26 * (1 - t), { a: clamp(t * 3), r: jit(i, 7) * 0.03 });
        }
      }
      // kraft band with the DEH mark wraps the stack of full bars
      const band = ramp(k, 10.3, 10.75);
      if (band > 0) {
        const bxp = AT.rect[0] + topJx * 0.5, byp = AT.rect[1] + 1 - 30 * (1 - band);
        const ba = clamp((k - 10.3) / 0.12);
        spr(ctx, "bandStrip", bxp, byp, { a: ba });
        ctx.save();
        ctx.globalAlpha = ba;
        ctx.translate(bxp, byp - 42);
        ctx.rotate(-Math.PI / 2);
        ctx.font = "600 10px Geist, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = { pencil: "#1D1D1B", watercolor: "#3E2E1E", charcoal: "#141210" }[shown || "pencil"];
        ctx.fillText("DEH", 0, 0.5);
        ctx.restore();
      }
    }
    // bowl and what is in it
    const bowl = k > 8.85 ? bowlT : [AT.bowl[0], AT.bowl[1], 0];
    spr(ctx, "bowlFront", bowl[0], bowl[1], { r: bowl[2], s: BS });
    if (stations) {
      const oil = ramp(k, 2.1, 2.45);
      spr(ctx, "oilFront", bowl[0], bowl[1] + 3, { a: clamp(oil * 4), sx: BS * (0.35 + 0.65 * oil), sy: BS * (0.5 + 0.5 * oil) });
    } else {
      const bp = rot(0, 3, bowl);
      spr(ctx, "batterFront", bp[0], bp[1], { r: bowl[2], s: BS, a: 1 - ramp(k, 9.2, 9.55) * 0.7 });
    }

    // olive oil: picked up, carried in an arc and tipped over the bowl
    const hand = arms[0];
    const holding = k > 1.5 && k < 5.5;
    const cr = holding ? track(CRUET_R, k) : 0;
    if (stations) spr(ctx, "cruet", holding ? hand.hx : AT.cruet[0], holding ? hand.hy - 2 : AT.cruet[1], { r: cr });
    const pour = stations ? clamp((cr - 1.45) / 0.3) : 0;
    if (pour > 0.01) {
      const sx0 = hand.hx + 80 * Math.sin(cr), sy0 = hand.hy - 2 - 80 * Math.cos(cr);
      const wob = calm ? 0 : Math.sin(time * 9) * 1.5;
      const endY = lerp(sy0, 547, clamp(pour * 1.5));
      stream(ctx, curve(sx0, sy0, sx0 + 16 + wob, sy0 + 8, 796 + wob, endY), "oil", 4.2 * pour, 3);
    }
    // batter: poured from the bowl lip into the oval, then the rectangular mold
    if (!stations && bowlOn) {
      const tip = clamp(-bowl[2] / 0.5);
      const flow = tip > 0.7 ? fade(k, 9.22, 9.53, 0.04) : 0;
      if (flow > 0.01) {
        const lip = rot(-100, 2, bowl);
        const ex = lip[0] + 26, ey = lerp(lip[1], 560, clamp(flow * 1.4));
        stream(ctx, curve(lip[0], lip[1], lip[0] - 8, lip[1] + 30, ex, ey), "batter", 9 * flow, 5);
      }
    }
    arms.forEach((A) => { if (!A.behind) drawArm(A); });
  };

  /* =========================================================
     High angle view
     ========================================================= */
  const drawTop = (ctx, k, time, still) => {
    const calm = reduce() || still;
    const set = sets[shown];
    if (!set || !set.plateTop) return false;
    spr(ctx, "plateTop", 0, 0);
    // honey wash: the table floods with colour from the top, with a soft ragged edge
    const wash = ramp(k, 5.3, 6.0);
    if (wash > 0.001) {
      const edge = -60 + 1020 * wash;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let xx = 0; xx <= 1600; xx += 40) ctx.lineTo(xx, edge + 18 * Math.sin(xx / 90 + 2) + 10 * Math.sin(xx / 37));
      ctx.lineTo(1600, 0);
      ctx.closePath();
      ctx.clip();
      spr(ctx, "plateTopWash", 0, 0);
      ctx.restore();
    }
    const [bx0, by0] = TOP.bowl;
    // stirring: eased in and out, three slow turns
    let stirA = 0;
    if (k >= STIR_FROM) stirA = TAU * 3 * mj(clamp((k - STIR_FROM) / (STIR_TO - STIR_FROM)));
    const stirring = k > STIR_FROM && k < STIR_TO;

    // bowl contents
    const melt = ramp(k, 7.3, 7.9);
    spr(ctx, "oilDisk", bx0, by0, { a: 1 - ramp(k, 7.5, 7.95) });
    spr(ctx, "swirl", bx0, by0, { r: stirA * 0.6 + 0.4, a: ramp(k, 4.0, 4.35) * (1 - melt) });
    spr(ctx, "oatsLayer", bx0, by0, { r: stirA * 0.6, a: ramp(k, 5.25, 5.45) * (1 - melt) });
    spr(ctx, "batter", bx0, by0, { r: stirA * 0.2, a: ramp(k, 7.2, 7.9) });

    // body and shoulders
    let [bx, by] = track(TB, k);
    if (stirring && !calm) { bx += 10 * Math.cos(stirA); by += 6 * Math.sin(stirA); }
    if (!calm) by += Math.sin(time * TAU / 4.2) * 1.5;
    const sL = [bx - 128, by - 20], sR = [bx + 128, by - 20];

    let hl = track(THL, k), hr = track(THR, k);
    if (k > 3.95 && k < 4.35 && !calm) { const a = (k - 3.95) * 40; hl = [hl[0] + 16 * Math.cos(a), hl[1] + 12 * Math.sin(a)]; }
    if (k >= 6.6 && k <= STIR_TO) hr = [bx0 + 62 * Math.cos(stirA), by0 + 54 * Math.sin(stirA)];
    else if (k > STIR_TO) { const t = ramp(k, STIR_TO, 8.3); hr = [lerp(bx0 + 62, 950, t), lerp(by0, 330, t) - 30 * Math.sin(Math.PI * t)]; }
    const L1 = UL * TA, L2 = FL * TA;
    const armL = ik(sL[0], sL[1], hl[0], hl[1], L1, L2, 1);
    const armR = ik(sR[0], sR[1], hr[0], hr[1], L1, L2, -1);

    // tools at rest
    const dipHeld = k > 3.3 && k < 4.62;
    const spoonHeld = k > 4.8 && k < 5.62;
    const waxHeld = k > 5.85 && k < 6.2;
    const padHeld = k > 6.45 && k < 8.05;
    if (!dipHeld) spr(ctx, "dipper", TOP.dipper[0], TOP.dipper[1], { r: TOP.dipper[2] });
    if (!spoonHeld) spr(ctx, "spoon", TOP.spoon[0], TOP.spoon[1], { r: TOP.spoon[2] });
    if (k < 5.85) spr(ctx, "waxChunk", TOP.wax[0], TOP.wax[1]);
    // wax drops into the bowl and melts away
    if (k >= 6.2) {
      const drop = ramp(k, 6.2, 6.28);
      const gone = ramp(k, 6.7, 7.15);
      spr(ctx, "waxChunk", lerp(armL.hx, 738, drop), lerp(armL.hy, 506, drop), { s: (1 - 0.18 * drop) * (1 - 0.5 * gone), a: 1 - gone, r: 0.3 * drop + stirA * 0.3 });
    }
    if (!padHeld && k < 6.45) spr(ctx, "paddle", TOP.paddle[0], TOP.paddle[1], { r: TOP.paddle[2] });
    if (k >= 8.05) spr(ctx, "paddle", 868, 528, { r: Math.atan2(-(by0 - 528), bx0 - 868) - Math.PI / 2 + 0.6, sy: 0.75 });

    // held tools (the hand is drawn over them afterwards)
    if (dipHeld) {
      const r = track(D_R, k), sy = track(D_SY, k);
      spr(ctx, "dipper", armL.hx, armL.hy, { r, sy });
      const drip = fade(k, 3.92, 4.33, 0.05);
      if (drip > 0.01) {
        const hx = armL.hx - Math.sin(r) * 128 * sy, hy = armL.hy + Math.cos(r) * 128 * sy;
        const wob = calm ? 0 : Math.sin(time * 6) * 3;
        stream(ctx, curve(hx, hy, hx + 30 + wob, hy + 40, bx0 - 30 + wob, by0 - 10), "honey", 5 * drip, 9);
      }
    }
    if (spoonHeld) {
      const full = k > 4.93 && k < 5.22;
      spr(ctx, full ? "spoonFull" : "spoon", armR.hx, armR.hy, { r: track(SPN_R, k), sy: k > 5.15 && k < 5.35 ? 0.8 : 1 });
    }
    // rolled oats tumble out of the spoon, spreading as they fall into the bowl
    if (k > 5.2 && k < 5.5) {
      const r = track(SPN_R, k);
      const hx = armR.hx - Math.sin(r) * 108, hy = armR.hy + Math.cos(r) * 108;
      for (let j = 0; j < 18; j++) {
        const t0 = 5.2 + j * 0.007;
        const t = clamp((k - t0) / 0.09);
        if (t <= 0 || t >= 1) continue;
        const ex = bx0 + jit(j, 2) * 140, ey = by0 + jit(j, 5) * 110;
        spr(ctx, "oatFlake", lerp(hx + jit(j, 8) * 20, ex, t * t), lerp(hy + jit(j, 11) * 14, ey, t * t), { s: 1.4 - 0.5 * t, r: j + t * 4, a: 1 - clamp((t - 0.8) / 0.2) });
      }
    }
    if (waxHeld) spr(ctx, "waxChunk", armL.hx, armL.hy + 6, { r: 0.15 });
    if (padHeld) {
      const ang = Math.atan2(by0 - armR.hy, bx0 - armR.hx);
      const lift = k < 6.6 ? 1 - ramp(k, 6.5, 6.6) * 0.3 : k > STIR_TO ? 0.7 + 0.3 * ramp(k, STIR_TO, 8.05) : 0.7;
      spr(ctx, "paddle", armR.hx, armR.hy, { r: k < 6.5 ? TOP.paddle[2] : ang - Math.PI / 2, sy: lift });
    }

    // arms, then the body leaning over the table (closest to the camera)
    spr(ctx, "topBody", bx, by);
    spr(ctx, "upperArm", sL[0], sL[1], { r: armL.a1, sx: TA, sy: TA * armL.f });
    spr(ctx, "forearm", armL.ex, armL.ey, { r: armL.a2, sx: TA, sy: TA * armL.f });
    spr(ctx, "upperArm", sR[0], sR[1], { r: armR.a1, sx: TA, sy: TA * armR.f });
    spr(ctx, "forearm", armR.ex, armR.ey, { r: armR.a2, sx: TA, sy: TA * armR.f });
    spr(ctx, "topHead", bx + (hl[0] + hr[0] - 1600) * 0.03, by + 34, { r: (hr[0] - hl[0] - 300) * 0.0006 });
    return true;
  };

  /* =========================================================
     Camera
     ========================================================= */
  const stageCam = (cw, ch, k, view) => {
    // returns scale and offset that map stage units to canvas pixels
    const land = cw >= ch * 0.95;
    let s, cx, cy;
    if (land) {
      s = Math.max(cw / 1600, ch / 900);
      cx = 800; cy = 450;
    } else {
      // portrait screens: fit the whole scene to the screen width, nothing runs off the sides.
      // The table (x 250 to 1350) fills the width in front view, the whole tabletop in the high view,
      // and the picture sits in the upper part of the screen, above the cards.
      if (view === "front") {
        s = cw / 1180;
        cx = 800; cy = 560 + (0.12 * ch) / s;
      } else {
        s = cw / 1420;
        cx = 800; cy = 530 + (0.14 * ch) / s;
      }
    }
    return { s, cx, cy };
  };
  const paint = (ctx, cw, ch, k, time, opts = {}) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = paperOf();
    ctx.fillRect(0, 0, cw, ch);
    if (!sets[shown]) return;
    if (opts.hero) {
      const s = cw / 940;
      ctx.setTransform(s, 0, 0, s, -330 * s, -262 * s);
      drawFront(ctx, k, time, opts.still);
      return;
    }
    const calm = reduce();
    const rise = ramp(k, 2.35, 2.95), sweep = ramp(k, 8.35, 8.95);
    const frontO = k < 5.5 ? 1 - rise : sweep;
    const topReady = sets[shown].plateTop;
    const views = [];
    if (frontO > 0.001 || !topReady) views.push(["front", topReady ? frontO : 1]);
    if (frontO < 0.999 && topReady) views.push(["top", 1 - frontO]);
    for (const [view, alpha] of views) {
      const cam = stageCam(cw, ch, k, view);
      let z = 1, dy = 0, zx = 800, zy = 520;
      if (!calm) {
        if (view === "front") {
          z = 1 + 0.14 * (1 - frontO); dy = -70 * (1 - frontO);
          const zoom = ramp(k, 9.7, 10.15);
          if (zoom > 0 && cw >= ch * 0.95) { z *= 1 + 0.5 * zoom; zx = lerp(800, 600, zoom); zy = lerp(520, 545, zoom); }
        } else { z = 0.9 + 0.1 * (1 - frontO); dy = 60 * frontO; }
      }
      const target = alpha < 0.999 ? buf(view, cw, ch) : ctx;
      if (target !== ctx) { target.setTransform(1, 0, 0, 1, 0, 0); target.globalCompositeOperation = "source-over"; target.globalAlpha = 1; target.fillStyle = paperOf(); target.fillRect(0, 0, cw, ch); }
      const s = cam.s * z;
      // zoom around (zx, zy) while keeping the camera centre
      const ox = cw / 2 - (cam.cx + (zx - cam.cx) * (1 - 1 / z)) * s;
      const oy = ch / 2 - (cam.cy + (zy - cam.cy) * (1 - 1 / z)) * s + dy * cam.s;
      target.setTransform(s, 0, 0, s, ox, oy);
      if (view === "front") drawFront(target, k, time, false); else drawTop(target, k, time, false);
      if (target !== ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = alpha;
        ctx.drawImage(target.canvas, 0, 0);
        ctx.globalAlpha = 1;
      }
    }
  };
  const bufs = {};
  const buf = (name, w, h) => {
    let b = bufs[name];
    if (!b) { const c = document.createElement("canvas"); b = bufs[name] = c.getContext("2d"); }
    if (b.canvas.width !== w || b.canvas.height !== h) { b.canvas.width = w; b.canvas.height = h; }
    return b;
  };

  /* =========================================================
     Page wiring: style switch, overlay cards, loop
     ========================================================= */
  const canvas = $(".sketch-canvas", story);
  const ctx = canvas.getContext("2d");
  const hctx = heroCanvas ? heroCanvas.getContext("2d") : null;
  const cards = $$(".story-card", story);
  const chapters = $$(".chapter", story);
  const caption = $("[data-story-caption]", story);
  const progressBar = $(".story-progress", story);
  const cureDay = $("[data-cure-day]", story);
  const cureBar = $("[data-cure-bar]", story);
  const statusEl = $(".sketch-status", story);
  const statusText = $("[data-sketch-status]", story);
  const styleBtns = $$("[data-style-set]");
  const styleNames = $$("[data-style-name]");
  const STORE = "deh-sketch-style";

  const sizeCanvas = (c) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h];
  };

  const VERB = { pencil: "Sharpening the pencil", watercolor: "Wetting the paper", charcoal: "Picking up the charcoal" };
  let wanted = "pencil";
  try { wanted = localStorage.getItem(STORE) || "pencil"; } catch (e) { /* storage blocked */ }
  if (!ART.STYLES[wanted]) wanted = "pencil";
  let fadeFrom = null, fadeStart = 0;
  const reflect = (style) => {
    document.documentElement.dataset.style = style;
    styleBtns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.styleSet === style)));
    styleNames.forEach((n) => { n.textContent = ART.STYLES[style].label; });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#F3EDE2");
  };
  const setStyle = (style) => {
    wanted = style;
    try { localStorage.setItem(STORE, style); } catch (e) { /* storage blocked */ }
    reflect(style);
    statusEl.hidden = false;
    statusText.textContent = VERB[style];
    bake(style, (f, frontDone) => {
      if (wanted !== style) return;
      statusText.textContent = `${VERB[style]} · ${Math.round(f * 100)}%`;
      if (frontDone && shown !== style) show(style);
    }).then(() => {
      if (wanted !== style) return;
      show(style);
      statusEl.hidden = true;
      // warm up the other styles quietly so switching later is instant
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
      Object.keys(ART.STYLES).forEach((s) => { if (!baking[s]) idle(() => bake(s)); });
    }).catch(() => {
      statusText.textContent = "Sketch could not load. Check your connection.";
    });
  };
  const show = (style) => {
    if (shown === style) return;
    if (shown && canvas.width && !reduce()) {
      fadeFrom = fadeFrom || document.createElement("canvas");
      fadeFrom.width = canvas.width; fadeFrom.height = canvas.height;
      fadeFrom.getContext("2d").drawImage(canvas, 0, 0);
      fadeStart = performance.now();
    }
    shown = style;
    requestTick();
  };
  styleBtns.forEach((b) => {
    b.addEventListener("click", () => setStyle(b.dataset.styleSet));
    b.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const group = $$("[data-style-set]", b.parentElement);
      const i = group.indexOf(b);
      const n = group[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : group.length - 1)) % group.length];
      n.focus(); setStyle(n.dataset.styleSet);
    });
  });

  const renderOverlay = (k) => {
    cards.forEach((c) => {
      const o = Math.min(clamp((k - (+c.dataset.at - 0.3)) / 0.3), clamp((+c.dataset.until + 0.3 - k) / 0.3));
      c.style.opacity = o.toFixed(3);
      const shift = reduce() ? 0 : (1 - o) * 24;
      const intro = c.classList.contains("side-intro");
      const base = intro || narrow() ? "translateX(-50%) " : "translateY(-50%) ";
      c.style.transform = `${base}translateY(${shift.toFixed(1)}px)`;
      c.classList.toggle("is-active", o > 0.6);
      if (o > 0.6) c.removeAttribute("inert"); else c.setAttribute("inert", "");
    });
    const chapter = k < 2.5 ? 0 : k < 5.5 ? 1 : k < 8.5 ? 2 : 3;
    chapters.forEach((c, i) => c.classList.toggle("is-current", i === chapter));
    const cure = clamp((k - 9.65) / 0.9);
    cureDay.textContent = "Day " + Math.round(cure * 14);
    cureBar.style.transform = `scaleX(${cure.toFixed(3)})`;
    const ci = Math.min(CLIPS.length - 1, Math.floor(k));
    const c = CLIPS[ci];
    caption.textContent = `Clip ${ci + 1} · ${c.from} to ${c.to} · ${c.label}`;
  };

  /* ---------- Frames mode (real image sequences) ---------- */
  let frames = null;
  if (CFG.enabled) {
    story.classList.add("has-frames");
    const base = isMobile() ? "assets/frames/mobile/" : "assets/frames/desktop/";
    frames = CLIPS.map((c) => new Array(c.count));
    const load = (ci, fi) => new Promise((res) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => { frames[ci][fi] = img; requestTick(); res(); };
      img.onerror = res;
      img.src = `${base}${CLIPS[ci].id}/${String(fi + 1).padStart(CFG.digits, "0")}.${CFG.ext}`;
    });
    (async () => {
      const at = Math.floor(locate().k);
      const order = CLIPS.map((_, i) => i).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
      for (const ci of order) for (let fi = 0; fi < CLIPS[ci].count; fi += 6) {
        await Promise.all(Array.from({ length: Math.min(6, CLIPS[ci].count - fi) }, (_, j) => load(ci, fi + j)));
      }
    })();
  }
  const nearest = (list, i) => { for (let d = 0; d < list.length; d++) { if (list[i - d]) return list[i - d]; if (list[i + d]) return list[i + d]; } return null; };
  const renderFrames = (k) => {
    const [w, h] = sizeCanvas(canvas);
    const ci = Math.min(CLIPS.length - 1, Math.floor(k)), t = Math.min(1, k - ci);
    const count = CLIPS[ci].count, f = t * (count - 1);
    const cover = (img, a) => { const s = Math.max(w / img.width, h / img.height); ctx.globalAlpha = a; ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s); ctx.globalAlpha = 1; };
    const img = nearest(frames[ci], Math.round(f));
    if (!img) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    cover(img, 1);
    const ov = CFG.overlap || 0;
    if (ov && ci < CLIPS.length - 1 && f > count - 1 - ov) {
      const a = (f - (count - 1 - ov)) / ov;
      const next = nearest(frames[ci + 1], Math.round(a * ov));
      if (next) cover(next, mj(clamp(a)));
    }
  };

  /* ---------- Loop: the drawn k eases toward the scrolled k, so motion never jumps ---------- */
  let storyOn = false, heroOn = false, ticking = false, kNow = null, last = 0;
  const loop = (now) => {
    ticking = false;
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    const time = now / 1000;
    let busy = false;
    if (storyOn) {
      const pos = locate();
      kNow = kNow == null || reduce() ? pos.k : kNow + (pos.k - kNow) * (1 - Math.exp(-dt / 0.11));
      if (Math.abs(pos.k - kNow) < 0.0004) kNow = pos.k;
      progressBar.style.transform = `scaleX(${pos.p.toFixed(4)})`;
      if (frames) renderFrames(kNow);
      else {
        const [w, h] = sizeCanvas(canvas);
        paint(ctx, w, h, kNow, time);
        if (fadeFrom) {
          const t = clamp((now - fadeStart) / 500);
          if (t < 1) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - mj(t); ctx.drawImage(fadeFrom, 0, 0, w, h); ctx.globalAlpha = 1; busy = true; }
          else fadeFrom = null;
        }
      }
      renderOverlay(kNow);
      busy = busy || !reduce() || Math.abs(pos.k - kNow) > 0;
    }
    if (heroOn && hctx) {
      const [w, h] = sizeCanvas(heroCanvas);
      paint(hctx, w, h, 1.05, time, { hero: true, still: reduce() });
      busy = busy || !reduce();
    }
    if (busy) requestTick();
  };
  function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(loop); } }
  new IntersectionObserver(([e]) => { storyOn = e.isIntersecting; if (storyOn) requestTick(); }).observe(story);
  if (heroCanvas) new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; if (heroOn) requestTick(); }).observe(heroCanvas);
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", () => { setHeight(); requestTick(); });
  reduceMQ.addEventListener?.("change", requestTick);

  reflect(wanted);
  if (!frames) {
    const start = () => setStyle(wanted);
    if (window.p5 && window.brush) start(); else window.addEventListener("load", start, { once: true });
  }

  // jump to a keyframe position from the console: DEH_storyGo(5.2)
  window.DEH_storyGo = (k) => {
    let s = 0;
    for (let i = 0; i < Math.floor(k) && i < CLIPS.length; i++) s += CLIPS[i].vh;
    if (k < CLIPS.length) s += (k % 1) * CLIPS[Math.floor(k)].vh; else s = totalVh - (CFG.endHoldVh || 0) / 2;
    const dist = story.offsetHeight - window.innerHeight;
    window.scrollTo({ top: story.offsetTop + (s / totalVh) * dist, behavior: "instant" });
    kNow = null;
  };
  window.DEH_sketch = { sets, bake, setStyle, drawFront, drawTop, paint, get shown() { return shown; } };
})();
