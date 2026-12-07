/* House of Kalapalika : DEH — template 3 art kit
   Everything visual is painted with p5.brush, once per style, into sprites.
   Three styles share the same drawings: pencil, watercolor and charcoal. */
window.DEHArt = (() => {
  "use strict";

  const STYLES = {
    pencil:     { paper: "#FAF8F3", line: "#262626", label: "Pencil" },
    watercolor: { paper: "#FBF7EE", line: "#4A3826", label: "Watercolor" },
    charcoal:   { paper: "#ECE5D7", line: "#1B1917", label: "Charcoal" },
  };
  let style = "pencil";

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const lum = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };

  /* ---------- geometry helpers ---------- */
  const E = (cx, cy, rx, ry, n = 28, rot = 0, wob = 0) => {
    const c = Math.cos(rot), s = Math.sin(rot), out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const w = 1 + wob * Math.sin(a * 3 + rx);
      const x = Math.cos(a) * rx * w, y = Math.sin(a) * ry * w;
      out.push([cx + x * c - y * s, cy + x * s + y * c]);
    }
    return out;
  };
  const RR = (x, y, w, h, r) => {
    const out = [], seg = 5;
    const corner = (cx, cy, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    corner(x + w - r, y + r, -Math.PI / 2); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, Math.PI / 2); corner(x + r, y + r, Math.PI);
    return out;
  };
  // tapered limb outline from (x1,y1) radius r1 to (x2,y2) radius r2
  const CAP = (x1, y1, x2, y2, r1, r2, n = 10) => {
    const a = Math.atan2(y2 - y1, x2 - x1), out = [];
    for (let i = 0; i <= n; i++) { const t = a + Math.PI / 2 + (i / n) * Math.PI; out.push([x1 + Math.cos(t) * r1, y1 + Math.sin(t) * r1]); }
    for (let i = 0; i <= n; i++) { const t = a - Math.PI / 2 + (i / n) * Math.PI; out.push([x2 + Math.cos(t) * r2, y2 + Math.sin(t) * r2]); }
    return out;
  };
  const HEX = (cx, cy, r, rot = 0) => Array.from({ length: 6 }, (_, i) => { const a = rot + (i * Math.PI) / 3; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

  /* ---------- brush wrappers ---------- */
  const poly = (pts, curv = 0.35, closed = true) => {
    brush.beginShape(curv);
    for (const q of pts) brush.vertex(q[0], q[1]);
    brush.endShape(closed);
  };
  const reset = () => { brush.noFill(); brush.noHatch(); brush.noWash(); brush.noStroke(); };

  // interior tone / colour
  const size = (pts) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return Math.max(x1 - x0, y1 - y0); };
  const grey = (t) => { const v = Math.round(lerp(236, 26, t)); const h = v.toString(16).padStart(2, "0"); return "#" + h + h + h; };
  const fill = (pts, color, o = {}) => {
    const k = o.k ?? 1, ang = o.angle ?? 40, curv = o.curv ?? 0.35;
    const small = size(pts) < 12;
    reset();
    if (style === "watercolor") {
      if (small) { brush.wash(color, Math.min(255, 120 + 120 * k)); poly(pts, curv); reset(); return; }
      brush.fill(color, Math.min(255, 60 + 120 * k));
      brush.fillBleed(o.bleed ?? 0.06, "out", null, o.soft ?? 0.35);
      brush.fillTexture(o.tex ?? 0.45, o.ring ?? 0.4, o.scatter ?? true, 0.12);
      poly(pts, curv);
      reset();
      return;
    }
    const t = clamp((1 - lum(color)) * k * (style === "charcoal" ? 1.05 : 1.05));
    if (t < (style === "pencil" ? 0.16 : 0.05)) return;
    if (small && t > 0.55) { brush.wash(grey(t), 230); poly(pts, curv); reset(); return; }
    if (style === "pencil") {
      brush.hatchStyle(t < 0.35 ? "HB" : "2B", "#1E1E1E", 0.4 + 0.45 * t);
      brush.hatch(lerp(10, 2.4, t), ang, { rand: 0.04, gradient: o.grad ?? 0 });
      poly(pts, curv);
      if (t > 0.42) { brush.hatchStyle("HB", "#262626", 0.5); brush.hatch(lerp(10, 3.2, t), ang + 70, { rand: 0.04 }); poly(pts, curv); }
    } else {
      // charcoal: a smudged tone first, then a few firm strokes on top
      brush.wash(grey(t * 0.75), 70 + 150 * t);
      poly(pts, curv);
      reset();
      brush.hatchStyle("charcoal", "#1E1C1A", 0.45 + 0.4 * t);
      brush.hatch(lerp(12, 4, t), ang, { rand: 0.08, gradient: o.grad ?? 0 });
      poly(pts, curv);
    }
    reset();
  };

  // contour line
  const line = (pts, o = {}) => {
    const w = o.w ?? 1, closed = o.closed ?? false, curv = o.curv ?? 0.4, tone = o.tone ?? 1;
    reset();
    if (style === "pencil") brush.set(tone < 0.6 ? "HB" : "2B", tone < 0.6 ? "#4A4A4A" : "#161616", (tone < 0.6 ? 1 : 1.35) * w);
    else if (style === "watercolor") brush.set("pen", tone < 0.6 ? "#7a6450" : "#3E2E1E", (tone < 0.6 ? 0.55 : 0.8) * w);
    else brush.set("charcoal", tone < 0.6 ? "#4a4642" : "#141210", 0.85 * w);
    poly(pts, curv, closed);
    brush.noStroke();
  };

  const shape = (pts, color, o = {}) => {
    if (color) fill(pts, color, o);
    if (o.line !== 0) line(pts, { w: o.line ?? 1, closed: true, curv: o.curv ?? 0.35, tone: o.lineTone ?? 1 });
  };

  // paper-white highlight (lifts tone back to paper)
  const hi = (pts, op = 230) => { reset(); brush.wash("#FFFFFF", op); poly(pts, 0.4); reset(); };
  // flat tint, used for glass and very light washes
  const tint = (pts, color, op = 60) => {
    reset();
    if (style === "watercolor") { brush.wash(color, op); poly(pts, 0.4); }
    reset();
  };

  const A = { E, RR, CAP, HEX, fill, line, shape, hi, tint, lerp, clamp, get style() { return style; } };

  /* =========================================================
     Painters. Each draws in its own local units (origin top-left).
     ========================================================= */
  const C = {
    skin: "#D9A57C", skinDark: "#B9835C", hair: "#5A3B22", cap: "#3F5A3A", capDark: "#2F4630",
    tunic: "#CDB48C", tunicDark: "#A88E66", sash: "#5B6B80", strap: "#6E472B", trouser: "#3B3330",
    wrap: "#8A6E4E", shoe: "#B0804F", basket: "#A77548", basketDark: "#7E552F",
    wood: "#8A5A36", woodLight: "#A9754A", woodDark: "#5E3B22", table: "#7A5236",
    olive: "#5E6B2B", oliveDark: "#3F4A1C", leaf: "#5F6E45", leafLight: "#A9B39A",
    oil: "#C2A23A", oilDeep: "#9C8124", glass: "#DCE4E2",
    honey: "#D08A1A", honeyLight: "#E8B448", wax: "#EBCB6A", waxPale: "#F3E2A8",
    oat: "#E3C48D", oatDark: "#C9A066", soap: "#EADBB8", soapShade: "#D8C49C", band: "#B88A5A",
    ochre: "#C48A3A", ground: "#E6DCC8",
  };

  // scattered rolled-oat flakes inside a region
  const oatFlakes = (cx, cy, rx, ry, n, seedish = 1, size = 1) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 2.399 + seedish) % (Math.PI * 2), r = Math.sqrt((i + 0.5) / n);
      const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
      const w = (7 + ((i * 7) % 5)) * size, h = (4.2 + ((i * 3) % 3) * 0.6) * size;
      const pts = E(x, y, w, h, 12, a * 1.7, 0.12);
      shape(pts, i % 3 ? C.oat : C.oatDark, { k: 0.7, line: 0.55, lineTone: 0.5, curv: 0.6 });
      if (i % 2 === 0) line([[x - w * 0.5, y], [x + w * 0.4, y + h * 0.15]], { w: 0.4, tone: 0.4 });
    }
  };

  const woodGrain = (x, y, w, h, n, tone = 0.45) => {
    for (let i = 1; i < n; i++) {
      const yy = y + (h * i) / n;
      line([[x + 4, yy], [x + w * 0.3, yy + 2], [x + w * 0.62, yy - 1.5], [x + w - 4, yy + 1]], { w: 0.5, tone });
    }
  };

  const P = {};

  /* ----- artisan, front view ----- */
  // deterministic scatter so strokes never change between bakes
  const rnd = (i, seed) => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
  const face = (cx, turn) => {
    // turn: 0 faces the viewer, 1 is a three quarter view toward the viewer's right
    const o = turn * 6, ex = cx + o;
    // neck, only below the jaw so nothing shows through the face
    fill([[cx - 11, 130], [cx + 11, 130], [cx + 12, 166], [cx - 12, 166]], C.skin, { k: 0.6, angle: 0 });
    fill([[cx - 11, 130], [cx + 11, 130], [cx + 9, 142], [cx - 9, 142]], C.skinDark, { k: 0.6, angle: 0 });
    line([[cx - 11, 129], [cx - 12, 164]], { w: 0.8 });
    line([[cx + 11, 129], [cx + 12, 164]], { w: 0.8 });
    line([[cx + 1, 150], [cx + 2, 156]], { w: 0.35, tone: 0.5 });
    // ears with the inner fold
    if (turn < 0.5) {
      shape([[cx - 31, 92], [cx - 37, 90], [cx - 39, 98], [cx - 37, 108], [cx - 32, 111]], C.skin, { k: 0.75, line: 0.7 });
      line([[cx - 33, 95], [cx - 36, 98], [cx - 35, 104], [cx - 33, 106]], { w: 0.4, tone: 0.5 });
    }
    const erx = cx + 32 - turn * 3;
    shape([[erx - 1, 92], [erx + 5, 90], [erx + 7, 98], [erx + 5, 108], [erx, 111]], C.skin, { k: 0.75, line: 0.7 });
    line([[erx + 1, 95], [erx + 4, 98], [erx + 3, 104], [erx + 1, 106]], { w: 0.4, tone: 0.5 });
    // head shape: temples, cheekbones, jaw and chin
    const jaw = [[cx - 31 + o, 78], [cx - 32 + o, 94], [cx - 30 + o, 106], [cx - 27 + o, 116], [cx - 20 + o * 1.2, 125], [cx - 10 + o * 1.4, 132], [cx + o * 1.5, 134.5],
      [cx + 10 + o * 1.4, 132], [cx + 20 + o * 0.6, 125], [cx + 27, 116], [cx + 30, 106], [cx + 32, 94], [cx + 31, 78]];
    shape(jaw, C.skin, { k: 0.6, angle: 120, line: 0.75 });
    // light from the viewer's left: far cheek, temple and under-cap shadow
    fill([[cx + 17, 84], [cx + 31, 84], [cx + 31, 106], [cx + 26, 118], [cx + 16, 127], [cx + 20, 112], [cx + 19, 98]], C.skinDark, { k: 0.5, angle: 110 });
    fill([[cx - 31 + o, 78], [cx + 31, 78], [cx + 30, 85], [cx - 30 + o, 85]], C.skinDark, { k: 0.55, angle: 0 });
    fill(E(ex - 17, 112, 7, 4.5, 14), "#D98C7A", { k: 0.35 });
    fill(E(ex + 16 - turn * 2, 112, 6, 4, 14), "#D98C7A", { k: 0.3 });
    // eye sockets
    fill(E(ex - 13, 97, 9, 4.5, 16), C.skinDark, { k: 0.3, angle: 20 });
    fill(E(ex + 13 - turn * 2, 97, 8.5 - turn, 4.5, 16), C.skinDark, { k: 0.3, angle: 20 });
    // eyes: white, iris, pupil, catch light, lids and crease
    const eye = (x, w) => {
      const ix = x + turn * 1.4;
      const al = [[x - w, 99.2], [x - w * 0.45, 96.6], [x + w * 0.35, 96.4], [x + w, 98.6], [x + w * 0.4, 101], [x - w * 0.45, 101.1]];
      shape(al, "#FFFFFF", { k: 0, line: 0 });
      shape(E(ix, 98.7, 1.95, 1.95, 14), "#6B4A2E", { k: 0.95, line: 0.3 });
      shape(E(ix, 98.7, 0.95, 0.95, 10), "#120B06", { k: 1.6, line: 0 });
      hi(E(ix + 0.8, 98.1, 0.55, 0.55, 8), 255);
      line([[x - w - 0.4, 99.4], [x - w * 0.5, 96.6], [x + w * 0.35, 96.2], [x + w + 0.3, 98.8]], { w: 1.5 });
      line([[x - w * 0.75, 95.4], [x, 94.2], [x + w * 0.85, 95.6]], { w: 0.4, tone: 0.5 });
      line([[x - w * 0.8, 100.8], [x, 101.7], [x + w * 0.85, 100.6]], { w: 0.35, tone: 0.5 });
      line([[x + w, 98.6], [x + w + 1.2, 98]], { w: 0.5 });
    };
    eye(ex - 13, 5.4);
    eye(ex + 13 - turn * 2, 5.4 - turn * 1.1);
    // eyebrows drawn hair by hair
    const brow = (x0, x1, side) => {
      for (let i = 0; i < 9; i++) {
        const t = i / 8, x = lerp(x0, x1, t), y = 89.6 - Math.sin(t * Math.PI * 0.9 + (side > 0 ? 0.25 : 0)) * 2.2;
        line([[x - side * 0.4, y + 1.1], [x + side * 1.9, y - 0.9]], { w: 0.55 + 0.35 * (1 - Math.abs(t - 0.35)) });
      }
    };
    brow(ex - 20.5, ex - 6, 1);
    brow(ex + 20.5 - turn * 2, ex + 6, -1);
    // nose: bridge, tip, wings and nostrils
    line([[ex + 2.5, 94], [ex + 3 + turn * 2, 100], [ex + 4 + turn * 4, 106]], { w: 0.45, tone: 0.5 });
    fill([[ex + 3 + turn * 3, 98], [ex + 6 + turn * 5, 108], [ex + 3 + turn * 5, 111], [ex + 2 + turn * 3, 104]], C.skinDark, { k: 0.4, angle: 80 });
    line([[ex - 6 + turn * 3, 107.4], [ex - 7.4 + turn * 3, 110.6], [ex - 4.5 + turn * 3, 113]], { w: 1 });
    line([[ex + 6 + turn * 5, 107.2], [ex + 7.6 + turn * 5, 110.4], [ex + 4.6 + turn * 5, 113]], { w: 1 });
    line([[ex - 3.4 + turn * 4, 113.4], [ex + turn * 5, 114.6], [ex + 3.4 + turn * 5, 113.4]], { w: 0.7 });
    shape(E(ex - 2.4 + turn * 4, 112.4, 1.5, 0.75, 8), "#3A2417", { k: 1.3, line: 0 });
    shape(E(ex + 2.6 + turn * 5, 112.4, 1.5, 0.75, 8), "#3A2417", { k: 1.3, line: 0 });
    // moustache, then lips with a cupid's bow
    const mx = ex + turn * 3;
    fill([[mx - 11, 119.4], [mx - 6, 116], [mx, 116.8], [mx + 6, 116], [mx + 11, 119.4], [mx + 6, 118.2], [mx, 118.4], [mx - 6, 118.2]], C.hair, { k: 0.75, angle: 70 });
    line([[mx - 11, 119.4], [mx - 6, 116.4], [mx, 117.2], [mx + 6, 116.4], [mx + 11, 119.4]], { w: 0.6 });
    shape([[mx - 8.5, 121.4], [mx - 3, 120.1], [mx, 120.9], [mx + 3, 120.1], [mx + 8.5, 121.4], [mx, 122]], "#A9614D", { k: 0.6, line: 0 });
    fill([[mx - 6.5, 122.2], [mx + 6.5, 122.2], [mx + 4, 125.2], [mx - 4, 125.2]], "#C47F69", { k: 0.4, angle: 0 });
    line([[mx - 9, 121.4], [mx - 3, 122.1], [mx + 3, 122.1], [mx + 9, 121.4]], { w: 0.95 });
    line([[mx - 3.5, 126.6], [mx, 127], [mx + 3.5, 126.6]], { w: 0.4, tone: 0.5 });
    // short beard: a light tone plus hundreds of tiny strokes along the jaw
    fill([[cx - 29 + o, 108], [cx - 25 + o, 119], [cx - 13 + o * 1.4, 131], [cx + o * 1.5, 135.5], [cx + 13 + o * 1.4, 131], [cx + 25, 119], [cx + 29, 108],
      [cx + 22, 121], [cx + 9, 128], [mx, 129], [cx - 9, 128], [cx - 22 + o, 121]], C.hair, { k: 0.45, angle: 75 });
    for (let i = 0; i < 150; i++) {
      const t = rnd(i, 1), side = t < 0.5 ? -1 : 1;
      const a = Math.PI * (0.06 + 0.88 * t);
      const r = 1 - rnd(i, 2) * 0.16;
      const bx = cx + o * (1 - Math.abs(t - 0.5)) + Math.cos(Math.PI - a) * 30 * r, by = 106 + Math.sin(a) * 29 * r;
      if (by < 108) continue;
      line([[bx, by], [bx + side * 0.3 + (rnd(i, 3) - 0.5), by + 1.6 + rnd(i, 4)]], { w: 0.32, tone: rnd(i, 5) > 0.5 ? 1 : 0.5 });
    }
    // sideburns and hair at the temples
    for (let i = 0; i < 8; i++) {
      line([[cx - 31 + o + i * 0.5, 79 + i * 2.2], [cx - 32 + o + i * 0.4, 82 + i * 2.2]], { w: 0.5 });
      line([[cx + 31 - i * 0.5, 79 + i * 2.2], [cx + 32 - i * 0.4, 82 + i * 2.2]], { w: 0.5 });
    }
    // knit cap with a folded, ribbed cuff
    const cap = [[cx - 38, 82], [cx - 39, 66], [cx - 31, 53], [cx - 14, 45.5], [cx + 2, 44.5], [cx + 18, 46.5], [cx + 33, 54], [cx + 40, 67], [cx + 39, 82]];
    shape(cap, C.cap, { k: 1, angle: 95 });
    fill([[cx + 22, 49], [cx + 33, 54], [cx + 40, 67], [cx + 39, 74], [cx + 28, 72]], C.capDark, { k: 0.8, angle: 100 });
    shape(RR(cx - 42, 70, 84, 14, 6), C.capDark, { k: 1, angle: 10 });
    for (let x = cx - 38; x < cx + 40; x += 4.5) line([[x, 72], [x + 0.6, 82]], { w: 0.4, tone: 0.5 });
    for (let x = cx - 28; x < cx + 32; x += 6) line([[x, 68], [x + 2, 50 + Math.abs(x - cx) * 0.12]], { w: 0.35, tone: 0.5 });
  };
  P.head = (a) => face(65, 0);
  P.head3q = (a) => face(67, 1);
  P.torso = (a) => {
    const tunic = [[86, 16], [62, 18], [40, 24], [30, 44], [32, 70], [36, 120], [34, 190], [26, 250], [24, 292], [100, 298], [176, 292], [174, 250], [166, 190], [164, 120], [168, 70], [170, 44], [160, 24], [138, 18], [114, 16], [100, 40]];
    shape(tunic, C.tunic, { k: 0.75, angle: 100 });
    // fold shadows
    fill([[36, 196], [30, 250], [28, 290], [52, 292], [46, 240]], C.tunicDark, { k: 0.6, angle: 120 });
    fill([[150, 200], [158, 250], [170, 290], [150, 292], [146, 240]], C.tunicDark, { k: 0.6, angle: 60 });
    line([[100, 206], [98, 250], [101, 296]], { w: 0.5, tone: 0.5 });
    // neckline and stitched seams
    line([[86, 16], [100, 40], [114, 16]], { w: 1 });
    for (let y = 60; y < 280; y += 14) { line([[40 - y * 0.04, y], [39 - y * 0.04, y + 7]], { w: 0.5, tone: 0.5 }); line([[160 + y * 0.04, y], [161 + y * 0.04, y + 7]], { w: 0.5, tone: 0.5 }); }
    for (let x = 34; x < 168; x += 12) line([[x, 286], [x + 6, 287]], { w: 0.5, tone: 0.5 });
    // slate blue sash with a tied knot
    shape([[32, 168], [168, 168], [168, 192], [32, 192]], C.sash, { k: 1, angle: 15 });
    shape(E(132, 192, 12, 9), C.sash, { k: 1.2 });
    shape([[126, 198], [118, 246], [130, 244], [136, 200]], C.sash, { k: 1, angle: 70 });
    shape([[138, 198], [146, 238], [156, 234], [144, 196]], C.sash, { k: 0.9, angle: 70 });
  };
  P.basket = (a) => {
    const body = [[8, 22], [124, 22], [118, 150], [14, 150]];
    shape(body, C.basket, { k: 0.8, angle: 0 });
    for (let y = 34; y < 148; y += 12) line([[10, y], [40, y + 2], [70, y - 1], [100, y + 2], [121, y]], { w: 0.5, tone: 0.55 });
    for (let x = 22; x < 120; x += 14) line([[x, 24], [x - 1, 148]], { w: 0.45, tone: 0.45 });
    shape(RR(2, 12, 128, 16, 5), C.basketDark, { k: 1 });
    // olive sprig and oat stalks peeking out
    line([[40, 14], [52, -6], [70, -22], [92, -30]], { w: 0.8 });
    shape(E(66, -28, 12, 4.5, 16, -0.5), C.leaf, { k: 1 });
    shape(E(84, -16, 11, 4, 16, 0.4), C.leaf, { k: 1 });
    shape(E(52, -10, 10, 4, 16, -0.9), C.leafLight, { k: 0.8 });
    line([[100, 14], [104, -20], [110, -44]], { w: 0.7 });
    for (let i = 0; i < 5; i++) shape(E(106 + (i % 2 ? 4 : -4), -24 - i * 5, 3, 6, 10), C.oat, { k: 0.8, line: 0.5 });
  };
  P.upperArm = (a) => {
    shape(CAP(22, 12, 22, 98, 18, 14), C.tunic, { k: 0.8, angle: 100 });
    fill(CAP(30, 20, 30, 92, 8, 6), C.tunicDark, { k: 0.5, angle: 60 });
    line([[12, 30], [13, 90]], { w: 0.45, tone: 0.45 });
  };
  P.forearm = (a) => {
    shape(CAP(22, 10, 22, 80, 12, 9.5), C.skin, { k: 0.75, angle: 120 });
    shape(RR(8, 2, 28, 20, 6), C.tunic, { k: 0.8 });
    for (let x = 11; x < 34; x += 5) line([[x, 18], [x + 2.5, 19]], { w: 0.45, tone: 0.45 });
    // hand: palm, knuckles, thumb
    shape(E(22, 96, 12.5, 15.5, 20), C.skin, { k: 0.8 });
    shape(E(10, 90, 4.5, 9, 14, -0.5), C.skin, { k: 0.8, line: 0.7 });
    line([[16, 106], [17, 111]], { w: 0.5, tone: 0.5 });
    line([[22, 107], [22.5, 112]], { w: 0.5, tone: 0.5 });
    line([[28, 106], [27.5, 110]], { w: 0.5, tone: 0.5 });
  };
  P.thigh = (a) => {
    shape(CAP(22, 8, 22, 100, 18, 14), C.trouser, { k: 0.85, angle: 80 });
    line([[16, 30], [17, 96]], { w: 0.45, tone: 0.45 });
  };
  P.shin = (a) => {
    shape(CAP(20, 6, 20, 98, 14, 11), C.wrap, { k: 0.8, angle: 0 });
    for (let y = 14; y < 96; y += 12) { line([[8, y], [32, y + 10]], { w: 0.6 }); line([[32, y], [8, y + 10]], { w: 0.6 }); }
  };
  P.foot = (a) => {
    shape([[8, 2], [30, 2], [40, 10], [62, 14], [68, 22], [66, 30], [6, 30], [4, 16]], C.shoe, { k: 0.85, angle: 20 });
    fill([[6, 26], [66, 26], [66, 31], [6, 31]], C.woodDark, { k: 1 });
    line([[22, 6], [34, 12], [44, 14]], { w: 0.5, tone: 0.5 });
  };

  /* ----- artisan, high angle view ----- */
  P.topBody = (a) => {
    // seen from above: broad shoulders and the back of the tunic
    const back = [[78, 150], [92, 118], [140, 100], [220, 94], [300, 100], [348, 118], [362, 150], [354, 186], [320, 212], [220, 222], [120, 212], [86, 186]];
    shape(back, C.tunic, { k: 0.75, angle: 100 });
    fill([[86, 186], [120, 212], [220, 222], [320, 212], [354, 186], [300, 200], [220, 206], [140, 200]], C.tunicDark, { k: 0.6, angle: 20 });
    line([[220, 98], [220, 218]], { w: 0.5, tone: 0.5 });
    line([[150, 150], [190, 160]], { w: 0.5, tone: 0.5 }); line([[250, 160], [290, 150]], { w: 0.5, tone: 0.5 });
  };
  P.topHead = (a) => {
    // knit cap from above, ribs running to the crown, a hint of nose and beard at the front
    shape(E(65, 112, 16, 9, 14), C.skin, { k: 0.8 });
    fill(E(65, 104, 30, 10, 18), C.hair, { k: 0.7, angle: 0 });
    shape(E(65, 62, 54, 52, 30), C.cap, { k: 1, angle: 95 });
    shape(E(65, 66, 56, 50, 30), C.capDark, { k: 0.4, line: 0 });
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; line([[65 + Math.cos(t) * 12, 62 + Math.sin(t) * 12], [65 + Math.cos(t) * 50, 62 + Math.sin(t) * 48]], { w: 0.5, tone: 0.5 }); }
    shape(E(65, 62, 12, 11, 14), C.capDark, { k: 1 });
  };

  /* ----- front view props ----- */
  P.plateFront = (a, W, H) => {
    // distant village, well and olive tree, kept light
    const L = (pts, w = 0.7) => line(pts, { w, tone: 0.45 });
    L([[90, 470], [90, 384], [160, 330], [230, 384], [230, 470]]); L([[120, 470], [120, 420], [150, 420], [150, 470]]);
    L([[230, 470], [230, 402], [292, 360], [354, 402], [354, 470]]); L([[262, 432], [286, 432], [286, 452], [262, 452]]);
    L([[60, 470], [420, 470]], 0.6);
    L([[1270, 470], [1270, 418], [1400, 418], [1400, 470]]); L([[1282, 418], [1282, 330], [1388, 330], [1388, 418]]);
    L([[1262, 330], [1408, 330]]); L([[1335, 330], [1335, 362]]); L([[1250, 470], [1480, 470]], 0.6);
    L([[1470, 470], [1478, 400], [1468, 330], [1490, 280]], 0.9);
    for (let i = 0; i < 9; i++) { const x = 1440 + (i % 3) * 32, y = 250 + Math.floor(i / 3) * 26; line(E(x, y, 18, 6, 12, 0.4 * (i % 2 ? 1 : -1)), { w: 0.5, tone: 0.45, closed: true }); }
    // hills
    L([[0, 520], [220, 488], [520, 506], [820, 482], [1130, 500], [1400, 486], [1600, 506]], 0.5);
    // honey drip along the top edge
    const drip = [[0, 0], [1600, 0], [1600, 24], [1520, 26], [1506, 54], [1494, 28], [1300, 30], [1286, 74], [1270, 32], [1040, 28], [1026, 92], [1010, 30], [760, 26], [746, 62], [732, 28], [520, 26], [506, 108], [490, 30], [260, 28], [248, 70], [236, 30], [80, 26], [66, 52], [52, 26], [0, 24]];
    fill(drip, C.honey, { k: 1.1, angle: 90, bleed: 0.02 });
    line(drip.slice(2), { w: 0.8 });
    // floor shadow under the table
    fill(E(800, 868, 640, 20, 36), C.ground, { k: 0.6, angle: 0 });
  };
  P.table = (a) => {
    // top surface (seen slightly from above), apron, legs; local origin at (250, 552)
    const top = [[20, 16], [1080, 16], [1096, 48], [4, 48]];
    shape(top, C.woodLight, { k: 0.8, angle: 5, curv: 0.05 });
    woodGrain(10, 18, 1080, 30, 4, 0.4);
    shape([[30, 48], [1070, 48], [1070, 112], [30, 112]], C.table, { k: 0.95, angle: 80, curv: 0.05 });
    line([[40, 78], [1060, 78]], { w: 0.5, tone: 0.45 });
    shape([[50, 112], [80, 112], [78, 310], [52, 310]], C.woodDark, { k: 1, angle: 80, curv: 0.05 });
    shape([[1020, 112], [1050, 112], [1048, 310], [1022, 310]], C.woodDark, { k: 1, angle: 80, curv: 0.05 });
    // knots
    line(E(300, 32, 10, 4), { w: 0.5, tone: 0.5, closed: true });
    line(E(820, 34, 12, 4.5), { w: 0.5, tone: 0.5, closed: true });
  };
  P.olives = (a) => {
    // a small branch with leaves and ripe olives
    line([[8, 70], [40, 56], [84, 50], [128, 40]], { w: 1 });
    [[40, 48, -0.6], [70, 40, -0.3], [100, 30, -0.5], [58, 62, 0.5], [114, 50, 0.4]].forEach(([x, y, r], i) => {
      const leaf = E(x, y, 22, 6.5, 18, r);
      shape(leaf, i % 2 ? C.leafLight : C.leaf, { k: 1, angle: 30 });
      line([[x - 18 * Math.cos(r), y - 18 * Math.sin(r)], [x + 18 * Math.cos(r), y + 18 * Math.sin(r)]], { w: 0.4, tone: 0.45 });
    });
    [[38, 78], [60, 82], [84, 76], [50, 92], [74, 94], [98, 88]].forEach(([x, y], i) => {
      shape(E(x, y, 12, 9.5, 18, 0.3), i % 2 ? C.olive : C.oliveDark, { k: 1.1, angle: 45 });
      hi(E(x - 4, y - 3, 3, 2, 10), 220);
    });
  };
  P.cruet = (a) => {
    // glass bottle with a cork; grip point is the centre of the body
    const glass = [[14, 118], [8, 96], [8, 66], [16, 52], [20, 30], [20, 16], [34, 16], [34, 30], [38, 52], [46, 66], [46, 96], [40, 118]];
    tint(glass, C.glass, 70);
    fill([[10, 114], [9, 94], [9, 74], [45, 74], [45, 94], [40, 114]], C.oil, { k: 0.9, angle: 90 });
    fill([[12, 114], [10, 100], [44, 100], [40, 114]], C.oilDeep, { k: 0.8, angle: 90 });
    line(E(27, 74, 18, 3, 16), { w: 0.5, tone: 0.5, closed: true });
    line(glass, { w: 0.8, closed: true, curv: 0.3 });
    hi([[14, 62], [18, 60], [17, 108], [13, 106]], 240);
    shape(RR(18, 4, 18, 14, 3), C.woodLight, { k: 0.8 });
  };
  P.honeyJar = (a) => {
    // glass jar of raw honey with a muslin cover and twine; dipper resting in it
    line([[70, 58], [96, 10]], { w: 1.6 });
    line([[74, 58], [100, 10]], { w: 0.6, tone: 0.5 });
    shape(E(100, 8, 7, 9, 14, 0.5), C.woodLight, { k: 0.8 });
    const jar = RR(14, 42, 80, 76, 16);
    fill(jar, C.honey, { k: 1, angle: 90 });
    fill(E(54, 84, 24, 22, 20), C.honeyLight, { k: 0.8 });
    hi([[22, 56], [28, 54], [27, 104], [21, 100]], 230);
    line(jar, { w: 0.9, closed: true });
    shape([[8, 44], [16, 28], [92, 28], [100, 44], [88, 50], [54, 46], [20, 50]], "#E9E1CF", { k: 0.6, angle: 20 });
    line([[12, 40], [96, 40]], { w: 0.8 });
    shape(RR(30, 72, 48, 26, 3), "#F1EADB", { k: 0.4, line: 0.6 });
    line([[38, 82], [70, 82]], { w: 0.5, tone: 0.5 }); line([[38, 89], [62, 89]], { w: 0.5, tone: 0.5 });
  };
  P.bowlFront = (a) => {
    // turned wooden bowl, rim centre at (160, 30)
    const body = [[12, 30], [24, 62], [60, 92], [160, 104], [260, 92], [296, 62], [308, 30]];
    shape(body, C.wood, { k: 0.95, angle: 100 });
    fill([[40, 50], [70, 84], [160, 98], [180, 98], [120, 84], [70, 60]], C.woodLight, { k: 0.5 });
    woodGrain(40, 44, 240, 50, 4, 0.4);
    shape(E(160, 30, 150, 22, 36), C.woodLight, { k: 0.8 });
    shape(E(160, 31, 133, 15, 36), C.woodDark, { k: 1.1, angle: 0 });
  };
  P.oilFront = (a) => { shape(E(130, 14, 126, 11, 32), C.oil, { k: 0.95, angle: 0, line: 0.5 }); hi(E(100, 11, 40, 3, 16), 200); };
  P.oatsBowl = (a) => {
    // small bowl of rolled oats with a wooden spoon in it
    line([[96, 34], [140, -6]], { w: 1.8 });
    line([[100, 36], [144, -4]], { w: 0.6, tone: 0.5 });
    shape([[6, 40], [16, 66], [70, 80], [124, 66], [134, 40]], C.wood, { k: 0.95, angle: 100 });
    woodGrain(20, 46, 100, 26, 3, 0.4);
    shape(E(70, 40, 64, 12, 28), C.woodLight, { k: 0.8 });
    shape([[14, 40], [30, 26], [56, 18], [86, 18], [112, 26], [126, 40], [70, 46]], C.oat, { k: 0.7, angle: 30 });
    oatFlakes(70, 30, 48, 11, 22, 2, 0.85);
  };
  P.combFront = (a) => {
    // raw honeycomb slab on a small board
    shape(RR(4, 70, 132, 14, 3), C.woodLight, { k: 0.8 });
    const slab = [[10, 70], [16, 20], [44, 8], [100, 10], [128, 24], [130, 70]];
    shape(slab, C.wax, { k: 0.8, angle: 20 });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      const x = 24 + c * 15 + (r % 2) * 7.5, y = 22 + r * 13;
      if (x > 124 || y > 66) continue;
      const h = HEX(x, y, 7.2, Math.PI / 6);
      shape(h, (r + c) % 3 === 0 ? C.honey : (r + c) % 3 === 1 ? C.waxPale : C.honeyLight, { k: 0.9, line: 0.5 });
    }
    fill([[70, 70], [74, 70], [73, 84], [71, 86]], C.honey, { k: 1 });
  };
  P.leaves = (a) => {
    line([[6, 40], [50, 30], [110, 22]], { w: 0.9 });
    [[36, 24, -0.5], [64, 38, 0.4], [92, 16, -0.4]].forEach(([x, y, r], i) => { shape(E(x, y, 20, 6, 16, r), i % 2 ? C.leafLight : C.leaf, { k: 1 }); });
  };
  // one wooden mould tray: three rectangular cavities on the left, three oval ones on the right
  const RECT_CAV = [43, 93, 143], OVAL_CAV = [213, 263, 313];
  P.moldTray = (a) => {
    shape([[10, 16], [330, 16], [338, 40], [2, 40]], C.woodLight, { k: 0.8, angle: 5, curv: 0.05 });
    shape([[2, 40], [338, 40], [338, 62], [2, 62]], C.wood, { k: 0.95, angle: 80, curv: 0.05 });
    woodGrain(4, 42, 332, 20, 3, 0.4);
    line([[178, 17], [178, 39]], { w: 0.6, tone: 0.5 });
    RECT_CAV.forEach((x) => shape([[x - 19, 21], [x + 19, 21], [x + 21, 35], [x - 21, 35]], C.woodDark, { k: 1.1, angle: 10, curv: 0.05 }));
    OVAL_CAV.forEach((x) => shape(E(x, 28, 20, 6.5, 22), C.woodDark, { k: 1.1, angle: 10 }));
  };
  P.moldFillRect = (a) => {
    RECT_CAV.forEach((x, i) => { shape([[x - 17.5, 22.5], [x + 17.5, 22.5], [x + 19.2, 33.5], [x - 19.2, 33.5]], C.soap, { k: 0.7, line: 0.5, curv: 0.05 }); oatFlakes(x, 28, 13, 3.5, 5, i + 2, 0.3); });
  };
  P.moldFillOval = (a) => {
    OVAL_CAV.forEach((x, i) => { shape(E(x, 28, 18.5, 5.4, 22), C.soap, { k: 0.7, line: 0.5 }); oatFlakes(x, 28, 12, 3, 4, i + 5, 0.3); });
  };
  // a single unmoulded bar seen from the side, slightly from above
  P.barSide = (a) => {
    shape([[6, 4], [58, 4], [62, 9], [2, 9]], "#F3E8CF", { k: 0.45, line: 0.6, curv: 0.05 });
    shape(RR(2, 9, 60, 15, 2.5), C.soap, { k: 0.75, angle: 20, curv: 0.1 });
    fill([[48, 10], [62, 9], [62, 24], [48, 24]], C.soapShade, { k: 0.6 });
    oatFlakes(30, 16, 22, 4, 6, 3, 0.28);
  };
  P.ovalSide = (a) => {
    shape(RR(3, 7, 44, 12, 6), C.soap, { k: 0.75, angle: 20 });
    fill([[34, 9], [46, 10], [46, 17], [34, 18]], C.soapShade, { k: 0.55 });
    shape(E(25, 7.5, 22, 4.5, 20), "#F3E8CF", { k: 0.45, line: 0.6 });
    oatFlakes(24, 13, 16, 3, 4, 6, 0.26);
  };
  // kraft paper band that wraps the stack of full bars
  P.bandStrip = (a) => {
    shape([[3, 0], [19, 0], [19, 82], [3, 82]], C.band, { k: 0.9, angle: 85, curv: 0.02 });
    line([[5, 3], [5, 80]], { w: 0.35, tone: 0.5 });
    line([[17, 3], [17, 80]], { w: 0.35, tone: 0.5 });
  };
  P.batterFront = (a) => { shape(E(130, 14, 126, 11, 32), C.soap, { k: 0.8, angle: 0, line: 0.5 }); oatFlakes(130, 14, 100, 6, 12, 3, 0.45); };
  P.moldsEmpty = (a) => {
    shape(RR(4, 10, 180, 40, 4), C.wood, { k: 0.95, angle: 80 });
    shape(RR(14, 14, 160, 22, 2), C.woodDark, { k: 1.1, angle: 10 });
    shape(E(300, 32, 96, 24, 32), C.wood, { k: 0.95, angle: 80 });
    shape(E(300, 28, 82, 14, 32), C.woodDark, { k: 1.1, angle: 10 });
  };
  P.barRectOld = (a) => {
    fill(E(100, 84, 98, 10, 24), C.ground, { k: 0.7 });
    shape([[8, 30], [24, 12], [184, 12], [194, 30], [194, 76], [8, 76]], C.soap, { k: 0.75, angle: 20, curv: 0.2 });
    shape([[8, 30], [24, 12], [184, 12], [194, 30]], "#F3E8CF", { k: 0.4, line: 0.6 });
    fill([[150, 32], [194, 30], [194, 76], [150, 76]], C.soapShade, { k: 0.6 });
    oatFlakes(100, 52, 84, 18, 26, 7, 0.5);
  };
  P.barOval = (a) => {
    fill(E(96, 70, 92, 9, 24), C.ground, { k: 0.7 });
    shape(E(96, 46, 88, 30, 32), C.soap, { k: 0.75, angle: 20 });
    shape(E(96, 36, 70, 16, 28), "#F3E8CF", { k: 0.4, line: 0.5 });
    oatFlakes(96, 50, 66, 18, 18, 9, 0.5);
  };
  P.band = (a) => {
    shape([[4, 2], [48, 2], [48, 66], [4, 66]], C.band, { k: 0.9, angle: 85, curv: 0.05 });
    line([[26, 20], [26, 48]], { w: 0.4, tone: 0.5 });
    shape(E(26, 34, 14, 14, 20), "#F3E8CF", { k: 0.3, line: 0.7 });
    line([[20, 34], [32, 34]], { w: 0.9 });
  };

  /* ----- high angle view ----- */
  const tablePlank = (W, H, color) => {
    shape(RR(110, 140, 1380, 790, 22), color, { k: 0.9, angle: 2, curv: 0.1, tex: 0.25, scatter: false, ring: 0.25 });
    for (let i = 1; i < 6; i++) { const y = 140 + i * 132; line([[116, y], [600, y + 3], [1100, y - 2], [1484, y + 1]], { w: 0.6, tone: 0.55 }); }
    for (let i = 0; i < 18; i++) { const y = 160 + i * 42; const x0 = 160 + ((i * 173) % 900); line([[x0, y], [x0 + 140, y + 3], [x0 + 300, y]], { w: 0.4, tone: 0.4 }); }
  };
  const topStations = () => {
    // honey jar from above, muslin cover folded back, raw honey inside
    shape(E(400, 250, 72, 72, 32), "#E9E1CF", { k: 0.5 });
    fill(E(400, 250, 58, 58, 30), C.honey, { k: 1.05 });
    fill(E(390, 240, 28, 26, 20), C.honeyLight, { k: 0.8 });
    hi(E(374, 228, 10, 6, 12, 0.6), 220);
    line(E(400, 250, 58, 58, 30), { w: 0.7, closed: true });
    line([[330, 214], [318, 196], [344, 178], [372, 176]], { w: 0.6, tone: 0.5 });
    // oats bowl from above
    shape(E(1200, 280, 92, 92, 36), C.wood, { k: 0.95 });
    shape(E(1200, 280, 76, 76, 32), C.oat, { k: 0.7 });
    oatFlakes(1200, 280, 64, 64, 46, 4, 1);
    // raw honeycomb slab on a board
    shape(RR(300, 368, 262, 206, 10), C.woodLight, { k: 0.8, curv: 0.1 });
    woodGrain(304, 372, 254, 198, 6, 0.4);
    const slab = [[340, 400], [500, 392], [532, 466], [506, 548], [350, 552], [324, 474]];
    shape(slab, C.wax, { k: 0.85 });
    for (let r = 0; r < 7; r++) for (let c = 0; c < 9; c++) {
      const x = 356 + c * 19 + (r % 2) * 9.5, y = 414 + r * 20;
      if (x > 510 || y > 540) continue;
      shape(HEX(x, y, 10.5, Math.PI / 6), (r + c) % 3 === 0 ? C.honey : (r + c) % 3 === 1 ? C.waxPale : C.honeyLight, { k: 0.9, line: 0.5 });
    }
    // olives and the bottle lying down
    [[1120, 770], [1146, 784], [1130, 800], [1100, 790], [1160, 760]].forEach(([x, y], i) => { shape(E(x, y, 13, 11, 16), i % 2 ? C.olive : C.oliveDark, { k: 1.1 }); hi(E(x - 4, y - 4, 3, 2, 8), 220); });
    shape(E(1078, 744, 26, 8, 16, -0.5), C.leaf, { k: 1 });
    shape(E(1090, 812, 24, 7, 16, 0.6), C.leafLight, { k: 0.9 });
    const bottle = [[1190, 746], [1300, 800], [1320, 790], [1346, 798], [1340, 812], [1314, 806], [1292, 818], [1182, 764]];
    tint(bottle, C.glass, 70);
    fill([[1192, 750], [1260, 784], [1252, 798], [1184, 762]], C.oil, { k: 0.9 });
    line(bottle, { w: 0.8, closed: true });
    // a few loose oat flakes near the front edge
    oatFlakes(640, 820, 60, 20, 7, 8, 1);
    // mixing bowl seen from above
    shape(E(800, 520, 208, 208, 48), C.wood, { k: 0.95 });
    shape(E(800, 520, 190, 190, 48), C.woodLight, { k: 0.8 });
    shape(E(800, 520, 172, 172, 44), C.woodDark, { k: 1.1, angle: 30 });
    for (let i = 0; i < 4; i++) line(E(800, 520, 196 + i * 3, 196 + i * 3, 40), { w: 0.35, tone: 0.4, closed: true });
  };
  P.plateTop = (a, W, H) => { tablePlank(W, H, C.table); topStations(); };
  P.plateTopWash = (a, W, H) => { tablePlank(W, H, C.ochre); topStations(); };
  P.oilDisk = (a) => { shape(E(170, 170, 164, 164, 44), C.oil, { k: 0.95, angle: 0, line: 0.5 }); hi(E(120, 120, 60, 22, 20, -0.7), 160); };
  P.swirl = (a) => {
    const pts = []; for (let i = 0; i < 70; i++) { const t = i / 69, ang = t * Math.PI * 4.2, r = 20 + t * 120; pts.push([170 + Math.cos(ang) * r, 170 + Math.sin(ang) * r * 0.92]); }
    for (let d = -3; d <= 3; d += 3) line(pts.map(([x, y]) => [x + d, y + d * 0.5]), { w: 1.2, curv: 0.8 });
    fill(pts.slice(10, 40).concat(pts.slice(10, 40).reverse().map(([x, y]) => [x + 9, y + 9])), C.honey, { k: 1 });
  };
  P.oatsLayer = (a) => { oatFlakes(170, 170, 130, 130, 70, 1, 1); };
  P.waxChunk = (a) => {
    const slab = [[6, 20], [30, 6], [76, 8], [94, 30], [80, 62], [26, 64]];
    shape(slab, C.wax, { k: 0.85 });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) shape(HEX(24 + c * 17 + (r % 2) * 8, 22 + r * 16, 8.5, Math.PI / 6), (r + c) % 2 ? C.honeyLight : C.waxPale, { k: 0.9, line: 0.5 });
  };
  P.batter = (a) => {
    shape(E(170, 170, 168, 168, 44), C.soap, { k: 0.7, angle: 20, line: 0.5 });
    line([[60, 150], [120, 110], [200, 108], [260, 150]], { w: 0.6, tone: 0.5, curv: 0.8 });
    line([[90, 230], [170, 250], [250, 220]], { w: 0.6, tone: 0.5, curv: 0.8 });
    oatFlakes(170, 170, 140, 140, 40, 6, 0.8);
  };
  P.dipper = (a) => {
    // honey dipper: handle along +y from the grip, grooved head at the bottom
    line([[16, 4], [16, 110]], { w: 2.2 });
    line([[19, 4], [19, 110]], { w: 0.6, tone: 0.5 });
    const head = E(17, 128, 15, 22, 20);
    shape(head, C.woodLight, { k: 0.8 });
    for (let y = 114; y < 146; y += 7) line([[4, y], [30, y]], { w: 0.7 });
    fill(E(17, 140, 13, 10, 16), C.honey, { k: 1 });
  };
  P.spoon = (a) => {
    line([[18, 4], [18, 96]], { w: 2.4 });
    line([[21, 4], [21, 96]], { w: 0.6, tone: 0.5 });
    shape(E(18, 122, 18, 27, 22), C.woodLight, { k: 0.85 });
    fill(E(18, 120, 13, 20, 18), C.wood, { k: 0.6 });
  };
  P.spoonFull = (a) => { P.spoon(a); shape(E(18, 118, 14, 19, 18), C.oat, { k: 0.7, line: 0.5 }); oatFlakes(18, 118, 11, 15, 8, 2, 0.6); };
  P.paddle = (a) => {
    line([[16, 4], [16, 150]], { w: 2.6 });
    line([[19, 4], [19, 150]], { w: 0.6, tone: 0.5 });
    shape(RR(2, 146, 30, 70, 12), C.woodLight, { k: 0.85 });
    woodGrain(4, 150, 26, 62, 3, 0.4);
  };
  P.oatFlake = (a) => { shape(E(10, 6, 8, 4.6, 12, 0.3, 0.12), C.oat, { k: 0.75, line: 0.55, curv: 0.6 }); };

  /* sprite table: size (local units) and pivot */
  const SPRITES = {
    head:      { w: 130, h: 170, px: 65,  py: 143, res: 2.4 },
    head3q:    { w: 130, h: 170, px: 67,  py: 143, res: 2.4 },
    torso:     { w: 200, h: 304, px: 100, py: 232 },
    basket:    { w: 132, h: 210, px: 66,  py: 56, oy: 50 },
    upperArm:  { w: 44,  h: 116, px: 22,  py: 12 },
    forearm:   { w: 44,  h: 120, px: 22,  py: 10 },
    thigh:     { w: 44,  h: 116, px: 22,  py: 8 },
    shin:      { w: 40,  h: 112, px: 20,  py: 6 },
    foot:      { w: 72,  h: 34,  px: 20,  py: 6 },
    topBody:   { w: 440, h: 230, px: 220, py: 160 },
    topHead:   { w: 130, h: 130, px: 65,  py: 62, res: 1.5 },
    table:     { w: 1100, h: 316, px: 0,  py: 0 },
    olives:    { w: 140, h: 108, px: 70,  py: 104, oy: 0 },
    cruet:     { w: 54,  h: 122, px: 27,  py: 84 },
    honeyJar:  { w: 112, h: 140, px: 54,  py: 118, oy: 18 },
    bowlFront: { w: 320, h: 110, px: 160, py: 30 },
    oilFront:  { w: 260, h: 28,  px: 130, py: 14 },
    oatsBowl:  { w: 150, h: 94,  px: 70,  py: 80, oy: 10 },
    combFront: { w: 140, h: 90,  px: 70,  py: 84 },
    leaves:    { w: 120, h: 50,  px: 60,  py: 40 },
    moldTray:  { w: 340, h: 66,  px: 170, py: 64 },
    moldFillRect: { w: 340, h: 66, px: 170, py: 64 },
    moldFillOval: { w: 340, h: 66, px: 170, py: 64 },
    barSide:   { w: 64,  h: 26,  px: 32,  py: 24, res: 2 },
    ovalSide:  { w: 50,  h: 22,  px: 25,  py: 20, res: 2 },
    bandStrip: { w: 22,  h: 84,  px: 11,  py: 82, res: 1.5 },
    molds:     { w: 400, h: 62,  px: 200, py: 50 },
    moldsEmpty:{ w: 400, h: 62,  px: 200, py: 50 },
    batterFront:{ w: 260, h: 28, px: 130, py: 14 },
    barRect:   { w: 202, h: 96,  px: 100, py: 80 },
    barOval:   { w: 190, h: 82,  px: 96,  py: 72 },
    band:      { w: 52,  h: 70,  px: 26,  py: 68 },
    oilDisk:   { w: 340, h: 340, px: 170, py: 170 },
    swirl:     { w: 340, h: 340, px: 170, py: 170 },
    oatsLayer: { w: 340, h: 340, px: 170, py: 170 },
    waxChunk:  { w: 100, h: 70,  px: 50,  py: 35 },
    batter:    { w: 340, h: 340, px: 170, py: 170 },
    dipper:    { w: 34,  h: 154, px: 17,  py: 16 },
    spoon:     { w: 38,  h: 152, px: 18,  py: 14 },
    spoonFull: { w: 38,  h: 152, px: 18,  py: 14 },
    paddle:    { w: 34,  h: 220, px: 17,  py: 14 },
    oatFlake:  { w: 20,  h: 12,  px: 10,  py: 6 },
    plateFront:   { w: 1600, h: 900, px: 0, py: 0, opaque: true },
    plateTop:     { w: 1600, h: 900, px: 0, py: 0, opaque: true },
    plateTopWash: { w: 1600, h: 900, px: 0, py: 0, opaque: true },
  };

  /* silhouettes used to hide what is behind a sprite (drawn in paper colour) */
  const SIL = {
    head: () => [E(65, 102, 38, 38), E(66, 64, 42, 21), RR(54, 122, 22, 44, 6)],
    head3q: () => [E(70, 102, 38, 38), E(68, 64, 42, 21), RR(56, 122, 22, 44, 6)],
    torso: () => [[[86, 16], [40, 24], [30, 44], [36, 120], [34, 190], [24, 292], [176, 292], [166, 190], [164, 120], [170, 44], [160, 24], [114, 16]]],
    basket: () => [[[8, 70], [124, 70], [118, 200], [14, 200]]],
    upperArm: () => [CAP(22, 12, 22, 98, 18, 14)],
    forearm: () => [CAP(22, 10, 22, 80, 12, 10), E(22, 96, 13, 16), RR(8, 2, 28, 20, 6)],
    thigh: () => [CAP(22, 8, 22, 100, 18, 14)],
    shin: () => [CAP(20, 6, 20, 98, 14, 11)],
    foot: () => [[[8, 2], [30, 2], [40, 10], [62, 14], [68, 22], [66, 31], [6, 31], [4, 16]]],
    topBody: () => [[[78, 150], [92, 118], [140, 100], [220, 94], [300, 100], [348, 118], [362, 150], [354, 186], [320, 212], [220, 222], [120, 212], [86, 186]]],
    topHead: () => [E(65, 62, 56, 53), E(65, 108, 30, 14)],
    table: () => [[[20, 16], [1080, 16], [1096, 48], [1070, 48], [1070, 112], [30, 112], [30, 48], [4, 48]], [[50, 112], [80, 112], [78, 310], [52, 310]], [[1020, 112], [1050, 112], [1048, 310], [1022, 310]]],
    olives: () => [E(68, 84, 46, 18)],
    cruet: () => [[[14, 118], [8, 96], [8, 66], [16, 52], [20, 30], [20, 4], [34, 4], [34, 30], [38, 52], [46, 66], [46, 96], [40, 118]]],
    honeyJar: () => [RR(14, 42, 80, 76, 16), [[8, 44], [16, 28], [92, 28], [100, 44]]],
    bowlFront: () => [[[12, 30], [24, 62], [60, 92], [160, 104], [260, 92], [296, 62], [308, 30], [300, 22], [160, 8], [20, 22]]],
    oatsBowl: () => [[[6, 40], [16, 66], [70, 80], [124, 66], [134, 40], [112, 26], [70, 18], [30, 26]]],
    combFront: () => [[[10, 70], [16, 20], [44, 8], [100, 10], [128, 24], [130, 70]], RR(4, 70, 132, 14, 3)],
    moldTray: () => [[[10, 16], [330, 16], [338, 40], [338, 62], [2, 62], [2, 40]]],
    barSide: () => [[[6, 4], [58, 4], [62, 9], [62, 24], [2, 24], [2, 9]]],
    ovalSide: () => [E(25, 7.5, 22, 4.5), RR(3, 7, 44, 12, 6)],
    bandStrip: () => [[[3, 0], [19, 0], [19, 82], [3, 82]]],
    molds: () => [RR(4, 10, 180, 40, 4), E(300, 32, 96, 24)],
    moldsEmpty: () => [RR(4, 10, 180, 40, 4), E(300, 32, 96, 24)],
    barRect: () => [[[8, 30], [24, 12], [184, 12], [194, 30], [194, 76], [8, 76]]],
    barOval: () => [E(96, 46, 88, 30)],
    band: () => [[[4, 2], [48, 2], [48, 66], [4, 66]]],
    oilDisk: () => [E(170, 170, 165, 165, 40)],
    batter: () => [E(170, 170, 169, 169, 40)],
    waxChunk: () => [[[6, 20], [30, 6], [76, 8], [94, 30], [80, 62], [26, 64]]],
    dipper: () => [RR(12, 2, 10, 112, 4), E(17, 128, 15, 22)],
    spoon: () => [RR(14, 2, 10, 98, 4), E(18, 122, 18, 27)],
    spoonFull: () => [RR(14, 2, 10, 98, 4), E(18, 122, 18, 27)],
    paddle: () => [RR(12, 2, 10, 150, 4), RR(2, 146, 30, 70, 12)],
  };

  return {
    STYLES, SPRITES, SIL, P, A,
    setStyle(s) { style = s; },
    get style() { return style; },
    paper() { return STYLES[style].paper; },
  };
})();
