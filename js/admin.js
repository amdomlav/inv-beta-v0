/* INV BETA V0 · Administración: cuentas, catálogo de elementos y fichas por catalogar.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const chip = (act, val, on, txt, extra = '') => `<button type="button" class="chip ${on ? 'on' : ''}" data-act="${act}" data-v="${I.esc(val)}" ${extra}>${txt}</button>`;
  const err = er => I.toast('Error: ' + (er.code || er.message), 6000);

  /* ================= Mi cuenta: cambiar la contraseña (todos los perfiles) ================= */
  I.formClave = () => `<form class="card stack" id="formClave" autocomplete="off"><h2>Cambiar mi contraseña</h2>
      <label class="f"><span>Contraseña actual</span><input type="password" name="actual" required autocomplete="current-password"></label>
      <div class="grid2"><label class="f"><span>Nueva contraseña</span><input type="password" name="nueva" required minlength="8" autocomplete="new-password"></label>
      <label class="f"><span>Repite la nueva</span><input type="password" name="nueva2" required minlength="8" autocomplete="new-password"></label></div>
      <p class="small muted">Mínimo 8 caracteres. Necesita conexión.</p>
      <button class="btn">Cambiar contraseña</button></form>`;
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'formClave') return; e.preventDefault();
    const f = e.target, b = f.querySelector('button');
    if (f.nueva.value !== f.nueva2.value) return I.toast('Las dos contraseñas nuevas no coinciden');
    if (f.nueva.value.length < 8) return I.toast('La contraseña nueva debe tener al menos 8 caracteres');
    b.disabled = true;
    try {
      const cred = firebase.auth.EmailAuthProvider.credential(I.user.email, f.actual.value);
      await I.user.reauthenticateWithCredential(cred);
      await I.user.updatePassword(f.nueva.value);
      f.reset(); I.toast('Contraseña cambiada');
    } catch (er) {
      I.toast(['auth/wrong-password', 'auth/invalid-credential'].includes(er.code) ? 'La contraseña actual no es correcta' : er.code === 'auth/weak-password' ? 'La contraseña nueva es demasiado débil' : 'No se ha podido cambiar: ' + (er.code || er.message), 5000);
    } finally { b.disabled = false; }
  });

  I.views.micuenta = {
    render: () => `<div class="stack"><h1>Mi cuenta</h1>
      <div class="card"><b>${I.esc(I.perfil.nombre)} ${I.esc(I.perfil.inicial)}.</b> · ${I.ROLES[I.perfil.rol]}<br><span class="small muted">Usuario: ${I.esc(I.user.email.split('@')[0])}</span></div>
      ${I.formClave()}</div>`
  };

  /* ================= Cuentas ================= */
  I.views.cuentas = {
    render() {
      const us = [...I.S.usuarios.values()].sort((a, b) => (a.activo - b.activo) || (a.rol || '').localeCompare(b.rol || '') || a.nombre.localeCompare(b.nombre));
      const sol = us.filter(u => !u.activo);
      const fila = u => `<tr><td><b>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</b>${u.id === I.user.uid ? ' <span class="small muted">(tú)</span>' : ''}</td><td class="small">${I.esc(u.usuario || '—')}</td><td>${I.ROLES[u.rol] || 'Operario'}</td>
        <td>${u.activo ? 'Activa' : '<span class="badge b-corregir">Inactiva</span>'}</td><td><button type="button" class="btn small" data-act="admUsuario" data-v="${u.id}">Editar</button></td></tr>`;
      return `<div class="stack"><div class="row" style="justify-content:space-between"><h1 style="margin:0">Cuentas</h1><button type="button" class="btn primary" data-act="admNueva">+ Nueva cuenta</button></div>
        <p class="small muted">Crea aquí las cuentas de operarios y oficina con un usuario genérico (por ejemplo <code>operario07</code>), sin correos ni teléfonos personales. La oficina asigna después las zonas de cada operario.</p>
        ${sol.length ? `<div class="card stack"><h2>Pendientes de activar (${sol.length})</h2>${sol.map(u => `<div class="row" style="justify-content:space-between"><span><b>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</b> <span class="small muted">${I.fmtFechaHora(u.creadoEn)}</span></span><button type="button" class="btn small" data-act="admUsuario" data-v="${u.id}">Revisar</button></div>`).join('')}</div>` : ''}
        <div class="card scroll"><table class="tbl"><thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado</th><th></th></tr></thead><tbody>${us.map(fila).join('')}</tbody></table></div>
        <details class="card"><summary><b>Bajas y contraseñas olvidadas</b></summary><ul class="small">
          <li>Para dar de baja a alguien, desactiva su cuenta aquí: deja de poder leer y escribir al momento.</li>
          <li>Si alguien olvida su contraseña, la cambia el administrador en la consola de Firebase (Authentication → Usuarios), o crea una cuenta nueva y desactiva la antigua.</li></ul></details></div>`;
    }
  };

  const selRol = (rol, dis = '') => `<select name="rol" ${dis}>${Object.entries(I.ROLES).map(([k, t]) => `<option value="${k}" ${rol === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;

  I.acciones.admNueva = () => {
    const m = I.modal(`<form class="stack" id="formNueva" autocomplete="off"><h2>Nueva cuenta</h2>
      <div class="grid2"><label class="f"><span>Nombre</span><input type="text" name="nombre" maxlength="40" required></label>
      <label class="f"><span>Inicial del apellido</span><input type="text" name="inicial" maxlength="3" required></label></div>
      <div class="grid2"><label class="f"><span>Usuario</span><input type="text" name="usuario" required pattern="[a-z0-9_.]{3,30}" maxlength="30" autocapitalize="none" placeholder="operario07"></label>
      <label class="f"><span>Rol</span>${selRol('operario')}</label></div>
      <label class="f"><span>Contraseña provisional</span><input type="text" name="clave" required minlength="8" maxlength="64" autocomplete="off"></label>
      <p class="small muted">Usuario en minúsculas, sin espacios (letras, números, punto o guion bajo). Entrega el usuario y la contraseña a la persona; podrá cambiarla en «Ajustes» o «Mi cuenta». La cuenta queda activa al momento.</p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">Crear cuenta</button></div></form>`);
    const f = m.querySelector('form');
    f.clave.value = claveProvisional();
    m.addEventListener('click', e => { if (e.target.closest('[data-r="0"]')) I.cerrarModal(); });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = f.querySelector('button.primary'); b.disabled = true;
      const usuario = f.usuario.value.trim().toLowerCase();
      try {
        const uid = await crearCuentaAuth(I.correo(usuario), f.clave.value);
        await I.db.doc(`usuarios/${uid}`).set({ nombre: f.nombre.value.trim().slice(0, 40), inicial: f.inicial.value.trim().replace('.', '').slice(0, 3).toUpperCase(),
          usuario, rol: f.rol.value, activo: true, zonas: [], almacenRestringido: false, creadoEn: I.FV.serverTimestamp() });
        I.cerrarModal(); I.toast(`Cuenta «${usuario}» creada`, 4000);
      } catch (er) {
        b.disabled = false;
        I.toast(er.code === 'auth/email-already-in-use' ? 'Ese usuario ya existe' : er.code === 'auth/operation-not-allowed' || er.code === 'auth/admin-restricted-operation' ? 'Firebase no permite crear cuentas: activa «Habilitar creación (registro)» en Authentication → Configuración.' : 'No se ha podido crear: ' + (er.code || er.message), 7000);
      }
    });
  };
  const claveProvisional = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; const r = crypto.getRandomValues(new Uint32Array(10)); return Array.from(r, x => a[x % a.length]).join(''); };
  // La cuenta se crea con una segunda instancia de Firebase para que el administrador no pierda su sesión.
  async function crearCuentaAuth(email, clave) {
    const app = firebase.apps.find(a => a.name === 'alta') || firebase.initializeApp(I.CFG.firebaseConfig, 'alta');
    const auth = app.auth();
    if (I.CFG.emulador && !auth._usaEmulador) { auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); auth._usaEmulador = true; }
    await auth.setPersistence(firebase.auth.Auth.Persistence.NONE);
    const c = await auth.createUserWithEmailAndPassword(email, clave);
    const uid = c.user.uid; await auth.signOut();
    return uid;
  }

  I.acciones.admUsuario = el => {
    const u = I.S.usuarios.get(el.dataset.v); const yo = u.id === I.user.uid;
    const m = I.modal(`<form class="stack"><h2>${I.esc(u.nombre)} ${I.esc(u.inicial)}.</h2>
      <div class="grid2"><label class="f"><span>Nombre</span><input type="text" name="nombre" maxlength="40" value="${I.esc(u.nombre)}" required></label>
      <label class="f"><span>Inicial del apellido</span><input type="text" name="inicial" maxlength="3" value="${I.esc(u.inicial)}" required></label></div>
      <div class="grid2"><label class="f"><span>Rol</span>${selRol(u.rol || 'operario', yo ? 'disabled' : '')}</label>
      <label class="f"><span>Estado</span><select name="activo" ${yo ? 'disabled' : ''}><option value="1" ${u.activo ? 'selected' : ''}>Activa</option><option value="0" ${u.activo ? '' : 'selected'}>Inactiva</option></select></label></div>
      ${yo ? '<p class="small muted">No puedes cambiar tu propio rol ni desactivarte.</p>' : ''}
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">${u.activo ? 'Guardar' : 'Guardar'}</button></div></form>`);
    m.addEventListener('click', e => { if (e.target.closest('[data-r="0"]')) I.cerrarModal(); });
    m.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const f = e.target;
      const d = { nombre: f.nombre.value.trim().slice(0, 40), inicial: f.inicial.value.trim().replace('.', '').slice(0, 3).toUpperCase() };
      if (!yo) Object.assign(d, { rol: f.rol.value, activo: f.activo.value === '1' });
      if (!yo && d.rol !== 'operario') Object.assign(d, { zonas: [], almacenRestringido: false });
      I.db.doc(`usuarios/${u.id}`).update(d).then(() => I.toast('Cuenta guardada')).catch(err);
      I.cerrarModal();
    });
  };

  /* ================= Catálogo ================= */
  const copia = () => JSON.parse(JSON.stringify(I.S.catalogo && I.S.catalogo.cats ? { cats: I.S.catalogo.cats } : I.catalogoInicial()));
  const guardarCat = c => I.db.doc('catalogo/actual').set({ cats: c.cats, version: (I.S.catalogo?.version || 0) + 1, actualizadoEn: I.FV.serverTimestamp(), actualizadoPor: I.user.uid })
    .then(() => I.toast('Catálogo guardado')).catch(err);
  const usoElem = () => { const m = new Map(); I.S.fichas.forEach(f => { if (f.elemId && !f.baja) m.set(f.elemId, (m.get(f.elemId) || 0) + 1); }); return m; };
  const abiertas = new Set();

  I.views.catalogo = {
    render() {
      const c = copia(), uso = usoElem(), verBajas = !!I.params.bajas;
      const vis = x => verBajas || !x.baja;
      const tachado = x => x.baja ? ' style="opacity:.55;text-decoration:line-through"' : '';
      return `<div class="stack"><h1>Catálogo de elementos</h1>
        <p class="small muted">Los operarios solo eligen de esta lista (categoría → subcategoría → elemento). Si algo no está, eligen «Otro» y lo describen; esas fichas aparecen en «Por catalogar». Dar de baja oculta una opción a los operarios sin borrar las fichas que ya la usan.</p>
        ${!I.S.catalogo ? '<div class="note">Todavía no has guardado el catálogo: se muestra el inicial (las 9 categorías del proyecto). Se guardará al hacer el primer cambio.</div>' : ''}
        <div class="row">${chip('catVerBajas', '', verBajas, 'Ver también las dadas de baja')}<button type="button" class="btn small" data-act="catNuevaCat">+ Categoría</button></div>
        ${c.cats.filter(vis).map(k => `<div class="card stack"><div class="row" style="justify-content:space-between"><h2 style="margin:0"${tachado(k)}>${I.esc(k.c)} ${I.esc(k.n)}</h2>
            <span class="row"><button type="button" class="btn small ghost" data-act="catEditar" data-v="${k.c}">Renombrar</button><button type="button" class="btn small ghost" data-act="catBaja" data-v="${k.c}">${k.baja ? 'Recuperar' : 'Dar de baja'}</button></span></div>
          ${k.subs.filter(vis).map(s => { const els = s.elems.filter(vis); const ab = abiertas.has(s.c); return `<div class="sub">
            <div class="row" style="justify-content:space-between"><button type="button" class="btn ghost small" data-act="catAbrir" data-v="${s.c}"${tachado(s)}>${ab ? '▾' : '▸'} ${I.esc(s.c)} ${I.esc(s.n)} <span class="small muted">(${s.elems.filter(e => !e.baja).length} elementos)</span></button>
              <span class="row"><button type="button" class="btn small ghost" data-act="catEditar" data-v="${s.c}">Renombrar</button><button type="button" class="btn small ghost" data-act="catBaja" data-v="${s.c}">${s.baja ? 'Recuperar' : 'Baja'}</button></span></div>
            ${ab ? `<div class="stack" style="padding-left:1rem">${els.map(e => `<div class="row" style="justify-content:space-between"><span${tachado(e)}><b>${I.esc(e.n)}</b>${e.cientifico ? ` <i class="small">${I.esc(e.cientifico)}</i>` : ''} <span class="small muted">· ${I.UNIDADES[e.unidad] || 'ud'} · ${uso.get(e.id) || 0} fichas</span></span>
                <span class="row"><button type="button" class="btn small ghost" data-act="elemEditar" data-v="${e.id}">Editar</button><button type="button" class="btn small ghost" data-act="elemBaja" data-v="${e.id}">${e.baja ? 'Recuperar' : 'Baja'}</button></span></div>`).join('') || '<p class="small muted">Sin elementos todavía.</p>'}
              <button type="button" class="btn small" data-act="elemNuevo" data-v="${s.c}">+ Elemento en ${I.esc(s.n)}</button></div>` : ''}</div>`; }).join('')}
          <button type="button" class="btn small ghost" data-act="catNuevaSub" data-v="${k.c}">+ Subcategoría en ${I.esc(k.n)}</button></div>`).join('')}</div>`;
    }
  };
  I.acciones.catVerBajas = () => I.go('catalogo', { bajas: !I.params.bajas });
  I.acciones.catAbrir = el => { const v = el.dataset.v; abiertas.has(v) ? abiertas.delete(v) : abiertas.add(v); I.render(false); };
  const nodo = (c, cod) => { for (const k of c.cats) { if (k.c === cod) return k; for (const s of k.subs) if (s.c === cod) return s; } return null; };
  I.acciones.catNuevaCat = async () => {
    const n = await I.pedirTexto('Nueva categoría', 'Nombre de la categoría'); if (!n) return;
    const c = copia(); const sig = String(Math.max(0, ...c.cats.map(k => parseInt(k.c, 10) || 0)) + 1);
    c.cats.push({ c: sig, n: n.slice(0, 60), baja: false, subs: [{ c: sig + '.1', n: 'General', baja: false, elems: [] }] }); guardarCat(c);
  };
  I.acciones.catNuevaSub = async el => {
    const n = await I.pedirTexto('Nueva subcategoría', 'Nombre de la subcategoría'); if (!n) return;
    const c = copia(), k = nodo(c, el.dataset.v);
    const sig = k.c + '.' + (Math.max(0, ...k.subs.map(s => parseInt(s.c.split('.')[1], 10) || 0)) + 1);
    if (sig.length > 4) return I.toast('Máximo de subcategorías alcanzado en esta categoría');
    k.subs.push({ c: sig, n: n.slice(0, 60), baja: false, elems: [] }); abiertas.add(sig); guardarCat(c);
  };
  I.acciones.catEditar = async el => {
    const c = copia(), x = nodo(c, el.dataset.v);
    const n = await I.pedirTexto('Renombrar', 'Nombre', x.n); if (!n) return; x.n = n.slice(0, 60); guardarCat(c);
  };
  I.acciones.catBaja = el => { const c = copia(), x = nodo(c, el.dataset.v); x.baja = !x.baja; guardarCat(c); };
  const buscarElem = (c, id) => { for (const k of c.cats) for (const s of k.subs) { const e = s.elems.find(x => x.id === id); if (e) return { k, s, e }; } return null; };
  I.acciones.elemBaja = el => { const c = copia(), r = buscarElem(c, el.dataset.v); r.e.baja = !r.e.baja; guardarCat(c); };

  // Formulario de elemento (alta o edición). Devuelve el elemento o null.
  I.formElemento = (subC, e = {}) => new Promise(res => {
    const planta = I.catRaiz(subC) === '1';
    const m = I.modal(`<form class="stack" autocomplete="off"><h2>${e.id ? 'Editar elemento' : 'Nuevo elemento'} · ${I.esc(I.catNombre(subC))}</h2>
      <label class="f"><span>${planta ? 'Nombre común (el que verán los operarios)' : 'Nombre del elemento'}</span><input type="text" name="n" maxlength="80" required value="${I.esc(e.n || '')}" placeholder="${planta ? 'Olivo' : 'Banco de madera con respaldo'}"></label>
      ${planta ? `<label class="f"><span>Nombre científico</span><input type="text" name="cientifico" maxlength="120" value="${I.esc(e.cientifico || '')}" placeholder="Olea europaea"></label><div id="admGbif" class="chips"></div>` : ''}
      <div><span class="small muted">Unidad de medida</span><div class="chips">${Object.entries(I.UNIDADES).map(([k, t]) => `<label class="chip ${(e.unidad || 'ud') === k ? 'on' : ''}"><input type="radio" class="hidden" name="unidad" value="${k}" ${(e.unidad || 'ud') === k ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button class="btn primary">Guardar</button></div></form>`, () => res(null));
    const f = m.querySelector('form'); let key = e.key || null, t = null;
    m.addEventListener('change', ev => { if (ev.target.name === 'unidad') I.$$('.chip', ev.target.closest('.chips')).forEach(x => x.classList.toggle('on', x.contains(ev.target))); });
    m.addEventListener('input', ev => {
      if (ev.target.name !== 'cientifico') return; key = null; clearTimeout(t);
      t = setTimeout(async () => { const r = await I.gbifSugerir(ev.target.value.trim()); const b = m.querySelector('#admGbif'); if (b) b.innerHTML = r.map(x => `<button type="button" class="chip" data-g="${I.esc(x.nombre)}" data-k="${x.key}"><i>${I.esc(x.nombre)}</i>${x.familia ? ` <span class="small muted">${I.esc(x.familia)}</span>` : ''}</button>`).join(''); }, 350);
    });
    m.addEventListener('click', ev => {
      const g = ev.target.closest('[data-g]'); if (g) { f.cientifico.value = g.dataset.g; key = Number(g.dataset.k) || null; m.querySelector('#admGbif').innerHTML = ''; return; }
      if (ev.target.closest('[data-r="0"]')) I.cerrarModal();
    });
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      const out = { id: e.id || I.nuevoId(), n: f.n.value.trim().slice(0, 80), cientifico: planta ? f.cientifico.value.trim().slice(0, 120) : '', key: planta ? key : null, unidad: f.querySelector('[name=unidad]:checked')?.value || 'ud', baja: !!e.baja };
      I._onCloseModal = null; I.cerrarModal(); res(out);
    });
  });
  const repetido = (s, n, id) => s.elems.some(x => x.id !== id && !x.baja && x.n.toLowerCase() === n.toLowerCase());
  I.acciones.elemNuevo = async el => {
    const e = await I.formElemento(el.dataset.v); if (!e) return;
    const c = copia(), s = nodo(c, el.dataset.v);
    if (repetido(s, e.n, e.id)) return I.toast('Ya hay un elemento con ese nombre en esta subcategoría');
    s.elems.push(e); s.elems.sort((a, b) => a.n.localeCompare(b.n, 'es')); guardarCat(c);
  };
  I.acciones.elemEditar = async el => {
    const c0 = copia(), r0 = buscarElem(c0, el.dataset.v);
    const e = await I.formElemento(r0.s.c, r0.e); if (!e) return;
    const c = copia(), r = buscarElem(c, e.id);
    if (repetido(r.s, e.n, e.id)) return I.toast('Ya hay un elemento con ese nombre en esta subcategoría');
    Object.assign(r.e, e); r.s.elems.sort((a, b) => a.n.localeCompare(b.n, 'es')); guardarCat(c);
    // Las fichas que ya usan el elemento muestran el nombre nuevo
    const fs = [...I.S.fichas.values()].filter(f => f.elemId === e.id && (f.elemento !== e.n || (f.especie?.cientifico || '') !== e.cientifico));
    if (fs.length && await I.confirmar(`¿Actualizar también el nombre en las ${fs.length} fichas que ya usan este elemento?`, 'Actualizar')) reclasificar(fs, r.s.c, e);
  };

  /* ================= Por catalogar ================= */
  // Fichas con «Otro» o anteriores al catálogo. Se agrupan por subcategoría y texto para asignarlas de una vez.
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^otro:\s*/, '').replace(/\s+/g, ' ').trim();
  const grupos = () => {
    const g = new Map();
    I.S.fichas.forEach(f => {
      if (f.baja || (f.elemId && I.elemento(f.elemId))) return;
      const txt = f.otro ? f.otroTexto : f.elemento; const k = f.cat + '|' + norm(txt);
      if (!g.has(k)) g.set(k, { k, cat: f.cat, txt, fichas: [] });
      g.get(k).fichas.push(f);
    });
    return [...g.values()].sort((a, b) => b.fichas.length - a.fichas.length || a.cat.localeCompare(b.cat));
  };
  I.views.porcatalogar = {
    render() {
      const gs = grupos();
      return `<div class="stack"><h1>Por catalogar</h1>
        <p class="small muted">Fichas en las que el operario eligió «Otro» (o anteriores al catálogo). Asigna cada grupo a un elemento del catálogo, o créalo. Las fichas iguales se asignan juntas, y la próxima vez los operarios solo tendrán que elegirlo.</p>
        ${gs.length ? gs.map((g, i) => `<div class="card row" style="justify-content:space-between;align-items:flex-start">
          <div class="row" style="align-items:flex-start;min-width:0;flex:1">${g.fichas[0].miniatura ? `<img src="${g.fichas[0].miniatura}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px">` : ''}
            <div style="min-width:0"><b>${I.esc(g.txt || '(sin descripción)')}</b><br><span class="small muted">${I.esc(I.catNombre(g.cat))} · ${g.fichas.length} ficha${g.fichas.length > 1 ? 's' : ''} · ${[...new Set(g.fichas.map(f => f.creadoNombre))].map(I.esc).join(', ')}</span>
            <div class="row small">${g.fichas.slice(0, 6).map(f => `<button type="button" class="btn small ghost" data-act="verFicha" data-id="${f.id}">${I.esc(f.codigo)}</button>`).join('')}${g.fichas.length > 6 ? ' …' : ''}</div></div></div>
          <button type="button" class="btn primary small" data-act="pcAsignar" data-v="${i}">Asignar</button></div>`).join('') : '<div class="card muted">No hay nada por catalogar. Todas las fichas usan elementos del catálogo.</div>'}</div>`;
    }
  };

  I.acciones.pcAsignar = el => {
    const g = grupos()[+el.dataset.v]; if (!g) return;
    const subs = I.CATS.flatMap(k => k.sub.map(([c, n]) => ({ c, n: `${c} ${k.n} › ${n}` })));
    let sub = g.cat.includes('.') ? g.cat : (I.CATS.find(k => k.c === I.catRaiz(g.cat))?.sub[0] || [''])[0];
    const m = I.modal(`<form class="stack"><h2>Asignar «${I.esc(g.txt || '')}»</h2><p class="small muted">${g.fichas.length} ficha(s)</p>
      <label class="f"><span>Subcategoría</span><select name="sub">${subs.map(s => `<option value="${s.c}" ${s.c === sub ? 'selected' : ''}>${I.esc(s.n)}</option>`).join('')}</select></label>
      <div><span class="small muted">Elemento del catálogo</span><div class="chips" id="pcElems"></div></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button type="button" class="btn" data-r="nuevo">Crear elemento nuevo</button><button class="btn primary" disabled>Asignar</button></div></form>`);
    const f = m.querySelector('form'); let elegido = null;
    const pintar = () => { const els = I.elementosDe(sub); m.querySelector('#pcElems').innerHTML = els.map(e => chip('_pc', e.id, elegido === e.id, I.esc(e.n) + (e.cientifico ? ` <i class="small">${I.esc(e.cientifico)}</i>` : ''), 'data-pc="1"')).join('') || '<span class="small muted">No hay elementos en esta subcategoría: crea uno nuevo.</span>'; f.querySelector('button.primary').disabled = !elegido; };
    pintar();
    f.sub.addEventListener('change', () => { sub = f.sub.value; elegido = null; pintar(); });
    m.addEventListener('click', async ev => {
      const c = ev.target.closest('[data-pc]'); if (c) { ev.stopPropagation(); elegido = c.dataset.v; pintar(); return; }
      if (ev.target.closest('[data-r="0"]')) return I.cerrarModal();
      if (ev.target.closest('[data-r="nuevo"]')) {
        const s0 = sub; I.cerrarModal();
        const e = await I.formElemento(s0, { n: (g.txt || '').replace(/^otro:\s*/i, '').slice(0, 80), unidad: g.fichas[0].unidad });
        if (!e) return;
        const cat = copia(), s = nodo(cat, s0);
        if (repetido(s, e.n, e.id)) return I.toast('Ya hay un elemento con ese nombre: elígelo de la lista');
        s.elems.push(e); s.elems.sort((a, b) => a.n.localeCompare(b.n, 'es'));
        await guardarCat(cat); reclasificar(g.fichas, s0, e);
      }
    }, true);
    f.addEventListener('submit', ev => { ev.preventDefault(); const r = I.elemento(elegido); if (!r) return; I.cerrarModal(); reclasificar(g.fichas, sub, r.elem); });
  };

  // Reclasifica fichas: solo cambia la clasificación, nunca la cantidad, el estado, las fotos ni la validación.
  async function reclasificar(fichas, subC, e) {
    const b = I.db.batch();
    fichas.forEach(f => b.update(I.db.doc(`fichas/${f.id}`), {
      cat: subC, elemId: e.id, otro: false, otroTexto: f.otro ? (f.otroTexto || '') : (f.elemento || ''), elemento: e.n,
      especie: e.cientifico ? { comun: e.n, cientifico: e.cientifico, key: e.key || null } : null,
      reclasificadoPor: I.user.uid, reclasificadoEn: I.FV.serverTimestamp()
    }));
    try { await b.commit(); I.toast(`${fichas.length} ficha(s) asignadas a «${e.n}»`); } catch (er) { err(er); }
  }
})(window.INV);
