/* INV BETA V0 · Arranque y acceso.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const app = () => I.$('#app');
  const pantalla = html => { I.limpiarMapas(); I.$('#tabs').classList.add('hidden'); app().innerHTML = html; };

  if (!I.iniciarFirebase()) {
    pantalla(`<div class="login card stack"><h1>Falta configurar Firebase</h1><p>Pega el objeto <code>firebaseConfig</code> del proyecto en <code>config.js</code> y vuelve a cargar la página.</p></div>`);
    return;
  }

  const login = (msg = '') => {
    let info = '';
    if (location.hash === '#inactividad') info = 'Se cerró la sesión tras 5 minutos sin usar la aplicación. Vuelve a entrar.';
    return pantalla(`<form class="login card stack" id="formLogin" autocomplete="on">
      <div class="brand" style="font-size:1.3rem"><span class="dot"></span>INV <span class="muted small">Beta V0</span></div>
      <p class="muted">Inventario de vía pública y almacén · Ayuntamiento de Monesterio</p>
      ${msg ? `<div class="note bad">${I.esc(msg)}</div>` : ''}
      ${info ? `<div class="note">${I.esc(info)}</div>` : ''}
      <label class="f"><span>Usuario</span><input type="text" name="u" required autocapitalize="none" autocomplete="username" placeholder="operario01"></label>
      <label class="f"><span>Contraseña</span><input type="password" name="p" required autocomplete="current-password"></label>
      <button class="btn primary block">Entrar</button>
      <p class="small muted">Las cuentas las entrega el administrador. Esta aplicación solo usa la cámara y la ubicación cuando haces una ficha, y al salir borra sus datos del móvil.</p>
    </form>`);
  };
  document.addEventListener('submit', async e => {
    if (e.target.id === 'formLogin') {
      e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true;
      try { await I.auth.signInWithEmailAndPassword(I.correo(e.target.u.value), e.target.p.value); }
      catch (er) { login(['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(er.code) ? 'Usuario o contraseña incorrectos.' : er.code === 'auth/network-request-failed' ? 'Sin conexión. La primera vez hay que entrar con internet.' : er.code === 'auth/user-disabled' ? 'Esta cuenta está desactivada.' : 'No se ha podido entrar: ' + (er.code || er.message)); }
    }
    if (e.target.id === 'formAlta') {
      e.preventDefault(); const f = e.target;
      const d = { nombre: f.nombre.value.trim().slice(0, 40), inicial: f.inicial.value.trim().replace('.', '').slice(0, 3).toUpperCase(), rol: 'operario', activo: false, zonas: [], almacenRestringido: false, creadoEn: I.FV.serverTimestamp() };
      // Primera cuenta de administrador (se crea en la consola de Firebase). El resto de cuentas las crea el administrador desde la app.
      if (I.user.email === `admin@${I.CFG.dominioUsuarios}`) Object.assign(d, { rol: 'admin', activo: true });
      else if (I.user.email === `oficina@${I.CFG.dominioUsuarios}`) Object.assign(d, { rol: 'oficina', activo: true });
      try { await I.db.doc(`usuarios/${I.user.uid}`).set(d); } catch (er) { I.toast('No se ha podido enviar: ' + (er.code || er.message), 6000); }
    }
  });

  const alta = () => pantalla(`<form class="login card stack" id="formAlta">
      <h1>Primera vez</h1><p>Escribe tu nombre y la inicial de tu primer apellido. Es el único dato personal que guarda la aplicación.</p>
      <label class="f"><span>Nombre</span><input type="text" name="nombre" required maxlength="40" autocomplete="off"></label>
      <label class="f"><span>Inicial del apellido</span><input type="text" name="inicial" required maxlength="2" autocomplete="off" style="max-width:6rem"></label>
      <button class="btn primary block">Enviar</button>
      <button type="button" class="btn ghost block" data-act="salir">Salir</button></form>`);
  const espera = () => pantalla(`<div class="login card stack"><h1>Cuenta pendiente</h1><p>Hola, ${I.esc(I.perfil.nombre)}. El administrador tiene que activar tu cuenta y la oficina asignarte tus zonas. Esta pantalla cambiará sola cuando lo haga.</p>
      <button type="button" class="btn ghost block" data-act="salir">Salir</button></div>`);

  let perfilUnsub = null, arrancado = false;
  I.auth.onAuthStateChanged(u => {
    if (perfilUnsub) { perfilUnsub(); perfilUnsub = null; }
    I.parar(); I.user = u; I.perfil = null; arrancado = false; I.pintarCabecera();
    if (I.inactividadReiniciar) I.inactividadReiniciar();
    if (!u) return login();
    if (location.hash === '#inactividad') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    pantalla('<p class="muted">Cargando…</p>');
    perfilUnsub = I.db.doc(`usuarios/${u.uid}`).onSnapshot(d => {
      // Se espera a que el servidor confirme el perfil: los permisos dependen de lo que tiene el servidor, no de la copia local.
      if (d.metadata.hasPendingWrites) return;
      const antes = I.perfil; I.perfil = d.exists ? d.data() : null; I.pintarCabecera();
      if (!I.perfil) return alta();
      if (!I.perfil.activo) { I.parar(); arrancado = false; return espera(); }
      // Si cambian el rol o las zonas, se vuelve a suscribir con los permisos nuevos
      const cambio = !antes || antes.rol !== I.perfil.rol || JSON.stringify(antes.zonas || []) !== JSON.stringify(I.perfil.zonas || []) || antes.activo !== I.perfil.activo;
      if (!arrancado || cambio) {
        arrancado = true; I.suscribir();
        if (!antes || antes.rol !== I.perfil.rol || !antes.activo) I.go(I.esAdmin() ? 'cuentas' : I.esOficina() ? 'mapa' : 'inicio'); else I.render(true);
      }
    }, er => { console.error(er); login('No se puede leer tu perfil: ' + (er.code || er.message)); });
  });

  // Aviso al cerrar la pestaña con cambios sin enviar
  window.addEventListener('beforeunload', e => { if (I.S.pendientes > 0) { e.preventDefault(); e.returnValue = ''; } });
})(window.INV);
