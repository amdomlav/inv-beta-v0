/* INV BETA V0 · Detección automática de personas, caras y vehículos para taparlos en las fotos.
   Todo se hace en el propio móvil con MediaPipe (Apache-2.0): la foto no sale del dispositivo para esto.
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
      runningMode: 'IMAGE', scoreThreshold: 0.25, maxResults: 25, categoryAllowlist: ['person', ...VEHICULOS]
    });
    const caras = await mp.FaceDetector.createFromOptions(fs, {
      baseOptions: { modelAssetPath: base + 'blaze_face_short_range.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE', minDetectionConfidence: 0.5
    });
    return { obj, caras };
  })().catch(e => { I._detP = null; throw e; }));

  // Devuelve zonas [{x,y,w,h,tipo}] en píxeles del lienzo
  I.detectarPrivado = async canvas => {
    const d = await I.cargarDetector(); const zonas = [];
    const crecer = (b, k, tipo) => { const dx = b.width * k, dy = b.height * k; zonas.push({ x: b.originX - dx, y: b.originY - dy, w: b.width + 2 * dx, h: b.height + 2 * dy, tipo }); };
    for (const r of d.obj.detect(canvas).detections) {
      const c = r.categories[0].categoryName;
      crecer(r.boundingBox, .04, c === 'person' ? 'persona' : 'vehiculo');
    }
    for (const r of d.caras.detect(canvas).detections) crecer(r.boundingBox, .25, 'cara');
    return zonas;
  };
})(window.INV);
