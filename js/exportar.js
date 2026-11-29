/* INV BETA V0 · Exportación a Excel (lista para importar en Access) y PDF.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const cargado = {};
  const cargar = src => cargado[src] || (cargado[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se ha podido cargar ' + src)); document.head.appendChild(s);
  }));
  const libXlsx = () => cargar('vendor/xlsx.full.min.js');
  const libPdf = async () => { await cargar('vendor/jspdf.umd.min.js'); await cargar('vendor/jspdf.plugin.autotable.min.js'); return window.jspdf.jsPDF; };
  const fechaArchivo = () => I.hoy().replace(/-/g, '');

  I.views.exportar = {
    render(p) {
      const n = I.filtrarFichas(p).length;
      return `<div class="stack"><h1>Exportar</h1>
        <div class="card stack"><h2>1. Elige qué fichas</h2>
          <form class="row" id="filtros">
            <select name="tipo" style="width:auto"><option value="">Vía pública y almacén</option><option value="via" ${p.tipo === 'via' ? 'selected' : ''}>Vía pública</option><option value="almacen" ${p.tipo === 'almacen' ? 'selected' : ''}>Almacén</option></select>
            <select name="zona" style="width:auto">${I.opcionesZonas(p.zona)}</select>
            <select name="cat" style="width:auto">${I.opcionesCats(p.cat)}</select>
            <select name="val" style="width:auto"><option value="">Cualquier revisión</option>${Object.entries(I.VALID).map(([k, t]) => `<option value="${k}" ${p.val === k ? 'selected' : ''}>${t}</option>`).join('')}<option value="baja" ${p.val === 'baja' ? 'selected' : ''}>De baja</option></select>
            <label class="row small">Desde <input type="date" name="desde" value="${I.esc(p.desde || '')}" style="width:auto"></label>
            <label class="row small">Hasta <input type="date" name="hasta" value="${I.esc(p.hasta || '')}" style="width:auto"></label>
          </form>
          <p><b>${n}</b> fichas seleccionadas.</p></div>
        <div class="card stack"><h2>2. Elige el formato</h2>
          <div class="row">
            <button type="button" class="btn primary" data-act="expXlsx">Excel (.xlsx)</button>
            <button type="button" class="btn" data-act="expPdf">Informe PDF</button>
          </div>
          <p class="small muted"><b>Para Access:</b> el Excel tiene una hoja por tabla, con nombres de columna sin espacios ni tildes y una clave única por fila. En Access: Datos externos → Nuevo origen de datos → Desde archivo → Excel → «Importar el origen de datos en una nueva tabla», y repite con cada hoja. La hoja LEEME explica las relaciones.</p>
        </div></div>`;
    }
  };

  const filasFichas = fs => fs.map(f => ({
    Codigo: f.codigo, Tipo: f.tipo === 'via' ? 'Via publica' : 'Almacen', Categoria: I.catRaiz(f.cat), Subcategoria: f.cat.includes('.') ? f.cat : '',
    CategoriaNombre: I.catNombre(f.cat), Elemento: f.elemento, ElementoCatalogo: f.elemId && I.elemento(f.elemId) ? 'Sí' : 'No (por catalogar)', DescripcionOtro: f.otro ? (f.otroTexto || '') : '', NombreComun: f.especie?.comun || '', NombreCientifico: f.especie?.cientifico || '',
    EnlaceWikipedia: f.especie?.cientifico ? I.wiki(f.especie.cientifico) : '', EnlaceGBIF: f.especie?.cientifico ? I.gbif(f.especie.cientifico, f.especie.key) : '',
    Cantidad: I.num(f.cantidad), Unidad: f.unidad, Estado: I.ESTADOS[f.estado] || f.estado,
    ZonaCodigo: f.tipo === 'via' ? f.zona : null, ZonaNombre: f.tipo === 'via' ? (I.S.zonas.get(String(f.zona)) || {}).nombre || '' : '',
    Direccion: f.direccion || '', Latitud: f.lat ?? null, Longitud: f.lng ?? null, PrecisionM: f.precision ?? null, PosicionManual: f.tipo === 'via' ? (f.manual ? 'Si' : 'No') : '',
    EnlaceMapa: f.lat != null ? I.osm(f.lat, f.lng) : '', AlmacenId: f.almacenId || '', AlmacenNombre: f.almacenId ? I.almNombre(f.almacenId) : '', UbicacionInterna: f.ubicInterna || '',
    StockActual: f.tipo === 'almacen' ? I.stock(f) : null, StockMinimo: f.tipo === 'almacen' ? I.num(f.stockMin) : null,
    Observaciones: f.obs || '', Operario: f.creadoNombre || '', FechaAlta: I.ts(f.creadoEn), Revision: I.VALID[f.validacion] || '', ComentarioOficina: f.comentarioOficina || '',
    Devoluciones: f.devoluciones || 0, Baja: f.baja ? 'Si' : 'No', NumFotos: f.nFotos || 0
  }));

  I.acciones.expXlsx = async () => {
    try {
      I.toast('Preparando Excel…'); await libXlsx(); const X = window.XLSX;
      const fs = I.filtrarFichas(I.params); const ids = new Set(fs.map(f => f.id));
      const wb = X.utils.book_new();
      const hoja = (nombre, filas, cabecera) => { const ws = X.utils.json_to_sheet(filas.length ? filas : [], cabecera ? { header: cabecera } : undefined); X.utils.book_append_sheet(wb, ws, nombre); };
      hoja('Fichas', filasFichas(fs));
      hoja('Movimientos', I.S.movimientos.filter(m => ids.has(m.fichaId)).map(m => ({ IdMovimiento: m.id, CodigoFicha: m.codigo, AlmacenId: m.almacenId, Tipo: m.tipo, Cantidad: m.cantidad, Motivo: m.motivo || '', ZonaDestino: m.zona ?? null, Operario: m.porNombre || '', Fecha: I.ts(m.en), IdParte: m.parteId || '' })),
        ['IdMovimiento', 'CodigoFicha', 'AlmacenId', 'Tipo', 'Cantidad', 'Motivo', 'ZonaDestino', 'Operario', 'Fecha', 'IdParte']);
      hoja('Zonas', [...I.S.zonas.values()].sort((a, b) => a.codigo - b.codigo).map(z => ({ ZonaCodigo: z.codigo, Nombre: z.nombre, SuperficieM2: z.superficie, Localizacion: z.localizacion, Disperso: z.disperso ? 'Si' : 'No', TieneContorno: z.contorno ? 'Si' : 'No' })));
      hoja('Almacenes', [...I.S.almacenes.values()].map(a => ({ AlmacenId: a.id, Nombre: a.nombre, Direccion: a.direccion, RefCatastral: (a.refCatastral || []).join(' / '), Restringido: a.restringido ? 'Si' : 'No', Latitud: a.lat, Longitud: a.lng })));
      hoja('Partes', I.S.partes.map(p => ({ IdParte: p.id, Operario: p.nombre || I.usuNombre(p.uid), Fecha: new Date(p.fecha + 'T12:00'), Semana: new Date(p.semana + 'T12:00'), ZonasCodigos: (p.zonas || []).join(', '), UF: p.uf, Tarea: p.tarea, Horas: p.horas, Recursos: I.textoRecursos(p) })),
        ['IdParte', 'Operario', 'Fecha', 'Semana', 'ZonasCodigos', 'UF', 'Tarea', 'Horas', 'Recursos']);
      hoja('Usuarios', [...I.S.usuarios.values()].map(u => ({ Nombre: u.nombre, Inicial: u.inicial, Rol: u.rol, Activo: u.activo ? 'Si' : 'No', Zonas: (u.zonas || []).join(', ') })));
      hoja('LEEME', [
        { Tabla: 'Fichas', Clave: 'Codigo', Relaciones: 'ZonaCodigo -> Zonas.ZonaCodigo; AlmacenId -> Almacenes.AlmacenId' },
        { Tabla: 'Movimientos', Clave: 'IdMovimiento', Relaciones: 'CodigoFicha -> Fichas.Codigo; AlmacenId -> Almacenes.AlmacenId; IdParte -> Partes.IdParte' },
        { Tabla: 'Zonas', Clave: 'ZonaCodigo', Relaciones: '' }, { Tabla: 'Almacenes', Clave: 'AlmacenId', Relaciones: '' },
        { Tabla: 'Partes', Clave: 'IdParte', Relaciones: 'ZonasCodigos contiene uno o varios Zonas.ZonaCodigo separados por comas' },
        { Tabla: 'Usuarios', Clave: '(Nombre + Inicial)', Relaciones: 'Solo nombre e inicial del apellido' },
        { Tabla: 'Exportado', Clave: new Date().toLocaleString('es-ES'), Relaciones: 'INV Beta V0 · © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados.' }]);
      X.writeFile(wb, `INV_inventario_${fechaArchivo()}.xlsx`, { compression: true, cellDates: true });
    } catch (er) { console.error(er); I.toast('No se ha podido exportar: ' + er.message, 6000); }
  };

  /* Informe PDF del inventario */
  I.acciones.expPdf = async () => {
    try {
      I.toast('Preparando PDF…'); const jsPDF = await libPdf();
      const fs = I.filtrarFichas(I.params).sort((a, b) => a.tipo.localeCompare(b.tipo) || String(a.zona).localeCompare(String(b.zona)) || a.cat.localeCompare(b.cat));
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); const W = doc.internal.pageSize.getWidth();
      const verde = [46, 125, 79];
      doc.setFontSize(18); doc.text('Inventario municipal · INV Beta V0', 14, 20);
      doc.setFontSize(10); doc.setTextColor(90); doc.text(`Ayuntamiento de Monesterio · generado el ${new Date().toLocaleString('es-ES')} · ${fs.length} fichas`, 14, 27);
      const filtros = Object.entries(I.params).filter(([k, v]) => v && ['tipo', 'zona', 'cat', 'val', 'desde', 'hasta'].includes(k)).map(([k, v]) => `${k}: ${k === 'zona' ? I.zonaNombre(v) : v}`).join(' · ');
      if (filtros) doc.text('Filtros: ' + filtros, 14, 32);
      doc.setTextColor(0);
      // Resumen por categoría y estado
      const res = I.CATS.map(k => { const g = fs.filter(f => I.catRaiz(f.cat) === k.c && !f.baja); return [`${k.c} ${k.n}`, g.length, ...Object.keys(I.ESTADOS).map(e => g.filter(f => f.estado === e).length)]; });
      doc.autoTable({ startY: 38, head: [['Categoría', 'Fichas', 'Bueno', 'Regular', 'Malo', 'Fuera de servicio']], body: res, theme: 'grid', headStyles: { fillColor: verde }, styles: { fontSize: 9 }, margin: { left: 14 }, tableWidth: 150 });
      // Tabla de elementos con miniatura
      doc.addPage();
      doc.autoTable({
        startY: 14, head: [['Foto', 'Código', 'Elemento', 'Categoría', 'Zona / almacén', 'Cant.', 'Estado', 'Posición', 'Operario', 'Fecha', 'Revisión']],
        body: fs.map(f => ['', f.codigo, f.elemento + (f.especie?.cientifico ? `\n${f.especie.cientifico}` : ''), I.catNombre(f.cat),
          f.tipo === 'via' ? I.zonaNombre(f.zona) : `${I.almNombre(f.almacenId)}\n${f.ubicInterna || ''}`, `${I.fmtNum(I.num(f.cantidad))} ${I.UNIDADES[f.unidad] || ''}`,
          I.ESTADOS[f.estado] || '', f.lat != null ? `${f.lat.toFixed(6)}\n${f.lng.toFixed(6)}` : (f.tipo === 'almacen' ? `Stock ${I.fmtNum(I.stock(f))}` : ''),
          f.creadoNombre || '', I.fmtFecha(f.creadoEn), f.baja ? 'Baja' : (I.VALID[f.validacion] || '')]),
        theme: 'grid', headStyles: { fillColor: verde }, styles: { fontSize: 7.5, cellPadding: 1.2, valign: 'middle' },
        columnStyles: { 0: { cellWidth: 16, minCellHeight: 15 } },
        didDrawCell: d => { if (d.section === 'body' && d.column.index === 0) { const f = fs[d.row.index]; if (f && f.miniatura) try { doc.addImage(f.miniatura, 'JPEG', d.cell.x + 1, d.cell.y + 1, 14, 13); } catch (e) {} } },
        didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(120); doc.text('INV Beta V0 · © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados.', 14, doc.internal.pageSize.getHeight() - 6); doc.text(String(doc.getNumberOfPages()), W - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' }); doc.setTextColor(0); }
      });
      // Stock de almacén
      const alm = fs.filter(f => f.tipo === 'almacen' && !f.baja);
      if (alm.length) {
        doc.addPage(); doc.setFontSize(14); doc.text('Stock de almacén', 14, 16);
        doc.autoTable({ startY: 22, head: [['Almacén', 'Código', 'Elemento', 'Ubicación', 'Stock', 'Mínimo', 'Alerta']],
          body: alm.map(f => [I.almNombre(f.almacenId), f.codigo, f.elemento, f.ubicInterna || '', `${I.fmtNum(I.stock(f))} ${I.UNIDADES[f.unidad] || ''}`, I.num(f.stockMin) || '', I.bajoMinimo(f) ? 'BAJO MÍNIMO' : '']),
          theme: 'grid', headStyles: { fillColor: verde }, styles: { fontSize: 8 } });
      }
      doc.save(`INV_informe_${fechaArchivo()}.pdf`);
    } catch (er) { console.error(er); I.toast('No se ha podido generar el PDF: ' + er.message, 6000); }
  };

  /* Parte semanal en PDF con el formato del «Registro de trabajo efectivo» */
  I.acciones.pdfParte = async el => {
    try {
      const jsPDF = await libPdf(); const uid = el.dataset.u, semana = el.dataset.s;
      const c = I.S.config || {}, u = I.S.usuarios.get(uid) || {}, ps = I.partesDe(uid, semana), sd = I.semanaDoc(uid, semana);
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); const W = doc.internal.pageSize.getWidth();
      const gris = [215, 215, 215];
      const fin = I.sumaDias(semana, 4), fd = d => new Date(d + 'T12:00');
      const mes = fd(semana).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).toUpperCase();
      doc.autoTable({ startY: 10, theme: 'grid', styles: { fontSize: 8, cellPadding: 1.5, textColor: 0, lineColor: 0, lineWidth: .2 },
        body: [
          [{ content: 'REGISTRO TRABAJO EFECTIVO', styles: { halign: 'center', fontStyle: 'bold', fillColor: gris } }, { content: `Nombre y apellidos alumno/a: ${u.nombre || ''} ${u.inicial ? u.inicial + '.' : ''}`, colSpan: 2 }],
          [`Especialidad: ${c.especialidad || ''}`, `Vº Bº Monitor: ${c.monitor || ''}${sd.vbMonitor ? '  (SÍ)' : ''}`, `Vº Bº Alumno/a: ${sd.vbAlumno ? 'SÍ' : ''}`],
          [`Centro de formación: ${c.centro || ''}`, 'Firma Monitor:', 'Firma Alumno/a:'],
          [`Dirección: ${c.direccion || ''}   Localidad: ${c.localidad || ''}   Provincia: ${c.provincia || ''}`, { content: `SEMANA DEL ${fd(semana).toLocaleDateString('es-ES')} AL ${fd(fin).toLocaleDateString('es-ES')}`, colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
          [{ content: `MES: ${mes}`, colSpan: 3, styles: { fontStyle: 'bold' } }]
        ], columnStyles: { 0: { cellWidth: 150 } } });
      const dias = [...new Set(ps.map(p => p.fecha))]; const body = [];
      dias.forEach(d => { const del = ps.filter(p => p.fecha === d); const cods = [...new Set(del.flatMap(p => p.zonas))].sort((a, b) => a - b);
        del.forEach((p, i) => body.push([...(i === 0 ? [{ content: `Día: ${fd(d).toLocaleDateString('es-ES')}\n\nCódigos: ${cods.join(', ')}`, rowSpan: del.length }] : []), p.uf, p.zonas.join(', '), p.tarea.toUpperCase(), I.fmtNum(p.horas), I.textoRecursos(p)])); });
      if (!body.length) body.push([{ content: 'Sin tareas anotadas', colSpan: 6 }]);
      doc.autoTable({ startY: doc.lastAutoTable.finalY + 2, theme: 'grid', head: [['DÍA / CÓDIGOS ENTORNOS o MARCOS DE ACTUACIÓN (Lugar)', 'MF / UF referencia', 'CÓDIGO', 'DESCRIPCIÓN BREVE DE LAS TAREAS', 'HORAS', 'RECURSOS, MATERIALES, HERRAMIENTAS, EPIS']], body,
        headStyles: { fillColor: gris, textColor: 0, fontStyle: 'bold', fontSize: 7.5, lineColor: 0, lineWidth: .2 }, styles: { fontSize: 7.5, cellPadding: 1.4, textColor: 0, lineColor: 0, lineWidth: .2, valign: 'middle' },
        columnStyles: { 0: { cellWidth: 38 }, 1: { cellWidth: 20 }, 2: { cellWidth: 20 }, 3: { cellWidth: 70 }, 4: { cellWidth: 14, halign: 'center' } } });
      doc.autoTable({ startY: doc.lastAutoTable.finalY + 4, theme: 'grid', styles: { fontSize: 8, cellPadding: 2, textColor: 0, lineColor: 0, lineWidth: .2, minCellHeight: 22, valign: 'top' },
        body: [[`Observaciones del alumnado:\n${sd.obsAlumno || ''}`, `Observaciones del responsable:\n${sd.obsResponsable || ''}`]] });
      doc.setFontSize(7); doc.setTextColor(120); doc.text(`Generado con INV Beta V0 el ${new Date().toLocaleString('es-ES')}`, W - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
      doc.save(`Parte_${(u.nombre || 'alumno').replace(/\s+/g, '_')}_${semana}.pdf`);
    } catch (er) { console.error(er); I.toast('No se ha podido generar el PDF: ' + er.message, 6000); }
  };
})(window.INV);
