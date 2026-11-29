/* INV BETA V0 · Protección automática de las fotos: tapa CARAS y MATRÍCULAS.
   Todo se hace en el propio móvil con MediaPipe (Apache-2.0): la foto no sale del dispositivo para esto.
   - Caras: se buscan personas y, dentro de la cabeza de cada una, la cara (si está de espaldas no se tapa nada).
     También se buscan caras cercanas en la foto completa.
   - Matrículas: se buscan vehículos y, dentro de cada uno, la placa (rectángulo claro con caracteres).
     Si no se ve la matrícula, no se tapa nada.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const base = new URL('vendor/mediapipe/', document.baseURI).href;
  const VEHICULOS = ['car', 'truck', 'bus', 'motorcycle'];

  I.cargarDetector = () => I._detP || (I._detP = (async () => {
    const mp = await import(base + 'vision_bundle.mjs');
    const fs = await mp.FilesetResolver.forVisionTasks(base + 'wasm');
    const obj = await mp.ObjectDetector.createFromOptions(fs, {
      baseOptions: { modelAssetPath: base + 'efficientdet_lite0.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE', scoreThreshold: 0.3, maxResults: 25, categoryAllowlist: ['person', ...VEHICULOS]
    });
    const caras = await mp.FaceDetector.createFromOptions(fs, {
      baseOptions: { modelAssetPath: base + 'blaze_face_short_range.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE', minDetectionConfidence: 0.5
    });
    return { obj, caras };
  })().catch(e => { I._detP = null; throw e; }));

  /* Pixelado con cuadros proporcionados a la zona (pequeños, solo lo justo) */
  I.pixelarZona = (ctx, x0, y0, x1, y1, bloque) => {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const x = Math.max(0, Math.floor(Math.min(x0, x1))), y = Math.max(0, Math.floor(Math.min(y0, y1)));
    const X = Math.min(W, Math.ceil(Math.max(x0, x1))), Y = Math.min(H, Math.ceil(Math.max(y0, y1)));
    if (X - x < 2 || Y - y < 2) return;
    const b = Math.max(3, Math.round(bloque || Math.min(X - x, Y - y) / 6));
    const img = ctx.getImageData(x, y, X - x, Y - y), d = img.data, w = X - x, h = Y - y;
    for (let by = 0; by < h; by += b) for (let bx = 0; bx < w; bx += b) {
      let r = 0, g = 0, bl = 0, n = 0; const ex = Math.min(w, bx + b), ey = Math.min(h, by + b);
      for (let yy = by; yy < ey; yy++) for (let xx = bx; xx < ex; xx++) { const i = (yy * w + xx) * 4; r += d[i]; g += d[i + 1]; bl += d[i + 2]; n++; }
      r /= n; g /= n; bl /= n;
      for (let yy = by; yy < ey; yy++) for (let xx = bx; xx < ex; xx++) { const i = (yy * w + xx) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = bl; }
    }
    ctx.putImageData(img, x, y);
  };

  const recorte = (src, x, y, w, h, max, ampliar = true) => {
    const k = ampliar ? max / Math.max(w, h) : Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d', { willReadFrequently: true }).drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    return { c, k };
  };

  /* Busca la placa dentro del recorte de un vehículo: zona clara, alargada (≈ 4,7:1) y con muchos bordes verticales (caracteres) */
  function buscarMatricula(cv) {
    const W = cv.width, H = cv.height, d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const gris = new Float32Array(W * H), claro = new Uint8Array(W * H);
    let suma = 0;
    for (let i = 0; i < W * H; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; gris[i] = .299 * r + .587 * g + .114 * b; suma += gris[i]; }
    const media = suma / (W * H);
    for (let i = 0; i < W * H; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); claro[i] = (gris[i] > Math.max(100, media * 1.25) && mx - mn < 70) ? 1 : 0; }
    // Integrales de: bordes verticales fuertes, píxeles claros y píxeles oscuros
    const IE = new Float64Array((W + 1) * (H + 1)), IC = new Float64Array((W + 1) * (H + 1)), IO = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let se = 0, sc = 0, so = 0;
      for (let x = 0; x < W; x++) { const i = y * W + x;
        se += (x > 0 && x < W - 1 && Math.abs(gris[i + 1] - gris[i - 1]) > 30) ? 1 : 0; sc += claro[i]; so += (x > 0 && x < W - 1 && claro[i] === 0 && (claro[i - 1] || claro[i + 1])) ? 1 : 0;
        const j = (y + 1) * (W + 1) + x + 1; IE[j] = IE[j - W - 1] + se; IC[j] = IC[j - W - 1] + sc; IO[j] = IO[j - W - 1] + so; } }
    const area = (I, x, y, w, h) => I[(y + h) * (W + 1) + x + w] - I[y * (W + 1) + x + w] - I[(y + h) * (W + 1) + x] + I[y * (W + 1) + x];
    let mejor = null; const cands = [];
    for (let pw = Math.max(14, Math.round(W * .14)); pw <= W * .5; pw += Math.max(1, Math.round(W * .02))) {
      for (const ar of [3.2, 4, 4.7, 5.5]) {
        const ph = Math.round(pw / ar); if (ph < 5) continue; if (ph >= H) continue;
        const paso = W > 200 ? 2 : 1;
        for (let y = Math.round(H * .25); y + ph <= H; y += paso) for (let x = 0; x + pw <= W; x += paso) {
          const A = pw * ph, e = area(IE, x, y, pw, ph) / A, c = area(IC, x, y, pw, ph) / A, o = area(IO, x, y, pw, ph) / A;
          if (c < .45 || e < .15) continue;
          // bordes alrededor (arriba y abajo) más bajos que dentro: la placa destaca
          const m = Math.max(2, Math.round(ph * .6));
          const yA = Math.max(0, y - m), yB = Math.min(H - m, y + ph);
          const fuera = (area(IE, x, yA, pw, y - yA) + area(IE, x, yB, pw, Math.min(m, H - yB))) / Math.max(1, pw * ((y - yA) + Math.min(m, H - yB)));
          const cFuera = (area(IC, x, yA, pw, y - yA) + area(IC, x, yB, pw, Math.min(m, H - yB))) / Math.max(1, pw * ((y - yA) + Math.min(m, H - yB)));
          const s = e * 2 + c - fuera * 1.5 - cFuera * .5;
          if (s > 1) cands.push({ s, x, y, w: pw, h: ph });
          if (!mejor || s > mejor.s) mejor = { s, x, y, w: pw, h: ph };
        }
      }
    }
    if (!mejor || mejor.s < 1.25) return null;
    // Une las ventanas casi tan buenas que se solapan con la mejor: así se tapa la placa entera
    let { x: x0, y: y0 } = mejor, x1 = mejor.x + mejor.w, y1 = mejor.y + mejor.h;
    for (const k of cands) {
      if (k.s < mejor.s * .85) continue;
      const ix = Math.min(x1, k.x + k.w) - Math.max(x0, k.x), iy = Math.min(y1, k.y + k.h) - Math.max(y0, k.y);
      if (ix > 0 && iy > k.h * .5) { x0 = Math.min(x0, k.x); y0 = Math.min(y0, k.y); x1 = Math.max(x1, k.x + k.w); y1 = Math.max(y1, k.y + k.h); }
    }
    return { s: mejor.s, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // Devuelve zonas [{x,y,w,h,tipo:'cara'|'matricula'}] en píxeles del lienzo
  I.detectarPrivado = async canvas => {
    const det = await I.cargarDetector(); const zonas = [];
    const W = canvas.width, H = canvas.height;
    const caraEn = (cv, k, ox, oy) => det.caras.detect(cv).detections.forEach(r => {
      const b = r.boundingBox, dx = b.width * .15, dy = b.height * .25;
      zonas.push({ x: ox + (b.originX - dx) / k, y: oy + (b.originY - dy) / k, w: (b.width + 2 * dx) / k, h: (b.height + 2 * dy) / k, tipo: 'cara' });
    });
    // Caras cercanas en la foto completa
    { const { c, k } = recorte(canvas, 0, 0, W, H, 640); caraEn(c, k, 0, 0); }
    for (const r of det.obj.detect(canvas).detections) {
      const b = r.boundingBox, tipo = r.categories[0].categoryName;
      if (tipo === 'person') {
        // Cabeza: parte de arriba de la persona, ampliada para que la cara sea grande para el detector
        const hh = Math.max(b.height * .32, b.width * .9), x = Math.max(0, b.originX - b.width * .2), y = Math.max(0, b.originY - hh * .15);
        const w = Math.min(W - x, b.width * 1.4), h = Math.min(H - y, hh * 1.2);
        if (w < 8 || h < 8) continue;
        const { c, k } = recorte(canvas, x, y, w, h, 256); caraEn(c, k, x, y);
      } else {
        const x = Math.max(0, b.originX), y = Math.max(0, b.originY), w = Math.min(W - x, b.width), h = Math.min(H - y, b.height);
        if (w < 50 || h < 30) continue;
        const { c, k } = recorte(canvas, x, y, w, h, 400, false); const m = buscarMatricula(c);
        if (m) { const px = m.w * .12, py = m.h * .3; zonas.push({ x: x + (m.x - px) / k, y: y + (m.y - py) / k, w: (m.w + 2 * px) / k, h: (m.h + 2 * py) / k, tipo: 'matricula' }); }
      }
    }
    // Quitar caras repetidas (la misma cara encontrada en la foto completa y en la cabeza)
    const solapa = (a, b) => { const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); return ix * iy / Math.min(a.w * a.h, b.w * b.h); };
    return zonas.filter((z, i) => !zonas.some((o, j) => j < i && o.tipo === z.tipo && solapa(o, z) > .5));
  };

  /* Aplica la protección a una foto (dataURL) y devuelve {data, caras, matriculas} */
  I.protegerFoto = async src => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    const zs = await I.detectarPrivado(c);
    if (!zs.length) return { data: src, caras: 0, matriculas: 0 };
    zs.forEach(z => I.pixelarZona(ctx, z.x, z.y, z.x + z.w, z.y + z.h, z.tipo === 'matricula' ? Math.max(3, z.h / 2.2) : Math.max(4, Math.min(z.w, z.h) / 6)));
    let q = .72, data = c.toDataURL('image/jpeg', q);
    while (data.length > 400000 && q > .45) { q -= .07; data = c.toDataURL('image/jpeg', q); }
    return { data, caras: zs.filter(z => z.tipo === 'cara').length, matriculas: zs.filter(z => z.tipo === 'matricula').length };
  };
})(window.INV);
