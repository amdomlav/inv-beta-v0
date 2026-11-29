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
  I.verFotos = (fotos, i = 0, nombre = 'foto', onTapar = null) => {
    const v = document.createElement('div'); v.className = 'visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    const pintar = () => {
      v.innerHTML = `<img src="${fotos[i]}" alt="Foto ${i + 1} de ${fotos.length}">
        <div class="visor-bar">
          ${fotos.length > 1 ? `<button type="button" class="btn" data-v="ant" aria-label="Anterior">‹</button><span>${i + 1} / ${fotos.length}</span><button type="button" class="btn" data-v="sig" aria-label="Siguiente">›</button>` : ''}
          ${onTapar ? '<button type="button" class="btn" data-v="tapar">Tapar zona</button>' : ''}
          <a class="btn" href="${fotos[i]}" download="${I.esc(nombre)}-${i + 1}.jpg">Descargar</a>
          <button type="button" class="btn primary" data-v="cerrar">Cerrar</button></div>`;
    };
    const cerrar = () => { v.remove(); document.removeEventListener('keydown', tecla, true); };
    const mover = d => { i = (i + d + fotos.length) % fotos.length; pintar(); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } else if (e.key === 'ArrowRight') mover(1); else if (e.key === 'ArrowLeft') mover(-1); };
    v.addEventListener('click', async e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v === 'tapar') { const r = await I.taparFoto(fotos[i], 'Tapar zona de la foto'); if (r && r.cambiada && await onTapar(i, r.data)) { fotos[i] = r.data; pintar(); } return; } if (b) { if (b.dataset.v === 'cerrar') cerrar(); else mover(b.dataset.v === 'sig' ? 1 : -1); } else if (e.target === v) cerrar(); });
    let x0 = null; v.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    v.addEventListener('touchend', e => { if (x0 == null || fotos.length < 2) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) mover(dx < 0 ? 1 : -1); x0 = null; });
    document.addEventListener('keydown', tecla, true);
    pintar(); document.body.appendChild(v);
  };

  /* Tapar caras, matrículas y otros datos personales: se pixela en el propio móvil antes de enviar la foto */
  I.taparFoto = (src, titulo = 'Tapa caras y matrículas', auto = true) => new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      const hist = []; let cambios = 0;
      const v = document.createElement('div'); v.className = 'visor tapar'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
      v.innerHTML = `<p class="visor-txt"><b>${I.esc(titulo)}</b><br><span class="auto">Buscando personas y vehículos…</span><br>Si queda alguna persona, matrícula o el interior de una casa sin tapar, pasa el dedo por encima. Si está todo bien, pulsa «Listo».</p>
        <div class="tapar-box"></div>
        <div class="visor-bar"><button type="button" class="btn" data-v="deshacer" disabled>Deshacer</button><button type="button" class="btn ghost" data-v="cancelar">Cancelar</button><button type="button" class="btn primary" data-v="listo">Listo</button></div>`;
      v.querySelector('.tapar-box').appendChild(c);
      const bDes = v.querySelector('[data-v=deshacer]');
      const pos = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height }; };
      const bloque = Math.max(10, Math.round(Math.max(c.width, c.height) / 45));
      const pixelar = (x0, y0, x1, y1) => {
        let x = Math.max(0, Math.floor(Math.min(x0, x1) / bloque) * bloque), y = Math.max(0, Math.floor(Math.min(y0, y1) / bloque) * bloque);
        const X = Math.min(c.width, Math.max(x0, x1)), Y = Math.min(c.height, Math.max(y0, y1));
        for (let yy = y; yy < Y; yy += bloque) for (let xx = x; xx < X; xx += bloque) {
          const w = Math.min(bloque, c.width - xx), h = Math.min(bloque, c.height - yy);
          const d = ctx.getImageData(xx, yy, w, h).data; let r = 0, g = 0, b = 0; const n = d.length / 4;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
          ctx.fillStyle = `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`; ctx.fillRect(xx, yy, w, h);
        }
      };
      let p0 = null, guardada = null;
      c.addEventListener('pointerdown', e => { e.preventDefault(); c.setPointerCapture(e.pointerId); p0 = pos(e); guardada = ctx.getImageData(0, 0, c.width, c.height); });
      c.addEventListener('pointermove', e => { if (!p0) return; ctx.putImageData(guardada, 0, 0); const p = pos(e); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, bloque / 3); ctx.strokeRect(p0.x, p0.y, p.x - p0.x, p.y - p0.y); });
      c.addEventListener('pointerup', e => {
        if (!p0) return; const p = pos(e); ctx.putImageData(guardada, 0, 0);
        // Un toque sin arrastrar tapa un cuadrado alrededor del dedo
        const min = bloque * 4; let a = p0, b = p;
        if (Math.abs(p.x - p0.x) < bloque && Math.abs(p.y - p0.y) < bloque) { a = { x: p.x - min / 2, y: p.y - min / 2 }; b = { x: p.x + min / 2, y: p.y + min / 2 }; }
        hist.push(guardada); pixelar(a.x, a.y, b.x, b.y); cambios++; bDes.disabled = false; p0 = null;
      });
      const fin = r => { v.remove(); document.removeEventListener('keydown', tecla, true); res(r); };
      const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(null); } };
      v.addEventListener('click', e => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        if (b.dataset.v === 'deshacer') { if (hist.length) { ctx.putImageData(hist.pop(), 0, 0); cambios--; } bDes.disabled = !hist.length; }
        else if (b.dataset.v === 'cancelar') fin(null);
        else if (!cambios) fin({ data: src, cambiada: false });
        else {
          let q = .72, data = c.toDataURL('image/jpeg', q);
          while (data.length > 400000 && q > .45) { q -= .07; data = c.toDataURL('image/jpeg', q); }
          fin({ data, cambiada: true });
        }
      });
      document.addEventListener('keydown', tecla, true);
      document.body.appendChild(v);
      // Detección automática: tapa personas, caras y vehículos antes de que el usuario revise
      const aviso = v.querySelector('.auto'), bListo = v.querySelector('[data-v=listo]');
      if (I.detectarPrivado && auto) {
        bListo.disabled = true;
        const t0 = setTimeout(() => { aviso.textContent = 'Preparando el detector automático (solo tarda la primera vez)…'; }, 1500);
        I.detectarPrivado(c).then(zs => {
          clearTimeout(t0); if (!v.isConnected) return;
          if (zs.length) {
            hist.push(ctx.getImageData(0, 0, c.width, c.height)); zs.forEach(z => pixelar(z.x, z.y, z.x + z.w, z.y + z.h)); cambios++; bDes.disabled = false;
            const n = k => zs.filter(z => z.tipo === k).length, p = [];
            if (n('persona')) p.push(`${n('persona')} persona${n('persona') > 1 ? 's' : ''}`);
            if (n('vehiculo')) p.push(`${n('vehiculo')} vehículo${n('vehiculo') > 1 ? 's' : ''}`);
            if (n('cara')) p.push(`${n('cara')} cara${n('cara') > 1 ? 's' : ''}`);
            aviso.innerHTML = `<b class="ok">Tapado automáticamente: ${p.join(', ')}.</b> Revisa que no se haya escapado nada.`;
          } else aviso.textContent = 'No se han encontrado personas ni vehículos.';
        }).catch(er => { clearTimeout(t0); console.warn('detector', er); if (v.isConnected) aviso.innerHTML = '<b class="bad">No se ha podido usar el detector automático.</b> Revisa tú la foto.'; })
          .finally(() => { bListo.disabled = false; });
      } else aviso.textContent = '';
    };
    img.onerror = () => res(null);
    img.src = src;
  });
  I.miniDe = src => new Promise(res => { const img = new Image(); img.onload = () => { const k = 160 / Math.max(img.width, img.height); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .6)); }; img.onerror = () => res(''); img.src = src; });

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
