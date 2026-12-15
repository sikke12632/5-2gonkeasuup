/* 픽셀 트리 장면: 모든 그림을 정수 격자에 한 칸씩 찍는다 (곡선·흐림 없음) */
(() => {
  const CELL = 20, ORN = 18, TOP = 10;
  const INK = '#1a1433';
  const GREEN = ['#14503a', '#1f7a4a', '#2f9e58', '#5cc267'], TREE_LINE = '#0a2a22', HEM = '#0d3a2b';
  const SKY = ['#0b0f2b', '#101842', '#18265a', '#223a74'];
  const BULB_ON = ['#ff5a5f', '#ffd54f', '#5ad1ff', '#ff8fc0', '#7af0a8'];
  const BULB_OFF = ['#7a2f3a', '#7d6a2c', '#2f5f7d', '#7a4766', '#39755a'];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const hash = n => { n = Math.sin(n * 127.1 + 11.7) * 43758.5453; return n - Math.floor(n); };

  /* ---- 작은 그림판(레이어) ---- */
  const Layer = (w, h) => ({ w, h, d: new Array(w * h).fill(null) });
  const lset = (L, x, y, c) => { if (x >= 0 && y >= 0 && x < L.w && y < L.h) L.d[y * L.w + x] = c; };
  const lget = (L, x, y) => (x >= 0 && y >= 0 && x < L.w && y < L.h) ? L.d[y * L.w + x] : null;
  function outline(L, col) {
    const o = [];
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++)
      if (!L.d[y * L.w + x] && (lget(L, x - 1, y) || lget(L, x + 1, y) || lget(L, x, y - 1) || lget(L, x, y + 1))) o.push(y * L.w + x);
    o.forEach(i => L.d[i] = col);
    return L;
  }
  function stamp(ctx, L, x0, y0) {
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const c = L.d[y * L.w + x];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x0 + x, y0 + y, 1, 1); }
    }
  }
  function fromRows(rows, pal) {
    const L = Layer(rows[0].length + 2, rows.length + 2);
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) lset(L, x + 1, y + 1, pal[ch]); }));
    return L;
  }

  /* ---- 트리 모양 ---- */
  function treeGeom(rows) {
    const H = TOP + rows * CELL + 8;
    const tiers = Math.max(3, Math.min(6, Math.round(rows / 2.4)));
    const flare = 8;
    const base = y => Math.min(1 + y * 1.25, (y - TOP) / 2 + CELL / 2 + 3);
    const tierEnd = k => Math.round((k + 1) * H / tiers) - 1;
    const tierStart = k => k === 0 ? 0 : tierEnd(k - 1) + 1;
    const tierOf = y => { for (let k = 0; k < tiers; k++) if (y <= tierEnd(k)) return k; return tiers - 1; };
    const hw = y => { const k = tierOf(y), a = tierStart(k), b = tierEnd(k); return Math.round(base(y) + flare * (y - a) / (b - a)); };
    return { H, tiers, hw, tierOf, tierStart, tierEnd, maxHW: hw(H - 1) };
  }
  const tooth = (dx, k) => [1, 2, 3, 3, 3, 2, 1, 0][(((dx + k * 3) % 8) + 8) % 8];

  function buildTree(rows) {
    const g = treeGeom(rows), M = g.maxHW + 2, w = 2 * M + 1, h = g.H + 6;
    const L = Layer(w, h), tid = new Int8Array(w * h).fill(-1), edge = new Int16Array(w * h);
    for (let k = g.tiers - 1; k >= 0; k--) {
      const a = g.tierStart(k), b = g.tierEnd(k);
      for (let y = a; y <= b + 3; y++) {
        const d = Math.max(0, y - b), wy = g.hw(Math.min(y, b)) - d * 2;
        for (let dx = -wy; dx <= wy; dx++) {
          if (d > 0 && d > tooth(dx, k)) continue;
          const i = (y + 1) * w + M + dx; tid[i] = k; edge[i] = wy - Math.abs(dx);
        }
      }
    }
    const T = (x, y) => (x >= 0 && y >= 0 && x < w && y < h) ? tid[y * w + x] : -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = tid[y * w + x]; if (k < 0) continue;
      const ty = y - 1, dx = x - M, a = g.tierStart(k), b = g.tierEnd(k) + 3;
      const v = (ty - a) / (b - a), u = dx / Math.max(1, g.hw(Math.min(ty, g.tierEnd(k))));
      let lv = Math.floor((0.30 + 0.50 * v - 0.32 * u) * 3.3 + (bay(x, y) - 0.5) * 0.75);
      let col = null;
      if (k > 0) {              // 윗단 치맛자락 바로 아래 그늘
        if (T(x, y - 1) === k - 1) col = HEM;
        else if (T(x, y - 2) === k - 1) lv = 0;
        else if (T(x, y - 3) === k - 1) lv = Math.min(lv, 1) - 1;
      }
      const e = edge[y * w + x];
      if (!col && v > 0.45 && e <= (v > 0.8 ? 2 : 1)) col = dx < 0 ? '#ffffff' : '#d3e0f5';   // 가지 끝에 얹힌 눈
      if (!col && v > 0.8 && e === 3 && dx < 0 && hash(x * 3 + y) > 0.5) col = '#d3e0f5';
      L.d[y * w + x] = col || GREEN[Math.max(0, Math.min(3, lv))];
    }
    // 전구 줄
    const bulbs = [];
    for (let k = 0; k < g.tiers; k++) {
      const a = g.tierStart(k), b = g.tierEnd(k), W = g.hw(b);
      if (W < 16) continue;
      const yc = a + (b - a) * 0.52, sag = Math.min(6, 3 + W / 30);
      for (let dx = -W; dx <= W; dx++) {
        const yy = Math.round(yc + sag * (1 - (dx / W) * (dx / W)) - sag / 2) + 1, x = M + dx;
        if (T(x, yy) !== k || edge[yy * w + x] < 2) continue;
        L.d[yy * w + x] = HEM;
        if ((((dx + k * 4) % 10) + 10) % 10 === 0 && edge[yy * w + x] > 4) bulbs.push({ x: x - 1, y: yy + 1, c: (bulbs.length + k) % 5 });
      }
    }
    outline(L, TREE_LINE);
    return { L, M, g, bulbs };
  }

  const STAR = [
    '......1......',
    '.....112.....',
    '.....112.....',
    '....11222....',
    '1111112222222',
    '.11112222223.',
    '..112222233..',
    '...1222233...',
    '...1222233...',
    '..112222233..',
    '..1122.2233..',
    '.112.....233.',
    '.1.........3.'];
  const starLayer = on => outline(fromRows(STAR, on ? { 1: '#fff6c2', 2: '#ffd54f', 3: '#f2a900' } : { 1: '#a7adbd', 2: '#848a9b', 3: '#626879' }), on ? '#7a4a00' : '#2a2e40');

  function gift(w, h, col, dark, rib) {
    const L = Layer(w + 2, h + 5), mid = 1 + (w >> 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (y >= 3 && (x === 0 || x === w - 1)) continue;            // 뚜껑이 몸통보다 한 칸 넓다
      let c = x >= w - 3 ? dark : col;
      if (y === 3) c = dark;
      if (x === (w >> 1) - 1 || x === (w >> 1)) c = rib;
      lset(L, x + 1, y + 4, c);
    }
    [[-3, 1], [-2, 1], [-3, 2], [-2, 2], [1, 1], [2, 1], [1, 2], [2, 2], [-1, 2], [0, 2], [-1, 3], [0, 3], [-4, 2], [3, 2]].forEach(([dx, y]) => lset(L, mid + dx, y, rib));
    return outline(L, INK);
  }

  function snowman() {
    const L = Layer(26, 30), cx = 13;
    const ball = (cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) lset(L, cx + x, cy + y, (x + y > r * 0.75) ? '#c9d8f0' : '#ffffff'); };
    ball(21, 7); ball(10, 5);
    [[-2, 9], [2, 9], [0, 18], [0, 21], [0, 24]].forEach(([x, y]) => lset(L, cx + x, y, INK));
    lset(L, cx, 11, '#ff8a3d'); lset(L, cx + 1, 11, '#ff8a3d'); lset(L, cx + 2, 11, '#e06a1c');
    for (let x = -5; x <= 5; x++) { lset(L, cx + x, 14, '#e5484d'); lset(L, cx + x, 15, x > 2 ? '#b3262b' : '#e5484d'); }
    lset(L, cx + 3, 16, '#e5484d'); lset(L, cx + 4, 16, '#b3262b'); lset(L, cx + 3, 17, '#e5484d'); lset(L, cx + 4, 17, '#b3262b'); lset(L, cx + 3, 18, '#b3262b');
    for (let y = 1; y <= 4; y++) for (let x = -3; x <= 3; x++) lset(L, cx + x, y, y === 4 ? '#e5484d' : (x > 1 ? '#232742' : '#34395c'));
    for (let x = -5; x <= 5; x++) lset(L, cx + x, 5, x > 2 ? '#232742' : '#34395c');
    [[-8, 19], [-9, 18], [-10, 17], [-11, 16], [-10, 15], [8, 19], [9, 18], [10, 17], [11, 16], [11, 14], [10, 15]].forEach(([x, y]) => lset(L, cx + x, y, '#7a4b2a'));
    return outline(L, INK);
  }

  function pine(ctx, x, yb, hgt, col, snow) {
    for (let i = 0; i < hgt; i++) {
      const seg = i % 5, hwid = 1 + Math.floor(i / 5) * 1 + Math.floor(seg * 0.8);
      ctx.fillStyle = col; ctx.fillRect(x - hwid, yb - hgt + i, hwid * 2 + 1, 1);
      if (seg === 0 && i) { ctx.fillStyle = snow; ctx.fillRect(x - hwid, yb - hgt + i, Math.max(1, hwid), 1); }
    }
    ctx.fillStyle = snow; ctx.fillRect(x, yb - hgt, 1, 1);
  }

  function bulb(ctx, x, y, col, lit) {
    ctx.fillStyle = col; ctx.fillRect(x, y, 3, 3);
    if (lit) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); }
    ctx.fillStyle = '#0006'; ctx.fillRect(x + 2, y + 2, 1, 1);
  }

  /* ---- 장면 올리기 ---- */
  function mount(wrap, onLayout) {
    const bg = document.createElement('canvas'), fx = document.createElement('canvas');
    bg.className = fx.className = 'scn'; fx.style.zIndex = 3; fx.style.pointerEvents = 'none';
    wrap.prepend(fx); wrap.prepend(bg);
    const b = bg.getContext('2d'), f = fx.getContext('2d');
    let st = { rows: 4, done: false }, geo = null, tree = null, flakes = [], tick = 0, bulbs = [], starAt = null;

    function layout() {
      const dpr = window.devicePixelRatio || 1, r = wrap.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      tree = buildTree(st.rows);
      const g = tree.g, needH = g.H + 52, needW = 2 * g.maxHW + 16;
      const k = Math.max(1, Math.min(Math.floor(r.height * dpr / needH), Math.floor(r.width * dpr / needW)));
      const s = k / dpr, W = Math.ceil(r.width / s), H = Math.ceil(r.height / s);
      [bg, fx].forEach(c => { c.width = W; c.height = H; c.style.width = W * s + 'px'; c.style.height = H * s + 'px'; });
      const groundY = H - Math.max(20, Math.min(Math.round(H * 0.13), H - (g.H + 9) - 20));
      geo = { s, W, H, cx: W >> 1, y0: groundY - 9 - g.H, groundY };
      flakes = Array.from({ length: Math.round(W * H / 1500) }, (_, i) => ({ x: hash(i) * W, y: hash(i + 500) * H, v: 0.6 + hash(i + 900) * 1.2, p: hash(i + 77) * 40, far: i % 3 === 0 }));
      draw();
      onLayout && onLayout(geo);
    }

    function draw() {
      const { W, H, cx, y0, groundY } = geo, g = tree.g;
      // 하늘: 네 가지 남색을 점묘(디더)로 잇는다
      for (let y = 0; y < groundY + 4; y++) for (let x = 0; x < W; x++) {
        const lv = Math.max(0, Math.min(3, Math.floor(y / groundY * 3.4 + (bay(x, y) - 0.5) * 0.9)));
        b.fillStyle = SKY[lv]; b.fillRect(x, y, 1, 1);
      }
      // 별
      const ns = Math.round(W * groundY / 700);
      for (let i = 0; i < ns; i++) {
        const x = Math.floor(hash(i * 3 + 1) * W), y = Math.floor(hash(i * 3 + 2) * groundY * 0.8), t = hash(i * 3 + 3);
        b.fillStyle = t > 0.6 ? '#fff6c2' : '#8fa3d9'; b.fillRect(x, y, 1, 1);
        if (t > 0.9) { b.fillRect(x - 1, y, 3, 1); b.fillRect(x, y - 1, 1, 3); b.fillStyle = '#ffffff'; b.fillRect(x, y, 1, 1); }
      }
      // 달
      const mx = Math.round(W * 0.15), my = Math.round(groundY * 0.2), mr = 10;
      for (let y = -mr - 3; y <= mr + 3; y++) for (let x = -mr - 3; x <= mr + 3; x++) {
        const d2 = x * x + y * y;
        if (d2 <= mr * mr + mr * 0.6) { b.fillStyle = (x + y > mr * 0.9) ? '#e9d58f' : '#fff3c4'; b.fillRect(mx + x, my + y, 1, 1); }
        else if (d2 <= (mr + 3) * (mr + 3) && bay(mx + x, my + y) > 0.55) { b.fillStyle = '#2b3f7d'; b.fillRect(mx + x, my + y, 1, 1); }
      }
      [[-4, -3, 2], [2, 3, 2], [-2, 4, 1], [4, -4, 1]].forEach(([x, y, r]) => { b.fillStyle = '#e9d58f'; b.fillRect(mx + x, my + y, r + 1, r); });
      // 먼 언덕과 작은 나무
      const hill = (amp, off, per, ph, col) => { b.fillStyle = col; for (let x = 0; x < W; x++) { const y = Math.round(groundY - off - amp * Math.sin(x / per + ph) - amp * 0.4 * Math.sin(x / (per * 0.37) + ph * 2)); b.fillRect(x, y, 1, groundY - y + 4); } };
      hill(7, 12, 41, 1.3, '#56699f');
      for (let i = 0; i < Math.floor(W / 23); i++) {
        const x = Math.floor(hash(i + 40) * W); if (Math.abs(x - cx) < g.maxHW + 6) continue;
        const yb = Math.round(groundY - 12 - 7 * Math.sin(x / 41 + 1.3) - 2.8 * Math.sin(x / 15.17 + 2.6)) + 1;
        pine(b, x, yb, 9 + Math.floor(hash(i + 60) * 8), '#16284d', '#8fa3d9');
      }
      hill(5, 5, 29, 4.1, '#aebfe6');
      // 눈밭
      for (let x = 0; x < W; x++) {
        const top = groundY + Math.round(1.5 * Math.sin(x / 17) + Math.sin(x / 7.3));
        for (let y = top; y < H; y++) {
          const t = (y - groundY) / (H - groundY), lv = Math.floor(t * 2.6 + (bay(x, y) - 0.5) * 0.8);
          b.fillStyle = lv <= 0 ? '#ffffff' : lv === 1 ? '#e3ecfa' : '#c9d8f0'; b.fillRect(x, y, 1, 1);
        }
      }
      // 나무 그림자
      const rx = Math.round(g.maxHW * 0.85), gy = groundY + 6;
      for (let y = -4; y <= 4; y++) for (let x = -rx; x <= rx; x++)
        if ((x * x) / (rx * rx) + (y * y) / 16 <= 1) { b.fillStyle = ((x * x) / (rx * rx) + (y * y) / 16 > 0.6 && bay(x, y) > 0.5) ? '#c9d8f0' : '#b4c6e6'; b.fillRect(cx + x, gy + y, 1, 1); }
      // 눈사람
      if (W / 2 - g.maxHW > 44) stamp(b, snowman(), cx + g.maxHW + Math.min(26, Math.round((W / 2 - g.maxHW - 26) / 2)), groundY - 22);
      // 줄기
      const ty = y0 + g.H - 1;
      for (let y = 0; y < 14; y++) for (let x = -6; x <= 5; x++) {
        b.fillStyle = (x === -6 || x === 5) ? INK : x < -3 ? '#9a6238' : x < 2 ? '#7a4b2a' : '#553018';
        if ((x === -1 && y % 5 === 2) || (x === 0 && y % 5 === 3)) b.fillStyle = '#553018';
        b.fillRect(cx + x, ty + y, 1, 1);
      }
      b.fillStyle = '#ffffff'; b.fillRect(cx - 9, ty + 12, 18, 2); b.fillRect(cx - 7, ty + 11, 14, 1);
      b.fillStyle = '#c9d8f0'; b.fillRect(cx + 3, ty + 13, 6, 1);
      // 나무
      stamp(b, tree.L, cx - tree.M, y0 - 1);
      bulbs = tree.bulbs.map(q => ({ x: cx - tree.M + q.x, y: y0 - 1 + q.y, c: q.c }));
      bulbs.forEach(q => bulb(b, q.x, q.y, BULB_OFF[q.c], false));
      // 선물
      const gb = groundY + 8;
      const g1 = gift(17, 13, '#e5484d', '#b3262b', '#fff6c2'), g2 = gift(13, 10, '#4a7bd8', '#2f549f', '#ffd54f'), g3 = gift(11, 9, '#f0a93a', '#c57f1c', '#e5484d'), g4 = gift(15, 11, '#8e5bd0', '#633a9c', '#7af0a8');
      stamp(b, g1, cx - 30, gb - g1.h); stamp(b, g2, cx - 44, gb + 2 - g2.h);
      stamp(b, g3, cx + 9, gb - g3.h); stamp(b, g4, cx + 21, gb + 3 - g4.h);
      // 꼭대기 별
      const sl = starLayer(st.done); starAt = { x: cx - 7, y: y0 - 12 };
      stamp(b, sl, starAt.x, starAt.y);
    }

    function frame() {
      if (!geo) return;
      tick++;
      const { W, H } = geo;
      f.clearRect(0, 0, W, H);
      if (st.done) {
        const ph = Math.floor(tick / 5);
        bulbs.forEach((q, i) => { if ((i + ph) % 3) bulb(f, q.x, q.y, BULB_ON[(q.c + (ph >> 1)) % 5], true); });
        const sp = [[-3, 2], [17, 3], [7, -3], [-1, 12], [15, 13], [-5, 8], [19, 9]];
        f.fillStyle = '#fff6c2';
        sp.forEach(([x, y], i) => { if ((i + ph) % 3 === 0) { f.fillRect(starAt.x + x, starAt.y + y, 1, 1); if (i % 2) { f.fillRect(starAt.x + x - 1, starAt.y + y, 3, 1); f.fillRect(starAt.x + x, starAt.y + y - 1, 1, 3); } } });
      }
      flakes.forEach(q => {
        q.y += q.far ? q.v * 0.5 : q.v;
        if ((tick + (q.p | 0)) % 9 === 0) q.x += Math.sin((tick + q.p) / 14) > 0 ? 1 : -1;
        if (q.y >= H) { q.y = -1; q.x = Math.random() * W; }
        f.fillStyle = q.far ? '#9fb2e0' : '#ffffff'; f.fillRect(((q.x % W) + W) % W | 0, q.y | 0, 1, 1);
      });
    }
    setInterval(frame, 110);
    new ResizeObserver(layout).observe(wrap);
    layout();
    return {
      set(n) { if (n.rows === st.rows && n.done === st.done && geo) return geo; const re = n.rows !== st.rows || !geo; st = { ...n }; if (re) layout(); else draw(); return geo; },
      get geo() { return geo; }
    };
  }

  /* 장식 자리: 윗줄부터 1, 2, 3…개. [나무 가운데에서 가로 칸, 나무 꼭대기에서 세로 칸] */
  function slotList(n) {
    let rows = 3; while (rows * (rows + 1) / 2 < n) rows++;
    const pos = [];
    for (let r = 0; r < rows; r++) for (let j = 0; j <= r; j++) pos.push([-(r + 1) * CELL / 2 + j * CELL + 1, TOP + r * CELL + 1]);
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = pos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pos[i], pos[j]] = [pos[j], pos[i]]; }
    return { pos, rows };
  }

  /* 아이 그림(16×16)에 한 칸짜리 흰 테두리를 둘러 18×18 스티커로 */
  function sticker(src) {
    const c = document.createElement('canvas'); c.width = c.height = ORN;
    const x = c.getContext('2d'); x.drawImage(src, 1, 1);
    const im = x.getImageData(0, 0, ORN, ORN), a = (px, py) => (px < 0 || py < 0 || px >= ORN || py >= ORN) ? 0 : im.data[(py * ORN + px) * 4 + 3];
    x.fillStyle = '#fff8e7';
    for (let py = 0; py < ORN; py++) for (let px = 0; px < ORN; px++)
      if (!a(px, py) && (a(px - 1, py) || a(px + 1, py) || a(px, py - 1) || a(px, py + 1))) x.fillRect(px, py, 1, 1);
    return c;
  }

  window.PixelScene = { mount, slotList, sticker, ORN };
})();
