/* INV BETA V0 · Parte de trabajo («Registro de trabajo efectivo»).
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const TAREAS = ['Inventario', 'Riego', 'Riego xerojardín', 'Replanteo', 'Preparación del terreno', 'Plantación', 'Plantación de tepes', 'Poda', 'Desbroce', 'Siega', 'Abonado', 'Tratamiento fitosanitario', 'Limpieza de zona', 'Mantenimiento de riego', 'Instalación de huerto'];
  const NO_CONSUMIBLES = ['5', '6', '7'];   // maquinaria, herramientas, EPI: se anotan, no se descuentan
  const CONSUMIBLES = ['3', '4'];           // productos y materiales: descuentan stock

  I.semanaId = (uid, semana) => `${uid}_${semana}`;
  I.partesDe = (uid, semana) => I.S.partes.filter(p => p.uid === uid && p.semana === semana)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || (I.ts(a.creadoEn) || 0) - (I.ts(b.creadoEn) || 0));
  I.semanaDoc = (uid, semana) => I.S.semanas.get(I.semanaId(uid, semana)) || {};

  /* Tabla del parte, igual para el alumno y para la oficina */
  I.tablaParte = (uid, semana, editable) => {
    const ps = I.partesDe(uid, semana);
    if (!ps.length) return '<p class="muted">No hay tareas anotadas esta semana.</p>';
    const dias = [...new Set(ps.map(p => p.fecha))];
    return `<div class="scroll"><table class="tbl"><thead><tr><th>Día / códigos</th><th>MF/UF</th><th>Código</th><th>Descripción breve de las tareas</th><th class="right">Horas</th><th>Recursos, materiales, herramientas, EPI</th>${editable ? '<th></th>' : ''}</tr></thead><tbody>
      ${dias.map(d => { const del = ps.filter(p => p.fecha === d); const cods = [...new Set(del.flatMap(p => p.zonas))].sort((a, b) => a - b);
        return del.map((p, i) => `<tr>${i === 0 ? `<td rowspan="${del.length}"><b>${new Date(d + 'T12:00').toLocaleDateString('es-ES')}</b><br><span class="small muted">Códigos: ${cods.join(', ')}</span></td>` : ''}
          <td>${I.esc(p.uf)}</td><td>${p.zonas.join(', ')}</td><td>${I.esc(p.tarea)}</td><td class="right">${I.fmtNum(p.horas)}</td>
          <td class="small">${I.esc(I.textoRecursos(p))}</td>${editable ? `<td><button type="button" class="btn small ghost" data-act="parteEditar" data-id="${p.id}">Editar</button></td>` : ''}</tr>`).join(''); }).join('')}
      <tr><td colspan="4" class="right"><b>Total semana</b></td><td class="right"><b>${I.fmtNum(ps.reduce((a, p) => a + I.num(p.horas), 0))}</b></td><td colspan="${editable ? 2 : 1}"></td></tr>
    </tbody></table></div>`;
  };
  I.textoRecursos = p => [...(p.recursos || []).map(r => r.cant ? `${r.n} (${I.fmtNum(r.cant)})` : r.n), p.otros || ''].filter(Boolean).join(', ').toUpperCase();

  I.views.parte = {
    render(p) {
      const uid = I.user.uid, semana = p.semana || I.lunes(I.hoy());
      const sd = I.semanaDoc(uid, semana), cerrada = !!sd.vbMonitor;
      return `<div class="stack">
        <h1>Parte de trabajo</h1>
        <div class="row" style="justify-content:space-between">
          <button type="button" class="btn small ghost" data-act="parteSemana" data-v="${I.sumaDias(semana, -7)}" aria-label="Semana anterior">‹</button>
          <b>Semana del ${new Date(semana + 'T12:00').toLocaleDateString('es-ES')} al ${new Date(I.sumaDias(semana, 4) + 'T12:00').toLocaleDateString('es-ES')}</b>
          <button type="button" class="btn small ghost" data-act="parteSemana" data-v="${I.sumaDias(semana, 7)}" aria-label="Semana siguiente">›</button>
        </div>
        ${cerrada ? `<div class="note ok">El monitor ha dado el visto bueno a esta semana. Ya no se puede cambiar.</div>` : `<button type="button" class="btn primary block" data-act="parteNueva" data-v="${semana}">+ Anotar tarea</button>`}
        <div class="card">${I.tablaParte(uid, semana, !cerrada)}</div>
        <form class="card stack" id="formSemana" data-semana="${semana}">
          <h2>Cierre de la semana</h2>
          <label class="f"><span>Observaciones del alumnado</span><textarea name="obs" maxlength="1000" ${cerrada ? 'disabled' : ''}>${I.esc(sd.obsAlumno || '')}</textarea></label>
          <label class="check"><input type="checkbox" name="vb" ${sd.vbAlumno ? 'checked' : ''} ${cerrada ? 'disabled' : ''}> Doy mi visto bueno al parte de esta semana</label>
          ${sd.obsResponsable ? `<div class="note"><b>Observaciones del responsable:</b> ${I.esc(sd.obsResponsable)}</div>` : ''}
          ${cerrada ? '' : '<button class="btn">Guardar cierre</button>'}
        </form></div>`;
    }
  };
  I.acciones.parteSemana = el => I.go('parte', { semana: el.dataset.v });
  I.acciones.parteNueva = el => I.formParte(null, el.dataset.v);
  I.acciones.parteEditar = el => I.formParte(el.dataset.id);

  document.addEventListener('submit', e => {
    if (e.target.id !== 'formSemana') return;
    e.preventDefault(); const f = e.target, semana = f.dataset.semana, uid = I.user.uid;
    const ref = I.db.doc(`semanas/${I.semanaId(uid, semana)}`);
    const datos = { obsAlumno: f.obs.value.trim().slice(0, 1000), vbAlumno: f.vb.checked };
    const existe = I.S.semanas.has(I.semanaId(uid, semana));
    (existe ? ref.update(datos) : ref.set({ uid, semana, ...datos })).catch(er => I.toast('No se ha podido guardar: ' + (er.code || er.message), 5000));
    I.toast('Cierre guardado');
  });

  I.formParte = (id, semana) => {
    const p0 = id ? I.S.partes.find(p => p.id === id) : null;
    semana = p0 ? p0.semana : semana;
    const fecha = p0 ? p0.fecha : (I.lunes(I.hoy()) === semana ? I.hoy() : semana);
    const mias = I.perfil.zonas || [];
    const zonas = [...I.S.zonas.values()].sort((a, b) => (mias.includes(b.codigo) - mias.includes(a.codigo)) || a.codigo - b.codigo);
    const sel = new Set(p0 ? p0.zonas : mias.length === 1 ? mias : []);
    const almPermitidos = [...I.S.almacenes.values()].filter(a => !a.restringido || I.esOficina() || I.perfil.almacenRestringido).map(a => a.id);
    const items = [...I.S.fichas.values()].filter(f => f.tipo === 'almacen' && !f.baja && almPermitidos.includes(f.almacenId));
    const herr = items.filter(f => NO_CONSUMIBLES.includes(I.catRaiz(f.cat))).sort((a, b) => a.elemento.localeCompare(b.elemento));
    const cons = items.filter(f => CONSUMIBLES.includes(I.catRaiz(f.cat))).sort((a, b) => a.elemento.localeCompare(b.elemento));
    const recSel = new Map((p0?.recursos || []).map(r => [r.fichaId || r.n, r]));
    const previas = [...new Set(I.S.partes.map(p => p.tarea))];
    const m = I.modal(`<form class="stack" id="formParte"><h2>${p0 ? 'Editar tarea' : 'Anotar tarea'}</h2>
      <label class="f"><span>Día</span><input type="date" name="fecha" required value="${fecha}" min="${semana}" max="${I.sumaDias(semana, 6)}"></label>
      <div><span class="small muted">Zonas donde has trabajado (códigos)</span>
        <div class="chips" style="max-height:180px;overflow:auto">${zonas.map(z => `<label class="chip ${sel.has(z.codigo) ? 'on' : ''}"><input type="checkbox" name="zona" value="${z.codigo}" ${sel.has(z.codigo) ? 'checked' : ''} class="hidden">${z.codigo} · ${I.esc(z.nombre)}</label>`).join('')}</div></div>
      <div class="grid2">
        <label class="f"><span>MF/UF de referencia</span><select name="uf">${I.UFS.map(u => `<option ${p0?.uf === u ? 'selected' : ''}>${I.esc(u)}</option>`).join('')}<option value="">Otra / ninguna</option></select></label>
        <label class="f"><span>Horas</span><input type="number" name="horas" min="0.5" max="12" step="0.5" inputmode="decimal" required value="${p0 ? p0.horas : 1}"></label>
      </div>
      <label class="f"><span>Descripción breve de la tarea</span><input type="text" name="tarea" maxlength="200" required list="dlTareas" value="${I.esc(p0?.tarea || '')}"></label>
      <datalist id="dlTareas">${[...new Set([...previas, ...TAREAS])].map(t => `<option value="${I.esc(t)}">`).join('')}</datalist>
      ${herr.length ? `<div><span class="small muted">Herramientas, maquinaria y EPI usados</span><div class="chips">${herr.map(f => `<label class="chip ${recSel.has(f.id) ? 'on' : ''}"><input type="checkbox" name="herr" value="${f.id}" class="hidden" ${recSel.has(f.id) ? 'checked' : ''}>${I.esc(f.elemento)}</label>`).join('')}</div></div>` : ''}
      ${cons.length && !p0 ? `<details><summary>Materiales y productos gastados (se descuentan del almacén)</summary><div class="stack" style="margin-top:.5rem">
        ${cons.map(f => `<label class="row"><span style="flex:1">${I.esc(f.elemento)} <span class="small muted">stock ${I.fmtNum(I.stock(f))} ${I.UNIDADES[f.unidad] || ''}</span></span><input type="number" name="cons_${f.id}" min="0" step="any" inputmode="decimal" style="width:7rem" placeholder="0"></label>`).join('')}</div></details>` : ''}
      ${p0 && (p0.recursos || []).some(r => r.cant) ? '<p class="small muted">Los materiales gastados ya se descontaron del almacén y no se cambian aquí. Si hay un error, avisa a la oficina.</p>' : ''}
      <label class="f"><span>Otros recursos (texto libre)</span><input type="text" name="otros" maxlength="300" value="${I.esc(p0?.otros || '')}" placeholder="Ej.: regaderas, conexión boca de riego"></label>
      <div class="row" style="justify-content:space-between">${p0 ? '<button type="button" class="btn danger" data-r="del">Borrar</button>' : '<span></span>'}
        <div class="row"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">Guardar</button></div></div></form>`);
    m.addEventListener('change', e => { const c = e.target.closest('.chip'); if (c && e.target.type === 'checkbox') c.classList.toggle('on', e.target.checked); });
    m.addEventListener('click', async e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      if (b.dataset.r === '0') return I.cerrarModal();
      if (b.dataset.r === 'del' && await I.confirmar('¿Borrar esta tarea del parte?', 'Borrar', true)) {
        I.db.doc(`partes/${id}`).delete().catch(er => I.toast('No se ha podido borrar: ' + (er.code || er.message), 5000));
      }
    });
    m.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const f = e.target;
      const zonasSel = I.$$('input[name=zona]:checked', f).map(x => Number(x.value));
      if (!zonasSel.length) return I.toast('Marca al menos una zona');
      const fechaV = f.fecha.value; if (I.lunes(fechaV) !== semana) return I.toast('El día tiene que ser de esta semana');
      const recursos = I.$$('input[name=herr]:checked', f).map(x => ({ n: I.S.fichas.get(x.value).elemento, fichaId: x.value }));
      const gastos = cons.map(c => ({ f: c, cant: I.num((f[`cons_${c.id}`] || {}).value, 0) })).filter(g => g.cant > 0);
      for (const g of gastos) { if (g.cant > I.stock(g.f)) return I.toast(`No hay tanto ${g.f.elemento} en el almacén`); }
      gastos.forEach(g => recursos.push({ n: g.f.elemento, fichaId: g.f.id, cant: g.cant }));
      if (p0) (p0.recursos || []).filter(r => r.cant).forEach(r => recursos.push(r));
      const datos = { uid: I.user.uid, nombre: `${I.perfil.nombre} ${I.perfil.inicial}.`, fecha: fechaV, semana, zonas: zonasSel.slice(0, 20),
                      uf: f.uf.value, tarea: f.tarea.value.trim().slice(0, 200), horas: I.num(f.horas.value), recursos: recursos.slice(0, 30), otros: f.otros.value.trim().slice(0, 300) };
      const b = I.db.batch(); const ref = p0 ? I.db.doc(`partes/${id}`) : I.db.collection('partes').doc();
      if (p0) b.update(ref, datos); else b.set(ref, { ...datos, creadoEn: I.FV.serverTimestamp() });
      gastos.forEach(g => I.registrarMovimiento({ ficha: g.f, tipo: 'salida', cantidad: g.cant, motivo: `Parte ${new Date(fechaV + 'T12:00').toLocaleDateString('es-ES')} · ${datos.tarea}`, zona: zonasSel[0], parteId: ref.id }, b));
      b.commit().catch(er => I.toast('No se ha guardado: ' + (er.code || er.message), 6000));
      I.cerrarModal(); I.toast('Tarea anotada');
    });
  };
})(window.INV);
