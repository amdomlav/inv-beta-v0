/* INV BETA V0 · Panel de la oficina.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  /* ---------- Filtros comunes ---------- */
  const filtrar = (p, lista = [...I.S.fichas.values()]) => lista.filter(f =>
    (!p.tipo || f.tipo === p.tipo) && (p.zona === undefined || p.zona === '' || String(f.zona) === String(p.zona)) &&
    (!p.cat || I.catRaiz(f.cat) === p.cat) && (!p.val || (p.val === 'baja' ? f.baja : (!f.baja && f.validacion === p.val))) &&
    (!p.op || f.creadoPor === p.op) &&
    (!p.desde || (I.ts(f.creadoEn) || new Date()) >= new Date(p.desde + 'T00:00')) &&
    (!p.hasta || (I.ts(f.creadoEn) || new Date()) <= new Date(p.hasta + 'T23:59:59')) &&
    (!p.q || `${f.elemento} ${f.codigo} ${f.direccion} ${f.especie?.cientifico || ''} ${f.especie?.comun || ''}`.toLowerCase().includes(p.q.toLowerCase())));
  I.filtrarFichas = filtrar;
  const barraFiltros = (p, conTipo = true) => `<form class="row" id="filtros">
      ${conTipo ? `<select name="tipo" style="width:auto"><option value="">Vía pública y almacén</option><option value="via" ${p.tipo === 'via' ? 'selected' : ''}>Vía pública</option><option value="almacen" ${p.tipo === 'almacen' ? 'selected' : ''}>Almacén</option></select>` : ''}
      <select name="zona" style="width:auto">${I.opcionesZonas(p.zona)}</select>
      <select name="cat" style="width:auto">${I.opcionesCats(p.cat)}</select>
      <select name="val" style="width:auto"><option value="">Cualquier revisión</option>${Object.entries(I.VALID).map(([k, t]) => `<option value="${k}" ${p.val === k ? 'selected' : ''}>${t}</option>`).join('')}<option value="baja" ${p.val === 'baja' ? 'selected' : ''}>De baja</option></select>
      <select name="op" style="width:auto">${I.opcionesUsuarios(p.op)}</select>
      <input type="text" name="q" placeholder="Buscar" value="${I.esc(p.q || '')}" style="width:auto;flex:1;min-width:140px">
    </form>`;
  document.addEventListener('change', e => { const f = e.target.closest('#filtros'); if (!f) return; aplicar(f); });
  document.addEventListener('input', e => { const f = e.target.closest('#filtros'); if (!f || e.target.name !== 'q') return; clearTimeout(I._tf); I._tf = setTimeout(() => { aplicar(f); const q = I.$('#filtros [name=q]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 350); });
  document.addEventListener('submit', e => { if (e.target.id === 'filtros') { e.preventDefault(); aplicar(e.target); } });
  function aplicar(f) { const p = { ...I.params }; new FormData(f).forEach((v, k) => { p[k] = v; }); I.go(I.view, p); }

  /* ---------- Mapa ---------- */
  const mapaOficina = {
    render(p) {
      const fs = filtrar({ ...p, tipo: 'via' });
      const pend = [...I.S.fichas.values()].filter(f => !f.baja && f.validacion === 'pendiente').length;
      const solicitudes = [...I.S.usuarios.values()].filter(u => !u.activo).length;
      const alertas = [...I.S.fichas.values()].filter(I.bajoMinimo).length;
      return `<div class="stack">
        ${!I.S.zonas.size ? `<div class="note warn">Todavía no se han cargado las zonas ni los almacenes. <button type="button" class="btn small primary" data-act="cargarIniciales">Cargar datos iniciales</button></div>` : ''}
        <div class="kpis">
          <div class="kpi"><b>${[...I.S.fichas.values()].filter(f => !f.baja && f.tipo === 'via').length}</b><span>elementos en vía pública</span></div>
          <div class="kpi"><b>${pend}</b><span>fichas por revisar</span></div>
          <div class="kpi"><b>${[...I.S.fichas.values()].filter(f => !f.baja && f.validacion === 'corregir').length}</b><span>devueltas a corregir</span></div>
          <div class="kpi"><b>${alertas}</b><span>alertas de stock</span></div>
          <div class="kpi"><b>${solicitudes}</b><span>altas pendientes</span></div>
        </div>
        ${barraFiltros(p, false)}
        <div class="split"><div class="stack"><div id="mapaOfi" class="map" style="height:68vh"></div>${I.leyenda()}</div>
          <div class="card stack" style="max-height:72vh;overflow:auto"><h2>${fs.length} fichas</h2>
            <ul class="list">${fs.sort((a, b) => (I.ts(b.creadoEn) || new Date()) - (I.ts(a.creadoEn) || new Date())).slice(0, 200).map(I.liFicha).join('')}</ul></div></div>
      </div>`;
    },
    after(p) {
      const m = I.nuevoMapa(I.$('#mapaOfi'));
      const capas = I.dibujarZonas(m, p.zona !== undefined && p.zona !== '' ? [Number(p.zona)] : null);
      const pts = [];
      filtrar({ ...p, tipo: 'via' }).forEach(f => { const mk = I.marcador(f, x => I.verFicha(x.id)); if (mk) { mk.addTo(m); pts.push([f.lat, f.lng]); } });
      for (const a of I.S.almacenes.values()) if (a.lat != null) L.marker([a.lat, a.lng], { title: a.nombre }).addTo(m).bindTooltip('Almacén · ' + I.esc(a.nombre));
      if (pts.length) m.fitBounds(pts, { padding: [30, 30], maxZoom: 18 });
      else if (capas.length) m.fitBounds(L.featureGroup(capas).getBounds());
    }
  };
  I.views.mapa = { render: p => (I.esOficina() ? mapaOficina : I.mapaOperario).render(p), after: p => (I.esOficina() ? mapaOficina : I.mapaOperario).after(p) };
  I.acciones.cargarIniciales = async () => {
    try { const n = await I.cargarDatosIniciales(); I.toast(n ? 'Datos iniciales añadidos' : 'Ya estaba todo cargado. No se ha cambiado nada.'); }
    catch (er) { I.toast('Error: ' + (er.code || er.message), 6000); }
  };

  /* ---------- Fichas (tabla) ---------- */
  I.views.fichas = {
    render(p) {
      const fs = filtrar(p).sort((a, b) => (I.ts(b.creadoEn) || new Date()) - (I.ts(a.creadoEn) || new Date()));
      return `<div class="stack"><div class="row" style="justify-content:space-between"><h1>Fichas</h1><button type="button" class="btn primary" data-act="nuevaOfi">+ Nueva ficha</button></div>
        ${barraFiltros(p)}
        <div class="card scroll"><table class="tbl"><thead><tr><th></th><th>Código</th><th>Elemento</th><th>Categoría</th><th>Zona / almacén</th><th class="right">Cant.</th><th>Estado</th><th>Operario</th><th>Fecha</th><th>Revisión</th></tr></thead><tbody>
        ${fs.slice(0, 500).map(f => `<tr class="click" data-act="verFicha" data-id="${f.id}"><td>${f.miniatura ? `<img src="${f.miniatura}" alt="" style="width:36px;height:36px;object-fit:cover;border-radius:6px">` : ''}</td>
          <td>${I.esc(f.codigo)}</td><td>${I.esc(f.elemento)}${f.especie?.cientifico ? `<br><i class="small muted">${I.esc(f.especie.cientifico)}</i>` : ''}</td><td>${I.esc(I.catNombre(f.cat))}</td>
          <td>${f.tipo === 'via' ? I.esc(I.zonaNombre(f.zona)) : I.esc(I.almNombre(f.almacenId))}</td><td class="right">${I.fmtNum(I.num(f.cantidad))} ${I.UNIDADES[f.unidad] || ''}</td>
          <td><span class="e-${f.estado}">●</span> ${I.ESTADOS[f.estado] || ''}</td><td>${I.esc(f.creadoNombre)}</td><td>${I.fmtFecha(f.creadoEn)}</td><td>${I.badgeValid(f)}${f.manual ? '<br><span class="small muted">punto manual</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="10" class="muted">No hay fichas con estos filtros.</td></tr>'}
        </tbody></table>${fs.length > 500 ? `<p class="small muted">Se muestran 500 de ${fs.length}. Usa los filtros o exporta.</p>` : ''}</div></div>`;
    }
  };
  I.acciones.nuevaOfi = () => { I.F = null; I.go('nueva', { tipo: 'via' }); };

  /* ---------- Partes y evaluación ---------- */
  I.views.partes = {
    render(p) {
      const semana = p.semana || I.lunes(I.hoy());
      const alumnos = [...I.S.usuarios.values()].filter(u => u.activo && u.rol === 'operario').sort((a, b) => a.nombre.localeCompare(b.nombre));
      const uid = p.uid || (alumnos[0] && alumnos[0].id);
      const fin = new Date(I.sumaDias(semana, 7) + 'T00:00'), ini = new Date(semana + 'T00:00');
      const resumen = alumnos.map(u => {
        const ps = I.partesDe(u.id, semana), sd = I.semanaDoc(u.id, semana);
        const fichas = [...I.S.fichas.values()].filter(f => f.creadoPor === u.id && (I.ts(f.creadoEn) || new Date()) >= ini && (I.ts(f.creadoEn) || new Date()) < fin);
        const val = fichas.filter(f => f.validacion === 'validado'), prim = val.filter(f => !f.devoluciones);
        return { u, horas: ps.reduce((a, x) => a + I.num(x.horas), 0), tareas: ps.length, fichas: fichas.length, validadas: val.length, primera: prim.length, corregir: fichas.filter(f => f.validacion === 'corregir').length, sd };
      });
      const sel = alumnos.find(a => a.id === uid); const sd = uid ? I.semanaDoc(uid, semana) : {};
      return `<div class="stack"><h1>Partes de trabajo y evaluación</h1>
        <div class="row"><button type="button" class="btn small ghost" data-act="ofiSemana" data-v="${I.sumaDias(semana, -7)}">‹</button>
          <b>Semana del ${new Date(semana + 'T12:00').toLocaleDateString('es-ES')}</b>
          <button type="button" class="btn small ghost" data-act="ofiSemana" data-v="${I.sumaDias(semana, 7)}">›</button></div>
        <div class="card scroll"><table class="tbl"><thead><tr><th>Alumno/a</th><th class="right">Horas</th><th class="right">Tareas</th><th class="right">Fichas</th><th class="right">Validadas</th><th class="right">A la primera</th><th class="right">A corregir</th><th>VºBº alumno</th><th>VºBº monitor</th></tr></thead><tbody>
          ${resumen.map(r => `<tr class="click ${r.u.id === uid ? 'on' : ''}" data-act="ofiAlumno" data-v="${r.u.id}"><td><b>${I.esc(r.u.nombre)} ${I.esc(r.u.inicial)}.</b></td><td class="right">${I.fmtNum(r.horas)}</td><td class="right">${r.tareas}</td><td class="right">${r.fichas}</td><td class="right">${r.validadas}</td><td class="right">${r.validadas ? Math.round(100 * r.primera / r.validadas) + ' %' : '—'}</td><td class="right">${r.corregir}</td><td>${r.sd.vbAlumno ? '✓' : '—'}</td><td>${r.sd.vbMonitor ? '✓' : '—'}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">No hay operarios activos.</td></tr>'}
        </tbody></table></div>
        ${sel ? `<div class="card stack"><div class="row" style="justify-content:space-between"><h2>${I.esc(sel.nombre)} ${I.esc(sel.inicial)}.</h2><button type="button" class="btn" data-act="pdfParte" data-u="${uid}" data-s="${semana}">PDF del parte</button></div>
          ${I.tablaParte(uid, semana, false)}
          ${sd.obsAlumno ? `<div class="note"><b>Observaciones del alumnado:</b> ${I.esc(sd.obsAlumno)}</div>` : ''}
          <form class="stack" id="formVB" data-u="${uid}" data-s="${semana}">
            <label class="f"><span>Observaciones del responsable</span><textarea name="obs" maxlength="1000">${I.esc(sd.obsResponsable || '')}</textarea></label>
            <label class="check"><input type="checkbox" name="vb" ${sd.vbMonitor ? 'checked' : ''}> Visto bueno del monitor (cierra la semana para el alumno)</label>
            <button class="btn primary">Guardar</button></form></div>` : ''}
      </div>`;
    }
  };
  I.acciones.ofiSemana = el => I.go('partes', { ...I.params, semana: el.dataset.v });
  I.acciones.ofiAlumno = el => I.go('partes', { ...I.params, uid: el.dataset.v });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'formVB') return; e.preventDefault();
    const f = e.target, uid = f.dataset.u, semana = f.dataset.s, id = I.semanaId(uid, semana);
    const datos = { obsResponsable: f.obs.value.trim().slice(0, 1000), vbMonitor: f.vb.checked, vbMonitorEn: f.vb.checked ? I.FV.serverTimestamp() : null };
    const ref = I.db.doc(`semanas/${id}`);
    (I.S.semanas.has(id) ? ref.update(datos) : ref.set({ uid, semana, ...datos })).then(() => I.toast('Guardado')).catch(er => I.toast('Error: ' + (er.code || er.message), 5000));
  });

  /* ---------- Zonas ---------- */
  I.views.zonas = {
    render() {
      const zs = [...I.S.zonas.values()].sort((a, b) => a.codigo - b.codigo);
      const ops = [...I.S.usuarios.values()].filter(u => u.activo && u.rol === 'operario');
      return `<div class="stack"><h1>Zonas de actuación</h1>
        <p class="muted small">Dibuja el contorno de cada zona sobre el mapa para verla en el panel y proponer la zona automáticamente. Las zonas de elementos repartidos (jardineras, arbolado disperso) no necesitan contorno. La asignación de operarios se hace en «Usuarios».</p>
        <div class="card scroll"><table class="tbl"><thead><tr><th>Código</th><th>Zona</th><th>Superficie (m²)</th><th>Localización</th><th>Operarios</th><th class="right">Fichas</th><th></th></tr></thead><tbody>
        ${zs.map(z => `<tr><td><b>${z.codigo}</b></td><td>${I.esc(z.nombre)}</td><td>${I.esc(z.superficie)}</td><td class="small">${I.esc(z.localizacion)}</td>
          <td class="small">${ops.filter(u => (u.zonas || []).includes(z.codigo)).map(u => I.esc(`${u.nombre} ${u.inicial}.`)).join(', ') || '—'}</td>
          <td class="right">${[...I.S.fichas.values()].filter(f => f.zona === z.codigo && !f.baja).length}</td>
          <td>${z.disperso ? '<span class="small muted">sin contorno</span>' : `<button type="button" class="btn small ${z.contorno ? 'ghost' : ''}" data-act="dibujarZona" data-v="${z.codigo}">${z.contorno ? 'Editar contorno' : 'Dibujar'}</button>`}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
  };
  I.acciones.dibujarZona = el => {
    const z = I.S.zonas.get(el.dataset.v); let pts = (z.contorno || []).map(v => [v.lat, v.lng]);
    const m = I.modal(`<div class="stack"><h2>Contorno · ${z.codigo} ${I.esc(z.nombre)}</h2><p class="small muted">${I.esc(z.localizacion)}. Toca el mapa para añadir vértices en orden.</p>
      <div id="mapaZona" class="map"></div><div class="row" style="justify-content:space-between"><div class="row"><button type="button" class="btn ghost" data-r="undo">Deshacer</button><button type="button" class="btn ghost" data-r="clear">Borrar todo</button></div>
      <div class="row"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button type="button" class="btn primary" data-r="1">Guardar</button></div></div></div>`);
    const map = I.nuevoMapa(m.querySelector('#mapaZona')); const capa = L.layerGroup().addTo(map);
    I.dibujarZonas(map).forEach(c => c.setStyle({ color: '#888', fillOpacity: .03 }));
    const pintar = () => { capa.clearLayers(); if (pts.length > 1) L.polygon(pts, { color: '#2e7d4f', weight: 2, fillOpacity: .12 }).addTo(capa); pts.forEach(p => L.circleMarker(p, { radius: 4, color: '#2e7d4f' }).addTo(capa)); };
    if (pts.length > 2) map.fitBounds(pts, { padding: [40, 40] }); pintar();
    map.on('click', e => { pts.push([+e.latlng.lat.toFixed(7), +e.latlng.lng.toFixed(7)]); pintar(); });
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      if (b.dataset.r === 'undo') { pts.pop(); return pintar(); }
      if (b.dataset.r === 'clear') { pts = []; return pintar(); }
      if (b.dataset.r === '1') {
        if (pts.length && pts.length < 3) return I.toast('Un contorno necesita al menos 3 puntos');
        I.db.doc(`zonas/${z.codigo}`).update({ contorno: pts.length ? pts.map(([lat, lng]) => ({ lat, lng })) : null }).catch(er => I.toast('Error: ' + (er.code || er.message)));
        I.toast('Contorno guardado');
      }
      I.cerrarModal();
    });
  };

  /* ---------- Usuarios ---------- */
  I.views.usuarios = {
    render() {
      const us = [...I.S.usuarios.values()].sort((a, b) => (a.activo - b.activo) || a.nombre.localeCompare(b.nombre));
      const sol = us.filter(u => !u.activo);
      return `<div class="stack"><h1>Usuarios</h1>
        <details class="card"><summary><b>Cómo dar de alta a un operario</b></summary><ol class="small">
          <li>En la consola de Firebase, Authentication → Usuarios → «Añadir usuario», crea la cuenta con un usuario genérico, por ejemplo <code>operario01@${I.esc(I.CFG.dominioUsuarios)}</code>, y una contraseña provisional.</li>
          <li>Entrégale al alumno su usuario (<code>operario01</code>) y la contraseña.</li>
          <li>Al entrar por primera vez, la app le pide su nombre y la inicial del apellido. Su solicitud aparece aquí.</li>
          <li>Actívala y asígnale sus zonas.</li></ol>
          <p class="small muted">No uses correos ni teléfonos personales. Para dar de baja a alguien, desactívalo aquí y deshabilita su cuenta en la consola.</p></details>
        ${sol.length ? `<div class="card stack"><h2>Solicitudes de alta (${sol.length})</h2>${sol.map(u => `<div class="row" style="justify-content:space-between"><span><b>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</b> <span class="small muted">${I.fmtFechaHora(u.creadoEn)}</span></span><button type="button" class="btn primary small" data-act="editarUsuario" data-v="${u.id}">Revisar y activar</button></div>`).join('')}</div>` : ''}
        <div class="card scroll"><table class="tbl"><thead><tr><th>Nombre</th><th>Rol</th><th>Estado</th><th>Zonas</th><th>Almacén restringido</th><th></th></tr></thead><tbody>
        ${us.filter(u => u.activo).map(u => `<tr><td><b>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</b></td><td>${u.rol === 'oficina' ? 'Oficina' : 'Operario'}</td><td>Activo</td><td class="small">${(u.zonas || []).sort((a, b) => a - b).join(', ') || '—'}</td><td>${u.almacenRestringido ? 'Sí' : 'No'}</td><td><button type="button" class="btn small" data-act="editarUsuario" data-v="${u.id}">Editar</button></td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
  };
  I.acciones.editarUsuario = el => {
    const u = I.S.usuarios.get(el.dataset.v); const yo = u.id === I.user.uid;
    const zs = [...I.S.zonas.values()].sort((a, b) => a.codigo - b.codigo); const sel = new Set(u.zonas || []);
    const m = I.modal(`<form class="stack" id="formUsu"><h2>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</h2>
      <div class="grid2"><label class="f"><span>Nombre</span><input type="text" name="nombre" maxlength="40" value="${I.esc(u.nombre)}" required></label>
      <label class="f"><span>Inicial del apellido</span><input type="text" name="inicial" maxlength="3" value="${I.esc(u.inicial)}" required></label></div>
      <div class="grid2"><label class="f"><span>Rol</span><select name="rol" ${yo ? 'disabled' : ''}><option value="operario" ${u.rol === 'operario' ? 'selected' : ''}>Operario</option><option value="oficina" ${u.rol === 'oficina' ? 'selected' : ''}>Oficina</option></select></label>
      <label class="f"><span>Estado</span><select name="activo" ${yo ? 'disabled' : ''}><option value="1" ${u.activo || !u.activo ? 'selected' : ''}>Activo</option><option value="0" ${u.activo ? '' : ''}>Inactivo</option></select></label></div>
      <label class="row"><input type="checkbox" name="restr" ${u.almacenRestringido ? 'checked' : ''}> Puede registrar en el almacén restringido</label>
      <div><span class="small muted">Zonas asignadas</span><div class="chips" style="max-height:220px;overflow:auto">${zs.map(z => `<label class="chip ${sel.has(z.codigo) ? 'on' : ''}"><input type="checkbox" class="hidden" name="z" value="${z.codigo}" ${sel.has(z.codigo) ? 'checked' : ''}>${z.codigo} · ${I.esc(z.nombre)}</label>`).join('')}</div></div>
      <p class="small muted">Un operario puede tener como máximo 10 zonas asignadas a la vez.</p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">${u.activo ? 'Guardar' : 'Activar'}</button></div></form>`);
    m.addEventListener('change', e => { const c = e.target.closest('.chip'); if (c) c.classList.toggle('on', e.target.checked); });
    m.addEventListener('click', e => { if (e.target.closest('[data-r="0"]')) I.cerrarModal(); });
    m.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const f = e.target; const zonas = I.$$('input[name=z]:checked', f).map(x => Number(x.value));
      if (zonas.length > 10) return I.toast('Máximo 10 zonas por operario');
      const datos = { nombre: f.nombre.value.trim().slice(0, 40), inicial: f.inicial.value.trim().slice(0, 3), zonas, almacenRestringido: f.restr.checked,
                      rol: yo ? u.rol : f.rol.value, activo: yo ? true : f.activo.value === '1' };
      I.db.doc(`usuarios/${u.id}`).update(datos).then(() => I.toast('Usuario guardado')).catch(er => I.toast('Error: ' + (er.code || er.message), 5000));
      I.cerrarModal();
    });
  };

  /* ---------- Ajustes ---------- */
  I.views.ajustes = {
    render() {
      const c = I.S.config || {};
      const campo = (k, t) => `<label class="f"><span>${t}</span><input type="text" name="${k}" maxlength="200" value="${I.esc(c[k] || '')}"></label>`;
      return `<div class="stack"><h1>Ajustes</h1>
        <form class="card stack" id="formCentro"><h2>Datos del centro (cabecera del parte)</h2>
          ${campo('especialidad', 'Especialidad')}${campo('centro', 'Centro de formación')}<div class="grid2">${campo('direccion', 'Dirección')}${campo('localidad', 'Localidad')}</div>
          <div class="grid2">${campo('provincia', 'Provincia')}${campo('monitor', 'Monitor/a (visto bueno)')}</div>
          <button class="btn primary">Guardar</button></form>
        <div class="card stack"><h2>Almacenes</h2>
          ${[...I.S.almacenes.values()].map(a => `<div class="row" style="justify-content:space-between"><span><b>${I.esc(a.nombre)}</b>${a.restringido ? ' 🔒' : ''}<br><span class="small muted">${I.esc(a.direccion)} · ${a.lat != null ? `punto fijado (${a.lat.toFixed(5)}, ${a.lng.toFixed(5)})` : 'sin punto en el mapa'}</span></span>
            <span class="row"><button type="button" class="btn small" data-act="almPunto" data-v="${a.id}">Fijar en el mapa</button><button type="button" class="btn small ghost" data-act="almEditar" data-v="${a.id}">Editar</button></span></div>`).join('')}
          <button type="button" class="btn ghost" data-act="almEditar" data-v="">+ Añadir almacén</button></div>
        <div class="card stack"><h2>Datos iniciales</h2><p class="small muted">Añade lo que falte de las 37 zonas, los dos almacenes (nave y almacén pequeño) y los datos del centro. No cambia nada de lo que ya hayas escrito o editado.</p>
          <button type="button" class="btn ghost" data-act="cargarIniciales">Cargar datos iniciales</button></div></div>`;
    }
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'formCentro') return; e.preventDefault();
    const d = {}; new FormData(e.target).forEach((v, k) => { d[k] = String(v).trim().slice(0, 200); });
    I.db.doc('config/centro').set(d, { merge: true }).then(() => I.toast('Guardado')).catch(er => I.toast('Error: ' + (er.code || er.message)));
  });
  I.acciones.almPunto = el => {
    const a = I.S.almacenes.get(el.dataset.v); let p = a.lat != null ? [a.lat, a.lng] : null, mk = null;
    const m = I.modal(`<div class="stack"><h2>${I.esc(a.nombre)}</h2><p class="small muted">${I.esc(a.direccion)}. Toca el mapa sobre el edificio.</p><div id="mapaAlm" class="map"></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button type="button" class="btn primary" data-r="1">Guardar</button></div></div>`);
    const map = I.nuevoMapa(m.querySelector('#mapaAlm'));
    if (p) { map.setView(p, 18); mk = L.marker(p).addTo(map); }
    map.on('click', e => { p = [+e.latlng.lat.toFixed(7), +e.latlng.lng.toFixed(7)]; if (mk) mk.setLatLng(p); else mk = L.marker(p).addTo(map); });
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      if (b.dataset.r === '1' && p) I.db.doc(`almacenes/${a.id}`).update({ lat: p[0], lng: p[1] }).then(() => I.toast('Punto guardado')).catch(er => I.toast('Error: ' + (er.code || er.message)));
      I.cerrarModal();
    });
  };
  I.acciones.almEditar = el => {
    const a = el.dataset.v ? I.S.almacenes.get(el.dataset.v) : { nombre: '', direccion: '', refCatastral: [], restringido: false };
    const m = I.modal(`<form class="stack"><h2>${el.dataset.v ? 'Editar almacén' : 'Nuevo almacén'}</h2>
      <label class="f"><span>Nombre</span><input type="text" name="nombre" maxlength="80" required value="${I.esc(a.nombre)}"></label>
      <label class="f"><span>Dirección</span><input type="text" name="direccion" maxlength="200" value="${I.esc(a.direccion)}"></label>
      <label class="f"><span>Referencias catastrales (separadas por comas)</span><input type="text" name="rc" maxlength="200" value="${I.esc((a.refCatastral || []).join(', '))}"></label>
      <label class="row"><input type="checkbox" name="restr" ${a.restringido ? 'checked' : ''}> Acceso restringido</label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">Guardar</button></div></form>`);
    m.addEventListener('click', e => { if (e.target.closest('[data-r="0"]')) I.cerrarModal(); });
    m.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const f = e.target;
      const d = { nombre: f.nombre.value.trim(), direccion: f.direccion.value.trim(), refCatastral: f.rc.value.split(',').map(s => s.trim()).filter(Boolean), restringido: f.restr.checked };
      const ref = el.dataset.v ? I.db.doc(`almacenes/${el.dataset.v}`) : I.db.collection('almacenes').doc();
      (el.dataset.v ? ref.update(d) : ref.set({ ...d, lat: null, lng: null })).then(() => I.toast('Almacén guardado')).catch(er => I.toast('Error: ' + (er.code || er.message)));
      I.cerrarModal();
    });
  };
})(window.INV);
