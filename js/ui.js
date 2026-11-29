/* INV BETA V0 · Interfaz común: navegación, ventanas, mapas.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  I.views = {};          // nombre -> {titulo, render(params) -> html, after(params)}
  I.TABS_OPERARIO = [['inicio', 'Inicio'], ['nueva', 'Nueva ficha'], ['misfichas', 'Mis fichas'], ['mapa', 'Mapa'], ['almacen', 'Almacén'], ['parte', 'Parte']];
  I.TABS_OFICINA = [['mapa', 'Mapa'], ['fichas', 'Fichas'], ['almacen', 'Almacén'], ['partes', 'Partes'], ['zonas', 'Zonas'], ['usuarios', 'Usuarios'], ['exportar', 'Exportar'], ['ajustes', 'Ajustes']];

  I.pintarTabs = () => {
    const nav = I.$('#tabs'); const tabs = I.esOficina() ? I.TABS_OFICINA : I.TABS_OPERARIO;
    nav.innerHTML = tabs.map(([k, t]) => `<button type="button" data-tab="${k}" class="${I.view === k ? 'on' : ''}">${t}</button>`).join('');
    nav.classList.remove('hidden');
  };
  I.pintarCabecera = () => {
    const who = I.$('#who');
    who.innerHTML = I.perfil ? `${I.esc(I.perfil.nombre)} ${I.esc(I.perfil.inicial)}. · ${I.esOficina() ? 'Oficina' : 'Operario'}<br><button type="button" class="btn small" data-act="salir">Salir</button>` : '';
    I.pintarSync();
  };
  I.pintarSync = () => {
    const s = I.$('#sync'); if (!I.perfil) { s.classList.add('hidden'); return; }
    s.classList.remove('hidden');
    const on = navigator.onLine; const p = I.S.pendientes;
    s.className = 'sync ' + (on && !p ? 'ok' : 'off');
    s.querySelector('span').textContent = !on ? `Sin conexión${p ? ` · ${p} por enviar` : ''}` : (p ? `Enviando ${p}…` : 'Sincronizado');
  };
  window.addEventListener('online', () => I.pintarSync());
  window.addEventListener('offline', () => I.pintarSync());

  I.limpiarMapas = () => { I.maps.forEach(m => { try { m.stop(); m.off(); m.remove(); } catch (e) {} }); I.maps = []; };

  I.go = (view, params = {}) => {
    if (I._salirVista) { try { I._salirVista(); } catch (e) {} I._salirVista = null; }
    I.view = view; I.params = params;
    I.render(true);
    window.scrollTo({ top: 0 });
  };
  // Repinta la vista actual. Las vistas con formularios en curso pueden pedir no repintar con datos nuevos (keep=true).
  I.render = (forzar = false) => {
    const v = I.views[I.view]; if (!v) return;
    if (!forzar && v.keep) { if (v.refresh) v.refresh(I.params); return; }
    const scroll = window.scrollY;
    I.limpiarMapas();
    I.$('#app').innerHTML = v.render(I.params);
    I.pintarTabs();
    if (v.after) v.after(I.params);
    if (!forzar) window.scrollTo({ top: scroll });
  };
  let pendiente = null;
  I.onData = () => { clearTimeout(pendiente); pendiente = setTimeout(() => I.render(false), 120); };
  I.onSync = () => I.pintarSync();

  /* Ventana modal */
  I.modal = (html, onClose) => {
    I.cerrarModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    bg.addEventListener('click', e => { if (e.target === bg) I.cerrarModal(); });
    document.body.appendChild(bg); I._onCloseModal = onClose;
    const f = bg.querySelector('input,select,textarea,button'); if (f) f.focus();
    return bg.firstElementChild;
  };
  I.cerrarModal = () => {
    const m = I.$('#modal'); if (!m) return;
    (m._maps || []).forEach(x => { try { x.remove(); } catch (e) {} });
    m.remove(); if (I._onCloseModal) { const f = I._onCloseModal; I._onCloseModal = null; f(); }
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') I.cerrarModal(); });
  I.confirmar = (texto, si = 'Aceptar', peligro = false) => new Promise(res => {
    const m = I.modal(`<div class="stack"><p>${texto}</p><div class="row" style="justify-content:flex-end">
      <button type="button" class="btn ghost" data-r="0">Cancelar</button><button type="button" class="btn ${peligro ? 'danger' : 'primary'}" data-r="1">${I.esc(si)}</button></div></div>`, () => res(false));
    m.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; I._onCloseModal = null; I.cerrarModal(); res(b.dataset.r === '1'); });
  });
  I.pedirTexto = (titulo, etiqueta, valor = '') => new Promise(res => {
    const m = I.modal(`<form class="stack" data-f="pt"><h2>${I.esc(titulo)}</h2><label class="f"><span>${I.esc(etiqueta)}</span><textarea name="t" maxlength="500" required>${I.esc(valor)}</textarea></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">Aceptar</button></div></form>`, () => res(null));
    m.addEventListener('click', e => { if (e.target.closest('[data-r="0"]')) { I._onCloseModal = null; I.cerrarModal(); res(null); } });
    m.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const v = e.target.t.value.trim(); I._onCloseModal = null; I.cerrarModal(); res(v); });
  });

  /* Visor de fotos a pantalla completa (los navegadores no abren imágenes data: en otra pestaña) */
  I.verFotos = (fotos, i = 0, nombre = 'foto') => {
    const v = document.createElement('div'); v.className = 'visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    const pintar = () => {
      v.innerHTML = `<img src="${fotos[i]}" alt="Foto ${i + 1} de ${fotos.length}">
        <div class="visor-bar">
          ${fotos.length > 1 ? `<button type="button" class="btn" data-v="ant" aria-label="Anterior">‹</button><span>${i + 1} / ${fotos.length}</span><button type="button" class="btn" data-v="sig" aria-label="Siguiente">›</button>` : ''}
          <a class="btn" href="${fotos[i]}" download="${I.esc(nombre)}-${i + 1}.jpg">Descargar</a>
          <button type="button" class="btn primary" data-v="cerrar">Cerrar</button></div>`;
    };
    const cerrar = () => { v.remove(); document.removeEventListener('keydown', tecla, true); };
    const mover = d => { i = (i + d + fotos.length) % fotos.length; pintar(); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } else if (e.key === 'ArrowRight') mover(1); else if (e.key === 'ArrowLeft') mover(-1); };
    v.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { if (b.dataset.v === 'cerrar') cerrar(); else mover(b.dataset.v === 'sig' ? 1 : -1); } else if (e.target === v) cerrar(); });
    let x0 = null; v.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    v.addEventListener('touchend', e => { if (x0 == null || fotos.length < 2) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) mover(dx < 0 ? 1 : -1); x0 = null; });
    document.addEventListener('keydown', tecla, true);
    pintar(); document.body.appendChild(v);
  };

  /* Mapas */
  // Evita errores de Leaflet cuando una animación termina después de cerrar el mapa (al cambiar de pestaña o refrescar datos)
  L.Map.include({ _getMapPanePos() { return this._mapPane ? L.DomUtil.getPosition(this._mapPane) : new L.Point(0, 0); } });
  I.capaBase = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  });
  I.nuevoMapa = (el, opts = {}) => {
    const m = L.map(el, { zoomControl: true, ...opts }).setView(I.CFG.mapa.centro, I.CFG.mapa.zoom);
    I.capaBase().addTo(m);
    (el.closest('#modal') ? (el.closest('#modal')._maps = el.closest('#modal')._maps || []) : I.maps).push(m);
    setTimeout(() => { if (m._mapPane && m._loaded) try { m.invalidateSize(); } catch (e) {} }, 60);
    return m;
  };
  I.colorValid = { pendiente: '#b26a00', validado: '#2e7d4f', corregir: '#b3261e' };
  I.marcador = (f, onClick) => {
    if (f.lat == null || f.lng == null) return null;
    const mk = L.circleMarker([f.lat, f.lng], { radius: 7, weight: 2, color: '#ffffff', fillColor: f.baja ? '#888' : (I.colorValid[f.validacion] || '#555'), fillOpacity: .95 });
    mk.bindTooltip(`${I.esc(f.codigo)} · ${I.esc(f.elemento)}`);
    if (onClick) mk.on('click', () => onClick(f));
    return mk;
  };
  I.dibujarZonas = (map, codigos) => {
    const capas = [];
    for (const z of I.S.zonas.values()) {
      if (codigos && !codigos.includes(z.codigo)) continue;
      if (!z.contorno || z.contorno.length < 3) continue;
      const p = L.polygon(z.contorno.map(v => [v.lat, v.lng]), { color: '#2e7d4f', weight: 1.5, fillOpacity: .06 }).addTo(map);
      p.bindTooltip(`${z.codigo} · ${I.esc(z.nombre)}`); capas.push(p);
    }
    return capas;
  };
  I.leyenda = () => `<div class="row small muted"><span><span class="badge b-pendiente">Pendiente</span></span><span><span class="badge b-validado">Validado</span></span><span><span class="badge b-corregir">A corregir</span></span><span><span class="badge b-baja">Baja</span></span></div>`;

  I.badgeValid = f => f.baja ? '<span class="badge b-baja">Baja</span>' : `<span class="badge b-${f.validacion}">${I.VALID[f.validacion] || ''}</span>`;
  I.opcionesZonas = (sel, soloCodigos, vacia = 'Todas las zonas') => {
    const zs = [...I.S.zonas.values()].sort((a, b) => a.codigo - b.codigo).filter(z => !soloCodigos || soloCodigos.includes(z.codigo));
    return (vacia ? `<option value="">${vacia}</option>` : '') + zs.map(z => `<option value="${z.codigo}" ${String(sel) === String(z.codigo) ? 'selected' : ''}>${z.codigo} · ${I.esc(z.nombre)}</option>`).join('');
  };
  I.opcionesCats = (sel, vacia = 'Todas las categorías') => (vacia ? `<option value="">${vacia}</option>` : '') +
    I.CATS.map(k => `<option value="${k.c}" ${sel === k.c ? 'selected' : ''}>${k.c} ${I.esc(k.n)}</option>`).join('');
  I.opcionesUsuarios = (sel, vacia = 'Todos los operarios') => (vacia ? `<option value="">${vacia}</option>` : '') +
    [...I.S.usuarios.values()].filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre))
      .map(u => `<option value="${u.id}" ${sel === u.id ? 'selected' : ''}>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</option>`).join('');

  /* Delegación de eventos */
  I.acciones = {};   // data-act="nombre" -> fn(el, e)
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { I.go(t.dataset.tab); return; }
    const a = e.target.closest('[data-act]'); if (a && I.acciones[a.dataset.act]) { e.preventDefault(); I.acciones[a.dataset.act](a, e); }
  });
  I.acciones.salir = async () => {
    if (I.S.pendientes > 0) {
      const ok = await I.confirmar(`Hay <b>${I.S.pendientes}</b> cambios sin enviar porque no hay conexión. Si sales ahora se perderán. Conéctate a internet o a la wifi del centro y espera a ver «Sincronizado».`, 'Salir y perderlos', true);
      if (!ok) return;
      return I.salir(true);
    }
    const ok = await I.confirmar('Al salir se borran de este móvil todos los datos de la aplicación.', 'Salir');
    if (ok) I.salir(true);
  };
})(window.INV);
