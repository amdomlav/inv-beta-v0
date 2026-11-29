/* INV BETA V0 · Núcleo: estado, Firebase, utilidades.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
window.INV = (() => {
  const CFG = window.INV_CONFIG || {};
  const I = {
    CFG, UFS: window.INV_UF, ZONAS0: window.INV_ZONAS, ALM0: window.INV_ALMACENES,
    fb: null, auth: null, db: null,
    user: null, perfil: null,
    S: { zonas: new Map(), almacenes: new Map(), fichas: new Map(), movimientos: [], partes: [], semanas: new Map(),
         usuarios: new Map(), config: {}, catalogo: null, pendientes: 0, online: navigator.onLine },
    subs: [], view: null, params: {}, maps: []
  };

  /* ---------- Utilidades ---------- */
  I.$ = (s, r = document) => r.querySelector(s);
  I.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  I.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  I.num = (v, d = 0) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : d; };
  I.fmtNum = n => (Math.round(n * 100) / 100).toLocaleString('es-ES');
  I.toast = (msg, ms = 2800) => {
    const t = I.$('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(I._tt); I._tt = setTimeout(() => t.classList.remove('on'), ms);
  };
  I.ts = v => v && typeof v.toDate === 'function' ? v.toDate() : (v instanceof Date ? v : null);
  I.fmtFecha = v => { const d = I.ts(v); return d ? d.toLocaleDateString('es-ES') : '—'; };
  I.fmtFechaHora = v => { const d = I.ts(v); return d ? d.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : 'pendiente de envío'; };
  I.iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  I.hoy = () => I.iso(new Date());
  I.lunes = isoDate => { const d = new Date(isoDate + 'T12:00:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return I.iso(d); };
  I.sumaDias = (isoDate, n) => { const d = new Date(isoDate + 'T12:00:00'); d.setDate(d.getDate() + n); return I.iso(d); };
  I.fmtDia = isoDate => new Date(isoDate + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  I.catNombre = c => {
    if (!c) return '';
    for (const k of I.CATS) {
      if (k.c === c) return `${k.c} ${k.n}`;
      for (const [sc, sn] of (k.sub || [])) if (sc === c) return `${sc} ${sn}`;
    }
    return c;
  };
  I.catRaiz = c => String(c || '').split('.')[0];
  I.zonaNombre = z => { if (z == null || z === '') return '—'; const d = I.S.zonas.get(String(z)); return d ? `${d.codigo} · ${d.nombre}` : `Zona ${z}`; };
  I.almNombre = id => (I.S.almacenes.get(id) || {}).nombre || id || '—';
  I.usuNombre = uid => { const u = I.S.usuarios.get(uid); return u ? `${u.nombre} ${u.inicial}.` : (uid === I.user?.uid && I.perfil ? `${I.perfil.nombre} ${I.perfil.inicial}.` : '—'); };
  I.ESTADOS = { bueno: 'Bueno', regular: 'Regular', malo: 'Malo', fuera: 'Fuera de servicio' };
  I.VALID = { pendiente: 'Pendiente', validado: 'Validado', corregir: 'A corregir' };
  I.UNIDADES = { ud: 'ud', m: 'm', m2: 'm²', kg: 'kg', l: 'l' };
  I.esOficina = () => I.perfil?.rol === 'oficina';
  I.esAdmin = () => I.perfil?.rol === 'admin';
  I.ROLES = { admin: 'Administrador', oficina: 'Oficina', operario: 'Operario' };

  /* ---------- Catálogo: categoría → subcategoría → elemento (lo mantiene el administrador) ---------- */
  // Catálogo inicial: las 9 categorías del informe AGAO0208. Las que no tenían subcategorías empiezan con «General».
  I.catalogoInicial = () => ({
    cats: window.INV_CATEGORIAS.map(k => ({ c: k.c, n: k.n, baja: false,
      subs: (k.sub || [[k.c + '.1', 'General']]).map(([c, n]) => ({ c, n, baja: false, elems: [] })) }))
  });
  const catActual = () => I.S.catalogo || I.catalogoInicial();
  // Lista plana compatible con el resto de la app: [{c, n, sub:[[c, n]]}]
  Object.defineProperty(I, 'CATS', { get: () => catActual().cats.filter(k => !k.baja).map(k => ({ c: k.c, n: k.n, sub: k.subs.filter(s => !s.baja).map(s => [s.c, s.n]) })) });
  I.catNodo = c => { for (const k of catActual().cats) { if (k.c === c) return { cat: k }; for (const s of k.subs) if (s.c === c) return { cat: k, sub: s }; } return null; };
  I.elementosDe = subC => { const n = I.catNodo(subC); return n && n.sub ? n.sub.elems.filter(e => !e.baja) : []; };
  I.elemento = id => { if (!id) return null; for (const k of catActual().cats) for (const s of k.subs) { const e = s.elems.find(x => x.id === id); if (e) return { cat: k, sub: s, elem: e }; } return null; };
  I.nuevoId = () => Math.random().toString(36).slice(2, 10);

  /* ---------- Dirección a partir de las coordenadas (geocodificación inversa) ---------- */
  // Primero CartoCiudad (IGN, Ministerio de Transportes); si falla, Nominatim (OpenStreetMap). Solo se envían las coordenadas del objeto.
  const cacheDir = new Map();
  I.direccionDe = async (lat, lng) => {
    if (!navigator.onLine || lat == null) return '';
    const k = lat.toFixed(5) + ',' + lng.toFixed(5); if (cacheDir.has(k)) return cacheDir.get(k);
    const opt = { referrerPolicy: 'no-referrer', credentials: 'omit' };
    const conTiempo = (u, ms = 6000) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(u, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };
    let dir = '';
    try {
      const r = await conTiempo(`https://www.cartociudad.es/geocoder/api/geocoder/reverseGeocode?lon=${lng}&lat=${lat}`);
      if (r.ok) { const j = await r.json(); if (j && j.address) dir = [[j.tip_via, j.address].filter(Boolean).join(' '), j.portalNumber ? String(j.portalNumber) : '', j.muni].filter(Boolean).join(', '); }
    } catch (e) {}
    if (!dir) try {
      const r = await conTiempo(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=es`);
      if (r.ok) { const j = await r.json(), a = j.address || {}; dir = [a.road || a.pedestrian || a.footway || a.path || a.square || a.park || '', a.house_number || '', a.town || a.village || a.city || ''].filter(Boolean).join(', '); }
    } catch (e) {}
    dir = dir.slice(0, 200); if (dir) cacheDir.set(k, dir);
    return dir;
  };

  /* Enlaces de botánica */
  I.wiki = nombre => `https://es.wikipedia.org/wiki/Especial:Buscar?search=${encodeURIComponent(nombre)}&go=Ir`;
  I.gbif = (nombre, key) => key ? `https://www.gbif.org/species/${encodeURIComponent(key)}` : `https://www.gbif.org/species/search?q=${encodeURIComponent(nombre)}`;
  I.osm = (lat, lng) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=19/${lat}/${lng}`;
  I.gbifSugerir = async q => {
    if (!q || q.length < 3 || !navigator.onLine) return [];
    try {
      const r = await fetch(`https://api.gbif.org/v1/species/suggest?q=${encodeURIComponent(q)}&limit=8&datasetKey=d7dddbf4-2cf0-4f39-9b2a-bb099caae36c`, { referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (!r.ok) return [];
      const j = await r.json();
      return j.filter(x => ['SPECIES', 'SUBSPECIES', 'VARIETY', 'GENUS'].includes(x.rank))
              .map(x => ({ key: x.key, nombre: x.canonicalName || x.scientificName, rango: x.rank, familia: x.family || '' }));
    } catch (e) { return []; }
  };

  /* ---------- Stock ---------- */
  I.stock = ficha => {
    let s = I.num(ficha.cantidad);
    for (const m of I.S.movimientos) {
      if (m.fichaId !== ficha.id) continue;
      if (m.tipo === 'entrada') s += m.cantidad; else if (m.tipo === 'salida') s -= m.cantidad; else s += m.cantidad;
    }
    return s;
  };
  I.bajoMinimo = f => f.tipo === 'almacen' && !f.baja && I.num(f.stockMin) > 0 && I.stock(f) < I.num(f.stockMin);

  /* ---------- Fotos: se reducen y se vuelven a codificar en el móvil (esto elimina los metadatos EXIF, incluida la posición) ---------- */
  I.procesarFoto = file => new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const hacer = (max, q) => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', q);
      };
      let max = 1280, q = .72, data = hacer(max, q);
      while (data.length > 400000 && max > 480) { max -= 200; q = Math.max(.5, q - .06); data = hacer(max, q); }
      res({ data, mini: hacer(160, .6) });
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se ha podido leer la imagen')); };
    img.src = url;
  });

  /* ---------- GPS: solo se lee cuando se está haciendo una ficha ---------- */
  I.gpsIniciar = (onFix, onError) => {
    if (!('geolocation' in navigator)) { onError('Este navegador no permite usar el GPS.'); return () => {}; }
    const id = navigator.geolocation.watchPosition(
      p => onFix({ lat: +p.coords.latitude.toFixed(7), lng: +p.coords.longitude.toFixed(7), precision: Math.round(p.coords.accuracy) }),
      e => onError(e.code === 1 ? 'Sin permiso de ubicación. Actívalo para esta página o marca el punto en el mapa.' : 'No hay señal GPS. Puedes marcar el punto en el mapa.'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    return () => navigator.geolocation.clearWatch(id);
  };

  /* Punto dentro de polígono (para proponer la zona) */
  I.zonaDePunto = (lat, lng) => {
    for (const z of I.S.zonas.values()) {
      const p = z.contorno; if (!p || p.length < 3) continue;
      let dentro = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [yi, xi] = [p[i].lat, p[i].lng], [yj, xj] = [p[j].lat, p[j].lng];
        if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) dentro = !dentro;
      }
      if (dentro) return z.codigo;
    }
    return null;
  };

  /* ---------- Firebase ---------- */
  I.iniciarFirebase = () => {
    if (!CFG.firebaseConfig) return false;
    I.fb = firebase.initializeApp(CFG.firebaseConfig);
    I.auth = firebase.auth();
    I.db = firebase.firestore();
    if (CFG.emulador) { I.auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); I.db.useEmulator('127.0.0.1', 8080); }
    I.db.settings({ ignoreUndefinedProperties: true, merge: true });
    I.db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    I.FV = firebase.firestore.FieldValue;
    return true;
  };
  I.correo = usuario => usuario.includes('@') ? usuario.trim() : `${usuario.trim().toLowerCase()}@${CFG.dominioUsuarios}`;

  I.parar = () => { I.subs.forEach(u => { try { u(); } catch (e) {} }); I.subs = []; };

  const actualizar = () => { if (I.onData) I.onData(); };
  const pend = new Map();
  const marcarPendientes = (clave, snap) => {
    pend.set(clave, snap.docs.filter(d => d.metadata.hasPendingWrites).length);
    I.S.pendientes = [...pend.values()].reduce((a, b) => a + b, 0);
    if (I.onSync) I.onSync();
  };
  const escuchar = (q, clave, fn) => {
    I.subs.push(q.onSnapshot({ includeMetadataChanges: true }, snap => { fn(snap); marcarPendientes(clave, snap); actualizar(); },
      err => {
        console.warn(clave, err);
        // Si los permisos acaban de cambiar (alta, zonas nuevas), se vuelve a suscribir unos segundos después.
        if (err.code === 'permission-denied' && (I._reintentos = (I._reintentos || 0) + 1) <= 5) { clearTimeout(I._tReint); I._tReint = setTimeout(() => I.user && I.perfil && I.suscribir(), 2500); }
        else if (err.code === 'permission-denied') I.toast('Sin permiso para leer ' + clave);
      }));
  };
  const aMapa = (map, snap) => { map.clear(); snap.forEach(d => map.set(d.id, { id: d.id, ...d.data({ serverTimestamps: 'estimate' }), _pend: d.metadata.hasPendingWrites })); };

  I.suscribir = () => {
    I.parar(); pend.clear(); I.S.pendientes = 0;
    const db = I.db, uid = I.user.uid, ofi = I.esOficina() || I.esAdmin();
    escuchar(db.collection('zonas'), 'zonas', s => aMapa(I.S.zonas, s));
    escuchar(db.collection('almacenes'), 'almacenes', s => aMapa(I.S.almacenes, s));
    I.subs.push(db.doc('config/centro').onSnapshot(d => { I.S.config = d.exists ? d.data() : {}; actualizar(); }, () => {}));
    I.subs.push(db.doc('catalogo/actual').onSnapshot(d => { I.S.catalogo = d.exists ? d.data() : null; actualizar(); }, () => {}));
    escuchar(db.collection('movimientos'), 'movimientos', s => { I.S.movimientos = s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); });
    if (ofi) {
      escuchar(db.collection('usuarios'), 'usuarios', s => aMapa(I.S.usuarios, s));
      escuchar(db.collection('fichas'), 'fichas', s => aMapa(I.S.fichas, s));
      if (I.esOficina()) {
        escuchar(db.collection('partes'), 'partes', s => { I.S.partes = s.docs.map(d => ({ id: d.id, ...d.data() })); });
        escuchar(db.collection('semanas'), 'semanas', s => aMapa(I.S.semanas, s));
      }
    } else {
      // Un operario solo recibe sus fichas, las de sus zonas y las del almacén (lo mismo que permiten las reglas).
      const partes = { mias: new Map(), alm: new Map() };
      const unir = () => { I.S.fichas.clear(); Object.values(partes).forEach(m => m.forEach((v, k) => I.S.fichas.set(k, v))); };
      escuchar(db.collection('fichas').where('creadoPor', '==', uid), 'fichas', s => { aMapa(partes.mias, s); unir(); });
      escuchar(db.collection('fichas').where('tipo', '==', 'almacen'), 'fichas-almacén', s => { aMapa(partes.alm, s); unir(); });
      (I.perfil.zonas || []).forEach(z => {
        partes['z' + z] = new Map();
        escuchar(db.collection('fichas').where('zona', '==', z), 'fichas-zona-' + z, s => { aMapa(partes['z' + z], s); unir(); });
      });
      escuchar(db.collection('partes').where('uid', '==', uid), 'partes', s => { I.S.partes = s.docs.map(d => ({ id: d.id, ...d.data() })); });
      escuchar(db.collection('semanas').where('uid', '==', uid), 'semanas', s => aMapa(I.S.semanas, s));
      I.S.usuarios.set(uid, { id: uid, ...I.perfil });
    }
  };

  /* Carga inicial de zonas, almacenes y datos del centro (solo oficina, una vez) */
  // Crea solo lo que falta: nunca sobrescribe zonas, almacenes ni datos del centro ya editados por la oficina.
  I.cargarDatosIniciales = async () => {
    const [zs, as, cf] = await Promise.all([I.db.collection('zonas').get(), I.db.collection('almacenes').get(), I.db.doc('config/centro').get()]);
    const hayZ = new Set(zs.docs.map(d => d.id)), hayA = new Set(as.docs.map(d => d.id));
    const b = I.db.batch(); let n = 0;
    I.ZONAS0.forEach(z => { if (!hayZ.has(String(z.c))) { n++; b.set(I.db.doc(`zonas/${z.c}`), { codigo: z.c, nombre: z.n, superficie: z.s, localizacion: z.l, disperso: !!z.disperso, contorno: null }); } });
    I.ALM0.forEach(a => { if (!hayA.has(a.id)) { n++; b.set(I.db.doc(`almacenes/${a.id}`), { nombre: a.n, direccion: a.l, refCatastral: a.rc, restringido: a.restringido, lat: null, lng: null }); } });
    const c0 = cf.exists ? cf.data() : {};
    const base = { especialidad: 'Instalación y mantenimiento de jardines y zonas verdes', centro: '06/EAL/019/25 – MONESTERIO II – AYUNTAMIENTO DE MONESTERIO', direccion: 'C/ Templarios, 17', localidad: 'Monesterio', provincia: 'Badajoz', monitor: '' };
    const falta = {}; Object.keys(base).forEach(k => { if (c0[k] == null || c0[k] === '' && base[k] !== '') falta[k] = base[k]; });
    if (Object.keys(falta).length) { n++; b.set(I.db.doc('config/centro'), falta, { merge: true }); }
    if (n) await b.commit();
    return n;
  };

  /* Cerrar sesión borrando lo guardado en el móvil */
  I.salir = async (forzar = false) => {
    if (!forzar && I.S.pendientes > 0) return false;
    I.parar();
    try { await I.auth.signOut(); } catch (e) {}
    try { await I.db.terminate(); await I.db.clearPersistence(); } catch (e) { console.warn('clearPersistence', e); }
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
    location.reload();
    return true;
  };

  return I;
})();
