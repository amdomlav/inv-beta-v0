/* INV BETA V0 · Almacenes y stock.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const puede = a => a && (!a.restringido || I.esOficina() || I.perfil.almacenRestringido);

  I.views.almacen = {
    render(p) {
      const alms = [...I.S.almacenes.values()];
      if (!alms.length) return `<div class="card"><p class="muted">Todavía no hay almacenes. ${I.esOficina() ? 'Cárgalos en Ajustes.' : 'La oficina tiene que darlos de alta.'}</p></div>`;
      const id = p.alm && I.S.almacenes.get(p.alm) ? p.alm : alms[0].id; const a = I.S.almacenes.get(id);
      const q = (p.q || '').toLowerCase();
      const fichas = [...I.S.fichas.values()].filter(f => f.tipo === 'almacen' && f.almacenId === id && (p.bajas || !f.baja)
          && (!q || `${f.elemento} ${f.codigo} ${f.ubicInterna}`.toLowerCase().includes(q)))
        .sort((x, y) => x.cat.localeCompare(y.cat) || x.elemento.localeCompare(y.elemento));
      const alertas = fichas.filter(I.bajoMinimo);
      const movs = I.S.movimientos.filter(m => m.almacenId === id).sort((x, y) => (I.ts(y.en) || new Date()) - (I.ts(x.en) || new Date())).slice(0, 40);
      return `<div class="stack">
        <h1>Almacén</h1>
        <div class="chips">${alms.map(x => `<button type="button" class="chip ${x.id === id ? 'on' : ''}" data-act="almSel" data-v="${x.id}">${I.esc(x.nombre)}${x.restringido ? ' 🔒' : ''}</button>`).join('')}</div>
        <div class="card stack">
          <div><b>${I.esc(a.nombre)}</b><br><span class="small muted">${I.esc(a.direccion || '')}${a.refCatastral?.length ? ' · Ref. catastral ' + a.refCatastral.map(I.esc).join(', ') : ''}</span></div>
          ${a.restringido ? `<div class="note ${puede(a) ? 'ok' : 'warn'}">Acceso restringido. ${puede(a) ? 'Tienes permiso para registrar en este almacén.' : 'Puedes consultarlo, pero solo la oficina y las personas autorizadas registran entradas y salidas.'}</div>` : ''}
          ${puede(a) ? `<div class="row"><button type="button" class="btn primary" data-act="almNueva" data-v="${id}">+ Ficha de almacén</button><button type="button" class="btn" data-act="almMov" data-v="${id}">Entrada o salida</button></div>` : ''}
        </div>
        ${alertas.length ? `<div class="note bad"><b>${alertas.length === 1 ? "1 elemento" : alertas.length + " elementos"} por debajo del stock mínimo:</b> ${alertas.map(f => I.esc(f.elemento)).join(', ')}</div>` : ''}
        <div class="card stack">
          <div class="row"><input type="text" id="almBuscar" placeholder="Buscar en este almacén" value="${I.esc(p.q || '')}" style="flex:1"></div>
          <div class="scroll"><table class="tbl"><thead><tr><th>Código</th><th>Elemento</th><th>Categoría</th><th>Ubicación</th><th class="right">Stock</th><th class="right">Mínimo</th><th>Revisión</th></tr></thead><tbody>
          ${fichas.map(f => `<tr class="click" data-act="verFicha" data-id="${f.id}"><td>${I.esc(f.codigo)}</td><td>${I.esc(f.elemento)}${f.baja ? ' <span class="badge b-baja">Baja</span>' : ''}</td><td>${I.esc(I.catNombre(f.cat))}</td><td>${I.esc(f.ubicInterna)}</td>
            <td class="right"><b ${I.bajoMinimo(f) ? 'style="color:var(--bad)"' : ''}>${I.fmtNum(I.stock(f))}</b> ${I.UNIDADES[f.unidad] || ''}</td><td class="right">${I.num(f.stockMin) ? I.fmtNum(I.num(f.stockMin)) : '—'}</td><td>${I.badgeValid(f)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">No hay elementos registrados en este almacén.</td></tr>'}
          </tbody></table></div>
        </div>
        <div class="card stack"><h2>Últimos movimientos</h2>
          <div class="scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Tipo</th><th>Elemento</th><th class="right">Cantidad</th><th>Motivo</th><th>Quién</th></tr></thead><tbody>
          ${movs.map(m => { const f = I.S.fichas.get(m.fichaId); return `<tr><td>${I.fmtFechaHora(m.en)}</td><td>${{ entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste' }[m.tipo]}</td><td>${I.esc(f ? f.elemento : m.codigo)}</td><td class="right">${m.tipo === 'salida' ? '−' : (m.tipo === 'entrada' || m.cantidad > 0 ? '+' : '')}${I.fmtNum(m.cantidad)}</td><td>${I.esc(m.motivo)}${m.zona != null ? ` · zona ${m.zona}` : ''}</td><td>${I.esc(m.porNombre || '')}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Sin movimientos.</td></tr>'}
          </tbody></table></div>
        </div></div>`;
    }
  };
  I.acciones.almSel = el => I.go('almacen', { alm: el.dataset.v });
  I.acciones.almNueva = el => { I.F = null; I.go('nueva', { tipo: 'almacen', almacenId: el.dataset.v }); };
  I.acciones.almMov = el => I.nuevoMovimiento(null, el.dataset.v);
  document.addEventListener('input', e => {
    if (e.target.id !== 'almBuscar') return;
    clearTimeout(I._tAlm); const v = e.target.value;
    I._tAlm = setTimeout(() => { I.params.q = v; I.render(true); const b = I.$('#almBuscar'); if (b) { b.focus(); b.setSelectionRange(v.length, v.length); } }, 300);
  });

  /* Registrar una entrada, salida o ajuste */
  I.nuevoMovimiento = (fichaId, almacenId) => {
    const f0 = fichaId ? I.S.fichas.get(fichaId) : null;
    const alm = f0 ? f0.almacenId : almacenId; const a = I.S.almacenes.get(alm);
    if (!puede(a)) return I.toast('No tienes permiso para este almacén');
    const fichas = [...I.S.fichas.values()].filter(f => f.tipo === 'almacen' && f.almacenId === alm && !f.baja).sort((x, y) => x.elemento.localeCompare(y.elemento));
    if (!fichas.length) return I.toast('Primero registra el elemento con una ficha de almacén');
    const tipos = [['salida', 'Salida'], ['entrada', 'Entrada']].concat(I.esOficina() ? [['ajuste', 'Ajuste por recuento']] : []);
    const m = I.modal(`<form class="stack" id="formMov"><h2>Movimiento · ${I.esc(a.nombre)}</h2>
      <label class="f"><span>Elemento</span><select name="ficha" required>${fichas.map(f => `<option value="${f.id}" ${f.id === fichaId ? 'selected' : ''}>${I.esc(f.elemento)} · ${I.esc(f.codigo)} · stock ${I.fmtNum(I.stock(f))} ${I.UNIDADES[f.unidad] || ''}</option>`).join('')}</select></label>
      <div class="chips">${tipos.map(([k, t], i) => `<label class="chip"><input type="radio" name="tipo" value="${k}" ${i === 0 ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      <label class="f"><span>Cantidad <span class="muted">(en un ajuste, la diferencia: positiva o negativa)</span></span><input type="number" name="cantidad" step="any" inputmode="decimal" required></label>
      <label class="f"><span>Zona de destino (salidas, opcional)</span><select name="zona">${I.opcionesZonas('', null, 'Sin zona')}</select></label>
      <label class="f"><span>Motivo</span><input type="text" name="motivo" maxlength="300" required placeholder="Ej.: riego en zona 21, compra, devolución, recuento"></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">Registrar</button></div></form>`);
    m.addEventListener('click', e => { if (e.target.closest('[data-r="0"]')) I.cerrarModal(); });
    m.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const fm = e.target;
      const tipo = fm.tipo.value, cant = I.num(fm.cantidad.value, NaN), f = I.S.fichas.get(fm.ficha.value);
      if (!Number.isFinite(cant) || (tipo !== 'ajuste' && cant <= 0) || cant === 0) return I.toast('Cantidad no válida');
      if (tipo === 'salida' && cant > I.stock(f)) return I.toast(`Solo hay ${I.fmtNum(I.stock(f))} en stock`);
      I.registrarMovimiento({ ficha: f, tipo, cantidad: cant, motivo: fm.motivo.value.trim(), zona: fm.zona.value === '' ? null : Number(fm.zona.value) });
      I.cerrarModal(); I.toast('Movimiento registrado');
    });
  };
  I.registrarMovimiento = ({ ficha, tipo, cantidad, motivo, zona = null, parteId = null }, batch = null) => {
    const ref = I.db.collection('movimientos').doc();
    const d = { fichaId: ficha.id, codigo: ficha.codigo, almacenId: ficha.almacenId, tipo, cantidad, motivo: (motivo || '').slice(0, 300), zona, parteId,
                por: I.user.uid, porNombre: `${I.perfil.nombre} ${I.perfil.inicial}.`, en: I.FV.serverTimestamp() };
    if (batch) batch.set(ref, d);
    else ref.set(d).catch(er => I.toast('Movimiento rechazado: ' + (er.code || er.message), 5000));
    return ref;
  };
})(window.INV);
