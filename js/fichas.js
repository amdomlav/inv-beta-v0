/* INV BETA V0 · Fichas de inventario: alta, corrección, detalle y vistas del operario.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const PRECISION_OK = 15, ESPERA_GPS = 30000, MAX_FOTOS = 3;

  /* ================= Inicio del operario ================= */
  I.views.inicio = {
    render() {
      const uid = I.user.uid;
      const mias = [...I.S.fichas.values()].filter(f => f.creadoPor === uid);
      const c = k => mias.filter(f => !f.baja && f.validacion === k).length;
      const corregir = mias.filter(f => !f.baja && f.validacion === 'corregir');
      const zonas = (I.perfil.zonas || []);
      const hoy = I.hoy(); const parteHoy = I.S.partes.filter(p => p.fecha === hoy);
      const horasHoy = parteHoy.reduce((a, p) => a + I.num(p.horas), 0);
      return `<div class="stack">
        <h1>Hola, ${I.esc(I.perfil.nombre)}</h1>
        <button type="button" class="btn primary block" data-tab="nueva">+ Nueva ficha</button>
        <div class="kpis">
          <div class="kpi"><b>${mias.filter(f => !f.baja).length}</b><span>fichas registradas</span></div>
          <div class="kpi"><b>${c('pendiente')}</b><span>pendientes de revisar</span></div>
          <div class="kpi"><b>${c('validado')}</b><span>validadas</span></div>
          <div class="kpi"><b>${corregir.length}</b><span>a corregir</span></div>
        </div>
        ${I.S.pendientes ? `<div class="note warn">Tienes ${I.S.pendientes} cambios guardados en el móvil que se enviarán solos cuando haya conexión. No cierres sesión hasta que se envíen.</div>` : ''}
        ${corregir.length ? `<div class="card stack"><h2>Fichas que te ha devuelto la oficina</h2><ul class="list">${corregir.map(I.liFicha).join('')}</ul></div>` : ''}
        <div class="card stack"><h2>Mis zonas</h2>
          ${zonas.length ? `<ul class="list">${zonas.map(z => { const d = I.S.zonas.get(String(z)) || {}; return `<li data-act="verZona" data-z="${z}"><div><b>${z} · ${I.esc(d.nombre || '')}</b><br><span class="small muted">${I.esc(d.localizacion || '')}</span></div></li>`; }).join('')}</ul>`
            : '<p class="muted">La oficina todavía no te ha asignado ninguna zona. Puedes registrar fichas de almacén y tu parte de trabajo.</p>'}
        </div>
        <div class="card row" style="justify-content:space-between"><div><b>Parte de hoy</b><br><span class="small muted">${parteHoy.length} tareas · ${I.fmtNum(horasHoy)} h</span></div><button type="button" class="btn" data-tab="parte">Abrir parte</button></div>
      </div>`;
    }
  };
  I.acciones.verZona = el => I.go('mapa', { zona: Number(el.dataset.z) });

  I.liFicha = f => `<li data-act="verFicha" data-id="${f.id}">
      ${f.miniatura ? `<img class="thumb" src="${f.miniatura}" alt="">` : '<span class="thumb" aria-hidden="true"></span>'}
      <div style="flex:1;min-width:0"><b>${I.esc(f.elemento)}</b> <span class="small muted">${I.esc(f.codigo)}</span><br>
      <span class="small muted">${I.esc(I.catNombre(f.cat))} · ${f.tipo === 'via' ? I.esc(I.zonaNombre(f.zona)) : I.esc(I.almNombre(f.almacenId))}</span>
      ${f.validacion === 'corregir' && f.comentarioOficina ? `<br><span class="small" style="color:var(--bad)">${I.esc(f.comentarioOficina)}</span>` : ''}</div>
      <div class="right">${I.badgeValid(f)}${f._pend ? '<br><span class="small muted">por enviar</span>' : ''}</div></li>`;
  I.acciones.verFicha = el => I.verFicha(el.dataset.id);

  /* ================= Mis fichas ================= */
  I.views.misfichas = {
    render(p) {
      const filtro = p.v || '';
      const mias = [...I.S.fichas.values()].filter(f => f.creadoPor === I.user.uid && (!filtro || (filtro === 'baja' ? f.baja : (!f.baja && f.validacion === filtro))))
        .sort((a, b) => (I.ts(b.creadoEn) || new Date()) - (I.ts(a.creadoEn) || new Date()));
      const chip = (v, t) => `<button type="button" class="chip ${filtro === v ? 'on' : ''}" data-act="filtroMis" data-v="${v}">${t}</button>`;
      return `<div class="stack"><h1>Mis fichas</h1>
        <div class="chips">${chip('', 'Todas')}${chip('pendiente', 'Pendientes')}${chip('corregir', 'A corregir')}${chip('validado', 'Validadas')}</div>
        <div class="card">${mias.length ? `<ul class="list">${mias.map(I.liFicha).join('')}</ul>` : '<p class="muted">No hay fichas.</p>'}</div></div>`;
    }
  };
  I.acciones.filtroMis = el => I.go('misfichas', { v: el.dataset.v });

  /* ================= Mapa del operario ================= */
  I.views.mapa = I.views.mapa || {};
  I.mapaOperario = {
    render(p) {
      return `<div class="stack"><div class="row" style="justify-content:space-between"><h1>Mapa</h1>
        <button type="button" class="btn small" data-act="centrarMe">Dónde estoy</button></div>
        <div id="mapaOp" class="map"></div>${I.leyenda()}
        <p class="small muted">Ves tus fichas y las de tus zonas. Tu posición solo se consulta si pulsas «Dónde estoy» y no se guarda.</p></div>`;
    },
    after(p) {
      const m = I.nuevoMapa(I.$('#mapaOp')); I._mapaOp = m;
      const capas = I.dibujarZonas(m, I.perfil.zonas || []);
      const pts = [];
      for (const f of I.S.fichas.values()) { if (f.tipo !== 'via') continue; const mk = I.marcador(f, x => I.verFicha(x.id)); if (mk) { mk.addTo(m); pts.push([f.lat, f.lng]); } }
      const z = p.zona != null ? I.S.zonas.get(String(p.zona)) : null;
      if (z && z.contorno && z.contorno.length > 2) m.fitBounds(L.polygon(z.contorno.map(v => [v.lat, v.lng])).getBounds(), { padding: [20, 20] });
      else if (capas.length) m.fitBounds(L.featureGroup(capas).getBounds(), { padding: [20, 20] });
      else if (pts.length) m.fitBounds(pts, { padding: [30, 30], maxZoom: 18 });
    }
  };
  I.acciones.centrarMe = () => {
    if (!navigator.geolocation) return I.toast('Sin GPS en este navegador');
    navigator.geolocation.getCurrentPosition(p => {
      const m = I._mapaOp; if (!m || !m._mapPane) return;
      m.setView([p.coords.latitude, p.coords.longitude], 18);
      const c = L.circle([p.coords.latitude, p.coords.longitude], { radius: p.coords.accuracy, color: '#3d5a80', weight: 1, fillOpacity: .1 }).addTo(m);
      setTimeout(() => { try { c.remove(); } catch (e) {} }, 15000);
    }, () => I.toast('No se ha podido obtener tu posición'), { enableHighAccuracy: true, timeout: 15000 });
  };

  /* ================= Alta y corrección de fichas ================= */
  // Ubicación interna del almacén: pasillo, estantería y balda elegidos de listas
  const ubicPartes = u => { const t = String(u || ''), g = r => (t.match(r) || [])[1] || ''; return { pas: g(/P(\d+)/), est: g(/E(\d+)/), bal: g(/B(\d+)/) }; };
  const ubicTexto = F => [F.pas && 'P' + F.pas, F.est && 'E' + F.est, F.bal && 'B' + F.bal].filter(Boolean).join(' · ');
  const opcionesNum = (sel, n, txt) => `<option value="">${txt}</option>` + Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${String(sel) === String(i + 1) ? 'selected' : ''}>${i + 1}</option>`).join('');
  const nuevoFormulario = p => ({
    id: null, tipo: p.tipo || 'via', cat: '', elemId: '', otro: false, otroTexto: '',
    cantidad: 1, unidad: 'ud', estado: '', obs: '', direccion: '', dirPara: '',
    pas: '', est: '', bal: '',
    zona: (I.perfil.zonas || []).length === 1 ? I.perfil.zonas[0] : '',
    almacenId: p.almacenId || '', ubicInterna: '',
    gps: null, gpsMejor: null, gpsError: '', gpsInicio: Date.now(), manual: false,
    fotos: [], fotosBorrar: [], guardando: false
  });

  I.views.nueva = {
    keep: true,
    render(p) {
      if (!I.F || I.F._p !== p) {
        I.F = nuevoFormulario(p); I.F._p = p;
        if (p.editar) cargarParaEditar(p.editar);
      }
      return formHTML();
    },
    after() { pintarGPS(); if (I.F.tipo === 'via' && !I.F.id) arrancarGPS(); if (I.cargarDetector) I.cargarDetector().catch(() => {}); },
    refresh() { /* el formulario no se repinta con datos nuevos para no perder lo escrito */ }
  };

  async function cargarParaEditar(id) {
    const f = I.S.fichas.get(id); if (!f) return;
    Object.assign(I.F, {
      id, tipo: f.tipo, cat: f.cat,
      // Fichas anteriores al catálogo: se tratan como «Otro» con su texto, para que el operario elija el elemento correcto
      elemId: f.elemId && I.elemento(f.elemId) ? f.elemId : '', otro: !(f.elemId && I.elemento(f.elemId)), otroTexto: f.otro ? (f.otroTexto || f.elemento) : (f.elemId ? '' : f.elemento),
      cantidad: f.cantidad, unidad: f.unidad, estado: f.estado, obs: f.obs || '', direccion: f.direccion || '', dirPara: f.lat != null ? f.lat + ',' + f.lng : '', zona: f.zona ?? '',
      almacenId: f.almacenId || '', ...ubicPartes(f.ubicInterna), manual: !!f.manual,
      gps: f.lat != null ? { lat: f.lat, lng: f.lng, precision: f.precision } : null
    });
    I.F.gpsMejor = I.F.gps;
    try {
      const s = await I.db.collection(`fichas/${id}/fotos`).get();
      I.F.fotos = s.docs.map(d => ({ id: d.id, data: d.data().data, existente: true }));
    } catch (e) { I.F.fotos = []; }
    repintar();
  }

  function repintar() {
    if (I.view !== 'nueva') return;
    const y = window.scrollY; I.$('#app').innerHTML = formHTML(); pintarGPS(); window.scrollTo({ top: y });
  }

  function formHTML() {
    const F = I.F, esOfi = I.esOficina();
    const raiz = I.catRaiz(F.cat); const cat = I.CATS.find(k => k.c === raiz);
    const zonasOp = esOfi ? null : (I.perfil.zonas || []);
    const elems = F.cat.includes('.') ? I.elementosDe(F.cat) : [];
    const elemSel = !F.otro && F.elemId ? (I.elemento(F.elemId) || {}).elem : null;
    const almacenes = [...I.S.almacenes.values()];
    const chip = (act, val, on, txt) => `<button type="button" class="chip ${on ? 'on' : ''}" data-act="${act}" data-v="${I.esc(val)}">${txt}</button>`;
    return `<form class="stack" id="formFicha" autocomplete="off">
      <h1>${F.id ? 'Corregir ficha' : 'Nueva ficha'}</h1>
      ${F.id && I.S.fichas.get(F.id)?.comentarioOficina ? `<div class="note bad"><b>Comentario de la oficina:</b> ${I.esc(I.S.fichas.get(F.id).comentarioOficina)}</div>` : ''}
      ${!F.id ? `<div class="chips">${chip('fTipo', 'via', F.tipo === 'via', 'Vía pública')}${chip('fTipo', 'almacen', F.tipo === 'almacen', 'Almacén')}</div>` : ''}

      <div class="card stack"><h2>1. ¿Qué es?</h2>
        <div><span class="small muted">Categoría</span><div class="cats">${I.CATS.map(k => chip('fCat', k.c, raiz === k.c, `${k.c} ${I.esc(k.n)}`)).join('')}</div></div>
        ${cat && cat.sub.length ? `<div><span class="small muted">Subcategoría</span><div class="chips">${cat.sub.map(([c, n]) => chip('fSub', c, F.cat === c, `${c} ${I.esc(n)}`)).join('')}</div></div>` : ''}
        ${F.cat.includes('.') ? `<div><span class="small muted">Elemento</span><div class="chips elems">${elems.map(e => chip('fElem', e.id, F.elemId === e.id && !F.otro, `${I.esc(e.n)}${e.cientifico ? ` <i class="small">${I.esc(e.cientifico)}</i>` : ''}`)).join('')}${chip('fElem', '__otro', F.otro, 'Otro…')}</div>
          ${!elems.length ? '<p class="small muted">Esta subcategoría aún no tiene elementos en el catálogo. Elige «Otro» y descríbelo.</p>' : ''}</div>` : ''}
        ${F.otro ? `<label class="f"><span>Describe el elemento (obligatorio)</span><input type="text" name="otroTexto" maxlength="200" value="${I.esc(F.otroTexto)}" placeholder="${raiz === '1' ? 'Qué planta crees que es y cómo es (hojas, flor, tamaño)' : 'Qué es, material, tamaño…'}"></label>
          <p class="small muted">El administrador lo revisará y lo añadirá al catálogo para que la próxima vez solo tengas que elegirlo.</p>` : ''}
        ${elemSel && elemSel.cientifico ? `<p class="small">Más información: <a href="${I.wiki(elemSel.cientifico)}" target="_blank" rel="noopener">Wikipedia</a> · <a href="${I.gbif(elemSel.cientifico, elemSel.key)}" target="_blank" rel="noopener">GBIF</a></p>` : ''}
      </div>

      <div class="card stack"><h2>2. ¿Cuántos y cómo está?</h2>
        <div class="grid2"><div><span class="small muted">Cantidad${elemSel ? ` (${I.UNIDADES[F.unidad] || F.unidad})` : ''}</span>
          <div class="stepper"><button type="button" class="btn" data-act="fMenos" aria-label="Uno menos">−</button><input type="number" name="cantidad" min="0" step="any" inputmode="decimal" value="${I.esc(F.cantidad)}" aria-label="Cantidad"><button type="button" class="btn" data-act="fMas" aria-label="Uno más">+</button></div></div>
        ${elemSel ? '' : `<div><span class="small muted">Unidad</span><div class="chips">${Object.entries(I.UNIDADES).map(([k, t]) => chip('fUnidad', k, F.unidad === k, t)).join('')}</div></div>`}</div>
        <div><span class="small muted">Estado</span><div class="chips">${Object.entries(I.ESTADOS).map(([k, t]) => chip('fEstado', k, F.estado === k, `<span class="e-${k}">●</span> ${t}`)).join('')}</div></div>
      </div>

      ${F.tipo === 'via' ? `<div class="card stack"><h2>3. ¿Dónde está?</h2>
        <div id="gpsBox"></div>
        <label class="f"><span>Zona</span><select name="zona">${I.opcionesZonas(F.zona, zonasOp, 'Elige la zona')}</select></label>
        <div><span class="small muted">Dirección (se rellena sola con la posición)</span><div id="dirBox" class="dir">${F.direccion ? I.esc(F.direccion) : '<span class="muted">Se calculará al tener la posición…</span>'}</div></div>
      </div>` : `<div class="card stack"><h2>3. ¿En qué almacén?</h2>
        <div class="chips">${almacenes.map(a => chip('fAlm', a.id, F.almacenId === a.id, I.esc(a.nombre) + (a.restringido ? ' 🔒' : ''))).join('')}</div>
        ${F.almacenId && I.S.almacenes.get(F.almacenId)?.restringido && !I.esOficina() && !I.perfil.almacenRestringido ? '<div class="note bad">Este almacén es de acceso restringido y no tienes permiso para registrar en él.</div>' : ''}
        <div><span class="small muted">Ubicación dentro del almacén</span><div class="grid3">
          <select name="pas" aria-label="Pasillo">${opcionesNum(F.pas, 20, 'Pasillo')}</select><select name="est" aria-label="Estantería">${opcionesNum(F.est, 20, 'Estantería')}</select><select name="bal" aria-label="Balda">${opcionesNum(F.bal, 10, 'Balda')}</select></div></div>
      </div>`}

      <div class="card stack"><h2>4. Fotos</h2>
        <p class="small muted">Fotografía el objeto. Las caras y matrículas que salgan se tapan solas; si se escapa alguna, usa «Tapar». No fotografíes el interior de viviendas. Las fotos no se guardan en tu galería.</p>
        <div class="fotos">${F.fotos.map((f, i) => `<div class="x"><img src="${f.data}" alt="Foto ${i + 1}"><button type="button" data-act="fBorrarFoto" data-i="${i}" aria-label="Quitar foto">×</button><button type="button" class="tap" data-act="fTaparFoto" data-i="${i}">Tapar</button></div>`).join('')}</div>
        ${F.procesando > 0 ? '<p class="note">Protegiendo la foto (tapando caras y matrículas)…</p>' : F.fotos.length < MAX_FOTOS ? `<label class="btn"><input type="file" accept="image/*" capture="environment" id="inFoto" class="hidden">📷 Hacer foto (${F.fotos.length}/${MAX_FOTOS})</label>` : ''}
      </div>

      <div class="card stack"><h2>5. Observaciones (opcional)</h2>
        <textarea name="obs" maxlength="1000">${I.esc(F.obs)}</textarea></div>

      <div id="errores"></div>
      <button class="btn primary block" ${F.guardando ? 'disabled' : ''}>${F.id ? 'Guardar y enviar de nuevo' : 'Guardar ficha'}</button>
      ${F.id ? '<button type="button" class="btn block" data-act="fCancelar">Cancelar</button>' : ''}
    </form>`;
  }

  /* --- GPS en el formulario --- */
  function arrancarGPS() {
    pararGPS(); const F = I.F; F.gpsInicio = Date.now(); F.gpsError = '';
    I._gpsStop = I.gpsIniciar(fix => {
      if (!I.F || I.F !== F || F.manual) return;
      F.gps = fix;
      if (!F.gpsMejor || fix.precision <= F.gpsMejor.precision) F.gpsMejor = fix;
      // Si la zona está dibujada en el mapa, se propone sola
      if (F.tipo === 'via' && (F.zona === '' || F.zona == null)) {
        const z = I.zonaDePunto(fix.lat, fix.lng);
        if (z != null && (I.esOficina() || (I.perfil.zonas || []).includes(z))) { F.zona = z; const sel = I.$('#formFicha [name=zona]'); if (sel) sel.value = String(z); }
      }
      if (F.gpsMejor.precision <= 5) pararGPS();
      pintarGPS();
    }, err => { F.gpsError = err; pintarGPS(); });
    clearInterval(I._gpsTick); I._gpsTick = setInterval(pintarGPS, 1000);
    I._salirVista = () => { pararGPS(); I.F = null; };
  }
  function pararGPS() { if (I._gpsStop) { I._gpsStop(); I._gpsStop = null; } clearInterval(I._gpsTick); }

  function pintarGPS() {
    const box = I.$('#gpsBox'); if (!box || !I.F) return;
    const F = I.F, g = F.gpsMejor, espera = Math.max(0, Math.ceil((ESPERA_GPS - (Date.now() - F.gpsInicio)) / 1000));
    let html;
    if (F.manual && g) html = `<div class="gps ok"><i></i>Punto marcado a mano en el mapa. La oficina lo revisará.</div>`;
    else if (g && g.precision <= PRECISION_OK) html = `<div class="gps ok"><i></i>Posición lista · precisión ${g.precision} m</div>`;
    else if (g) html = `<div class="gps"><i></i>Afinando la posición · precisión ${g.precision} m${espera ? ` · espera ${espera} s` : ' · puedes guardar con aviso'}</div>`;
    else html = `<div class="gps"><i></i>${F.gpsError ? I.esc(F.gpsError) : 'Buscando señal GPS…'}</div>`;
    html += `<div class="row"><button type="button" class="btn small" data-act="fMapa">Marcar en el mapa</button>${!F.id || F.manual ? '<button type="button" class="btn small" data-act="fGpsOtra">Volver a medir</button>' : ''}</div>`;
    box.innerHTML = html;
    pedirDireccion();
  }
  // Dirección automática a partir de la posición (se repite solo si el punto se mueve unos 10 m)
  function pedirDireccion() {
    const F = I.F, g = F && F.gpsMejor; if (!g || F.tipo !== 'via') return;
    const clave = g.lat.toFixed(4) + ',' + g.lng.toFixed(4); if (F.dirPara === clave) return;
    F.dirPara = clave;
    I.direccionDe(g.lat, g.lng).then(d => {
      if (I.F !== F || F.dirPara !== clave || !d) return;
      F.direccion = d; const b = I.$('#dirBox'); if (b) b.textContent = d;
    });
  }
  I.acciones.fGpsOtra = () => { I.F.manual = false; I.F.gps = null; I.F.gpsMejor = null; arrancarGPS(); pintarGPS(); };
  I.acciones.fMapa = () => {
    const F = I.F;
    const m = I.modal(`<div class="stack"><h2>Toca el mapa donde está el elemento</h2><div id="mapaManual" class="map"></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-r="0">Cancelar</button><button type="button" class="btn primary" data-r="1" disabled>Usar este punto</button></div></div>`);
    const map = I.nuevoMapa(m.querySelector('#mapaManual'));
    I.dibujarZonas(map, I.esOficina() ? null : I.perfil.zonas);
    let p = F.gpsMejor ? [F.gpsMejor.lat, F.gpsMejor.lng] : null, mk = null;
    if (p) { map.setView(p, 18); mk = L.marker(p).addTo(map); m.querySelector('[data-r="1"]').disabled = false; }
    map.on('click', e => { p = [e.latlng.lat, e.latlng.lng]; if (mk) mk.setLatLng(p); else mk = L.marker(p).addTo(map); m.querySelector('[data-r="1"]').disabled = false; });
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      if (b.dataset.r === '1' && p) {
        pararGPS(); F.manual = true;
        F.gpsMejor = F.gps = { lat: +p[0].toFixed(7), lng: +p[1].toFixed(7), precision: 0 };
        const z = I.zonaDePunto(p[0], p[1]); if (z != null && (I.esOficina() || (I.perfil.zonas || []).includes(z))) F.zona = z;
      }
      I.cerrarModal(); leerCampos(); repintar();
    });
  };

  /* --- Botones de elección --- */
  const leerCampos = () => {
    const f = I.$('#formFicha'); if (!f || !I.F) return;
    ['otroTexto', 'cantidad', 'pas', 'est', 'bal', 'obs', 'zona'].forEach(k => { if (f[k]) I.F[k] = f[k].value; });
  };
  const elegir = (k, conv = v => v) => el => { leerCampos(); I.F[k] = conv(el.dataset.v); repintar(); };
  I.acciones.fTipo = el => { leerCampos(); I.F.tipo = el.dataset.v; repintar(); if (I.F.tipo === 'via') arrancarGPS(); else pararGPS(); };
  I.acciones.fCat = el => {
    leerCampos(); const v = el.dataset.v; if (I.catRaiz(I.F.cat) === v && I.F.cat.includes('.')) return;
    const cat = I.CATS.find(k => k.c === v);
    Object.assign(I.F, { cat: cat && cat.sub.length === 1 ? cat.sub[0][0] : v, elemId: '', otro: false });
    repintar();
  };
  I.acciones.fSub = el => { leerCampos(); if (I.F.cat !== el.dataset.v) Object.assign(I.F, { cat: el.dataset.v, elemId: '', otro: false }); repintar(); };
  I.acciones.fElem = el => {
    leerCampos(); const v = el.dataset.v;
    if (v === '__otro') Object.assign(I.F, { otro: true, elemId: '' });
    else { const e = (I.elemento(v) || {}).elem; Object.assign(I.F, { otro: false, elemId: v }); if (e && e.unidad) I.F.unidad = e.unidad; }
    repintar();
  };
  const paso = d => { leerCampos(); const u = I.F.unidad; const st = ['kg', 'l', 'm', 'm2'].includes(u) ? (I.num(I.F.cantidad) < 10 ? .5 : 1) : 1; I.F.cantidad = Math.max(0, Math.round((I.num(I.F.cantidad) + d * st) * 100) / 100); const i = I.$('#formFicha [name=cantidad]'); if (i) i.value = I.F.cantidad; };
  I.acciones.fMas = () => paso(1);
  I.acciones.fMenos = () => paso(-1);
  I.acciones.fUnidad = elegir('unidad');
  I.acciones.fEstado = elegir('estado');
  I.acciones.fAlm = elegir('almacenId');
  I.acciones.fTaparFoto = async el => {
    leerCampos(); const i = Number(el.dataset.i); const f = I.F.fotos[i]; if (!f) return;
    const t = await I.taparFoto(f.data, 'Tapar a mano'); if (!t || !t.cambiada || !I.F) return;
    if (f.existente) I.F.fotosBorrar.push(f.id);
    I.F.fotos[i] = { data: t.data, mini: await I.miniDe(t.data) }; repintar();
  };
  I.acciones.fBorrarFoto = el => { leerCampos(); const [f] = I.F.fotos.splice(Number(el.dataset.i), 1); if (f && f.existente) I.F.fotosBorrar.push(f.id); repintar(); };
  I.acciones.fCancelar = () => { pararGPS(); I.F = null; I.go('misfichas'); };
  document.addEventListener('change', async e => {
    if (e.target.id !== 'inFoto' || !I.F) return;
    const file = e.target.files && e.target.files[0]; if (!file) return;
    leerCampos();
    const F = I.F; F.procesando = (F.procesando || 0) + 1; repintar();
    try {
      const r = await I.procesarFoto(file); e.target.value = '';
      let foto = { data: r.data, mini: r.mini };
      // Caras y matrículas se tapan solas, en el móvil, antes de guardar la foto
      const tLento = setTimeout(() => I.toast('Preparando la protección de fotos (solo tarda la primera vez)…', 8000), 2500);
      try {
        const p = await I.protegerFoto(r.data); clearTimeout(tLento);
        if (p.caras || p.matriculas) {
          foto = { data: p.data, mini: await I.miniDe(p.data) };
          const t = []; if (p.caras) t.push(`${p.caras} cara${p.caras > 1 ? 's' : ''}`); if (p.matriculas) t.push(`${p.matriculas} matrícula${p.matriculas > 1 ? 's' : ''}`);
          I.toast('Tapado automáticamente: ' + t.join(' y '));
        }
      } catch (er) {
        clearTimeout(tLento); console.warn('protección', er);
        // Sin detector (por ejemplo, sin conexión la primera vez): la revisa el alumno a mano
        const t = await I.taparFoto(r.data, 'Revisa la foto', 'No se ha podido tapar automáticamente. Tapa tú las caras y matrículas que se vean.');
        if (!t) return;
        if (t.cambiada) foto = { data: t.data, mini: await I.miniDe(t.data) };
      }
      if (I.F === F) { F.fotos.push(foto); }
    }
    catch (err) { I.toast(err.message); }
    finally { F.procesando--; if (I.F === F) repintar(); }
  });

  /* --- Guardar --- */
  document.addEventListener('submit', e => {
    if (e.target.id !== 'formFicha') return;
    e.preventDefault(); leerCampos(); guardar();
  });

  async function miniaturaDe(F) {
    const f = F.fotos[0]; if (!f) return '';
    if (f.mini) return f.mini;
    return new Promise(res => { const img = new Image(); img.onload = () => { const k = 160 / Math.max(img.width, img.height); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .6)); }; img.onerror = () => res(''); img.src = f.data; });
  }

  async function guardar() {
    const F = I.F, err = [];
    const cantidad = I.num(F.cantidad, NaN);
    if (!F.cat) err.push('Elige la categoría.');
    else if (!F.cat.includes('.')) err.push('Elige también la subcategoría.');
    if (F.cat.includes('.') && !F.elemId && !F.otro) err.push('Elige el elemento, o «Otro» si no está en la lista.');
    if (F.otro && F.otroTexto.trim().length < 3) err.push('Has elegido «Otro»: describe el elemento.');
    if (!Number.isFinite(cantidad) || cantidad < 0) err.push('La cantidad no es válida.');
    if (!F.estado) err.push('Elige el estado.');
    if (F.procesando > 0) err.push('Espera un momento: se está protegiendo la foto.');
    else if (F.fotos.length < 1) err.push('Haz al menos una foto.');
    if (F.tipo === 'via') {
      if (!F.gpsMejor) err.push('Falta la posición. Espera al GPS o marca el punto en el mapa.');
      else if (!F.manual && F.gpsMejor.precision > PRECISION_OK && Date.now() - F.gpsInicio < ESPERA_GPS && !F.id) err.push(`El GPS aún está afinando (precisión ${F.gpsMejor.precision} m). Espera unos segundos.`);
      if (F.zona === '' || F.zona == null) err.push('Elige la zona.');
    } else {
      if (!F.almacenId) err.push('Elige el almacén.');
      const a = I.S.almacenes.get(F.almacenId);
      if (a && a.restringido && !I.esOficina() && !I.perfil.almacenRestringido) err.push('No tienes permiso para el almacén restringido.');
    }
    const box = I.$('#errores');
    if (err.length) { box.innerHTML = `<div class="note bad">${err.map(I.esc).join('<br>')}</div>`; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (F.tipo === 'via' && !F.manual && F.gpsMejor.precision > PRECISION_OK && !F.id) {
      if (!await I.confirmar(`La precisión del GPS es de ${F.gpsMejor.precision} m, peor de lo recomendado (${PRECISION_OK} m). ¿Guardar igualmente?`, 'Guardar')) return;
    }
    pararGPS();
    const db = I.db, uid = I.user.uid, FV = I.FV;
    const ref = F.id ? db.doc(`fichas/${F.id}`) : db.collection('fichas').doc();
    const g = F.gpsMejor || {};
    const el = F.otro ? null : (I.elemento(F.elemId) || {}).elem;
    if (F.tipo === 'via' && !F.direccion && g.lat != null) F.direccion = await Promise.race([I.direccionDe(g.lat, g.lng), new Promise(r => setTimeout(() => r(''), 2500))]) || '';
    const datos = {
      tipo: F.tipo, cat: F.cat, elemId: el ? F.elemId : '', otro: !el, otroTexto: el ? '' : F.otroTexto.trim().slice(0, 200),
      elemento: (el ? el.n : 'Otro: ' + F.otroTexto.trim()).slice(0, 120), cantidad, unidad: F.unidad, estado: F.estado,
      obs: F.obs.trim().slice(0, 1000),
      direccion: F.tipo === 'via' ? F.direccion.trim().slice(0, 200) : '',
      zona: F.tipo === 'via' ? Number(F.zona) : null,
      lat: F.tipo === 'via' ? g.lat : null, lng: F.tipo === 'via' ? g.lng : null, precision: F.tipo === 'via' ? g.precision : null,
      manual: F.tipo === 'via' ? !!F.manual : false,
      almacenId: F.tipo === 'almacen' ? F.almacenId : '', ubicInterna: F.tipo === 'almacen' ? ubicTexto(F) : '',
      especie: el && el.cientifico ? { comun: el.n.slice(0, 80), cientifico: el.cientifico.slice(0, 120), key: el.key || null } : null,
      miniatura: await miniaturaDe(F), nFotos: F.fotos.length,
      validacion: 'pendiente', actualizadoEn: FV.serverTimestamp(), actualizadoPor: uid
    };
    const b = db.batch();
    if (F.id) b.update(ref, datos);
    else b.set(ref, { ...datos, codigo: 'INV-' + ref.id.slice(0, 6).toUpperCase(), creadoPor: uid, creadoNombre: `${I.perfil.nombre} ${I.perfil.inicial}.`, creadoEn: FV.serverTimestamp(), baja: false, comentarioOficina: '', devoluciones: 0, stockMin: 0 });
    F.fotosBorrar.forEach(id => b.delete(ref.collection('fotos').doc(id)));
    F.fotos.forEach((f, i) => { if (!f.existente) b.set(ref.collection('fotos').doc(), { n: i, data: f.data }); });
    b.commit().then(() => I.toast('Ficha enviada a la oficina')).catch(er => { console.error(er); I.toast('La oficina no ha aceptado la ficha: ' + (er.code || er.message), 6000); });
    I.toast(navigator.onLine ? 'Ficha guardada' : 'Ficha guardada en el móvil. Se enviará al recuperar la conexión.');
    const tipo = F.tipo, alm = F.almacenId; I.F = null;
    if (F.id) I.go('misfichas'); else I.go('nueva', { tipo, almacenId: alm, t: Date.now() });
  }

  /* ================= Detalle de ficha (operario y oficina) ================= */
  I.verFicha = async id => {
    const f = I.S.fichas.get(id); if (!f) return;
    const esOfi = I.esOficina(), propia = f.creadoPor === I.user.uid;
    const esp = f.especie && f.especie.cientifico;
    const fila = (k, v) => v === '' || v == null ? '' : `<tr><th>${k}</th><td>${v}</td></tr>`;
    const m = I.modal(`<div class="stack">
      <div class="row" style="justify-content:space-between"><h2 style="margin:0">${I.esc(f.elemento)} <span class="small muted">${I.esc(f.codigo)}</span></h2>${I.badgeValid(f)}</div>
      ${f.validacion === 'corregir' && f.comentarioOficina ? `<div class="note bad"><b>Para corregir:</b> ${I.esc(f.comentarioOficina)}</div>` : ''}
      <div class="fotos" id="detFotos">${f.miniatura ? `<img src="${f.miniatura}" alt="">` : ''}</div>
      <table class="tbl">
        ${fila('Categoría', I.esc(I.catNombre(f.cat)))}
        ${f.otro && f.otroTexto ? fila('Descripción «Otro»', I.esc(f.otroTexto) + ' <span class="badge b-pendiente">Por catalogar</span>') : ''}
        ${esp ? fila('Especie', `${I.esc(f.especie.comun || '')} <i>${I.esc(f.especie.cientifico)}</i><br><a href="${I.wiki(f.especie.cientifico)}" target="_blank" rel="noopener noreferrer">Wikipedia</a> · <a href="${I.gbif(f.especie.cientifico, f.especie.key)}" target="_blank" rel="noopener noreferrer">GBIF</a>`) : ''}
        ${fila('Cantidad', `${I.fmtNum(I.num(f.cantidad))} ${I.UNIDADES[f.unidad] || ''}`)}
        ${fila('Estado', `<span class="e-${f.estado}">●</span> ${I.ESTADOS[f.estado] || ''}`)}
        ${f.tipo === 'via' ? fila('Zona', I.esc(I.zonaNombre(f.zona))) + fila('Dirección', I.esc(f.direccion)) +
          fila('Posición', `${f.lat}, ${f.lng} · ${f.manual ? 'marcada a mano' : `precisión ${f.precision} m`} · <a href="${I.osm(f.lat, f.lng)}" target="_blank" rel="noopener noreferrer">Ver en OpenStreetMap</a>`)
          : fila('Almacén', I.esc(I.almNombre(f.almacenId))) + fila('Ubicación', I.esc(f.ubicInterna)) + fila('Stock actual', `<b>${I.fmtNum(I.stock(f))}</b> ${I.UNIDADES[f.unidad] || ''}${I.num(f.stockMin) ? ` · mínimo ${I.fmtNum(I.num(f.stockMin))}` : ''}${I.bajoMinimo(f) ? ' <span class="badge b-corregir">Bajo mínimo</span>' : ''}`)}
        ${fila('Observaciones', I.esc(f.obs))}
        ${fila('Registrada por', `${I.esc(f.creadoNombre)} · ${I.fmtFechaHora(f.creadoEn)}`)}
        ${f.devoluciones ? fila('Devoluciones', f.devoluciones) : ''}
      </table>
      ${f.tipo === 'via' && f.lat != null ? '<div id="detMapa" class="map small"></div>' : ''}
      <div class="row" id="detAcciones">
        ${(propia && !f.baja && ['pendiente', 'corregir'].includes(f.validacion)) || esOfi ? '<button type="button" class="btn" data-d="editar">Editar</button>' : ''}
        ${f.tipo === 'almacen' && !f.baja ? '<button type="button" class="btn" data-d="mov">Movimiento</button>' : ''}
        ${esOfi && !f.baja && f.validacion !== 'validado' ? '<button type="button" class="btn primary" data-d="validar">Validar</button>' : ''}
        ${esOfi && !f.baja ? '<button type="button" class="btn" data-d="devolver">Devolver para corregir</button>' : ''}
        ${esOfi && f.tipo === 'via' && !f.baja ? '<button type="button" class="btn" data-d="mover">Mover punto</button>' : ''}
        ${esOfi && f.tipo === 'almacen' ? '<button type="button" class="btn" data-d="minimo">Stock mínimo</button>' : ''}
        ${esOfi ? `<button type="button" class="btn ${f.baja ? '' : 'danger'}" data-d="baja">${f.baja ? 'Reactivar' : 'Dar de baja'}</button>` : ''}
        <button type="button" class="btn" data-d="cerrar">Cerrar</button>
      </div></div>`);
    let map = null, mk = null;
    if (f.tipo === 'via' && f.lat != null) {
      map = I.nuevoMapa(m.querySelector('#detMapa')); map.setView([f.lat, f.lng], 18);
      I.dibujarZonas(map, [f.zona]); mk = L.marker([f.lat, f.lng]).addTo(map);
    }
    // Fichas guardadas sin conexión (sin dirección): la oficina la completa sola al abrirlas
    if (esOfi && f.tipo === 'via' && !f.direccion && f.lat != null && !f.baja) I.direccionDe(f.lat, f.lng).then(d => {
      if (!d) return; I.db.doc(`fichas/${id}`).update({ direccion: d, actualizadoEn: I.FV.serverTimestamp(), actualizadoPor: I.user.uid }).catch(() => {});
    });
    I.db.collection(`fichas/${id}/fotos`).orderBy('n').get().then(s => {
      const box = m.querySelector('#detFotos'); if (!box || !s.size) return;
      const fotos = s.docs.map(d => d.data().data), ids = s.docs.map(d => d.id), ns = s.docs.map(d => d.data().n);
      box.innerHTML = fotos.map((src, i) => `<button type="button" class="fotoBtn" data-i="${i}" aria-label="Ver foto ${i + 1} en grande"><img src="${src}" alt="Foto ${i + 1}"></button>`).join('');
      box.addEventListener('click', e => { const b = e.target.closest('.fotoBtn'); if (b) I.verFotos(fotos, Number(b.dataset.i), f.codigo, I.esOficina() ? taparOficina : null); });
      // La oficina puede tapar una foto ya enviada: se sustituye por la versión tapada y la original se borra
      const taparOficina = async (i, data, auto = false) => {
        const ref = I.db.doc(`fichas/${id}`), nueva = ref.collection('fotos').doc(), bt = I.db.batch();
        bt.set(nueva, { n: ns[i], data }); bt.delete(ref.collection('fotos').doc(ids[i]));
        if (i === 0) bt.update(ref, { miniatura: await I.miniDe(data), actualizadoEn: I.FV.serverTimestamp(), actualizadoPor: I.user.uid });
        try { await bt.commit(); ids[i] = nueva.id; fotos[i] = data; const im = box.querySelectorAll('img')[i]; if (im) im.src = data; if (!auto) I.toast('Foto tapada y guardada'); return true; }
        catch (er) { if (!auto) I.toast('No se ha podido guardar: ' + (er.code || er.message), 6000); return false; }
      };
      // Fotos enviadas antes de la protección automática: la oficina las protege sola al abrir la ficha
      if (I.esOficina() && I.protegerFoto) (async () => {
        let n = 0;
        for (let i = 0; i < fotos.length; i++) {
          try { const p = await I.protegerFoto(fotos[i]); if ((p.caras || p.matriculas) && await taparOficina(i, p.data, true)) n++; } catch (er) { console.warn('protección', er); break; }
        }
        if (n) I.toast(`Se ha${n > 1 ? 'n' : ''} protegido automáticamente ${n} foto${n > 1 ? 's' : ''} de esta ficha`);
      })();
    }).catch(() => {});

    const upd = extra => I.db.doc(`fichas/${id}`).update({ ...extra, actualizadoEn: I.FV.serverTimestamp(), actualizadoPor: I.user.uid })
      .then(() => {}).catch(er => I.toast('No se ha podido guardar: ' + (er.code || er.message), 5000));
    m.addEventListener('click', async e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const d = b.dataset.d;
      if (d === 'cerrar') return I.cerrarModal();
      if (d === 'editar') { I.cerrarModal(); I.F = null; return I.go('nueva', { editar: id }); }
      if (d === 'mov') { I.cerrarModal(); return I.nuevoMovimiento(id); }
      if (d === 'validar') { upd({ validacion: 'validado', validadoPor: I.user.uid, validadoEn: I.FV.serverTimestamp(), comentarioOficina: '' }); I.toast('Ficha validada'); return I.cerrarModal(); }
      if (d === 'devolver') {
        I.cerrarModal(); const t = await I.pedirTexto('Devolver para corregir', 'Qué tiene que corregir el operario', f.comentarioOficina || ''); if (!t) return;
        upd({ validacion: 'corregir', comentarioOficina: t.slice(0, 500), devoluciones: I.FV.increment(1) }); return I.toast('Ficha devuelta al operario');
      }
      if (d === 'baja') {
        if (!f.baja && !await I.confirmar('La ficha quedará como «baja». No se borra y se puede reactivar.', 'Dar de baja', true)) return;
        upd({ baja: !f.baja }); return I.cerrarModal();
      }
      if (d === 'minimo') {
        I.cerrarModal(); const t = await I.pedirTexto('Stock mínimo', `Cantidad mínima en ${I.UNIDADES[f.unidad] || ''} (0 = sin alerta)`, String(f.stockMin || 0)); if (t == null) return;
        upd({ stockMin: Math.max(0, I.num(t)) }); return;
      }
      if (d === 'mover' && map) {
        mk.dragging.enable(); I.toast('Arrastra el marcador al punto correcto');
        b.textContent = 'Guardar posición'; b.dataset.d = 'guardarPos'; b.classList.add('primary'); return;
      }
      if (d === 'guardarPos' && mk) {
        const p = mk.getLatLng();
        const dir = await I.direccionDe(p.lat, p.lng);
        upd({ lat: +p.lat.toFixed(7), lng: +p.lng.toFixed(7), movidoPor: I.user.uid, movidoEn: I.FV.serverTimestamp(), ...(dir ? { direccion: dir } : {}) });
        I.toast('Posición corregida'); return I.cerrarModal();
      }
    });
  };
})(window.INV);
