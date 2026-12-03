/* INV BETA V0 · Cierre de sesión por inactividad.
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados. */
'use strict';
(I => {
  const LIMITE = (Number(I.CFG.inactividadSeg) || 300) * 1000;   // 5 minutos sin tocar la app
  const AVISO = Math.min(60 * 1000, LIMITE / 2);                   // aviso 1 minuto antes
  let ultima = Date.now(), cerrando = false, caja = null;

  const conSesion = () => !!(I.user && I.perfil);

  const quitarAviso = () => { if (caja && !cerrando) { caja.remove(); caja = null; } };
  const actividad = () => { if (cerrando) return; ultima = Date.now(); quitarAviso(); };
  ['pointerdown', 'keydown', 'touchstart', 'wheel', 'input'].forEach(ev => document.addEventListener(ev, actividad, { capture: true, passive: true }));

  const pintar = html => {
    if (!caja) { caja = document.createElement('div'); caja.id = 'inactividad'; document.body.appendChild(caja); }
    caja.innerHTML = html;
  };

  async function cerrar() {
    cerrando = true;
    I.cerrarModal && I.cerrarModal();
    // Pantalla opaca: nadie puede ver ni usar la app mientras se cierra.
    const esperar = () => {
      if (I.S.pendientes > 0) {
        pintar(`<div class="ina-bloqueo"><div class="card stack"><h2>Sesión cerrada por inactividad</h2>
          <p>Quedan <b>${I.S.pendientes}</b> cambios por enviar. La sesión terminará sola en cuanto se envíen.</p>
          <p class="small muted">${navigator.onLine ? 'Enviando…' : 'Sin conexión: conéctate a internet o a la wifi del centro.'}</p></div></div>`);
        setTimeout(esperar, 2000);
        return;
      }
      pintar('<div class="ina-bloqueo"><div class="card"><p>Cerrando la sesión por inactividad…</p></div></div>');
      try { history.replaceState(null, '', location.pathname + location.search + '#inactividad'); } catch (e) {}
      I.salir(true);
    };
    esperar();
  }

  function comprobar() {
    if (cerrando) return;
    if (!conSesion()) { ultima = Date.now(); quitarAviso(); return; }
    const quieto = Date.now() - ultima;
    if (quieto >= LIMITE) return cerrar();
    if (quieto >= LIMITE - AVISO) {
      const s = Math.ceil((LIMITE - quieto) / 1000);
      pintar(`<div class="ina-aviso" role="alert"><b>¿Sigues ahí?</b> Por inactividad, la sesión se cerrará en ${s} s. Toca la pantalla para seguir.</div>`);
    }
  }
  setInterval(comprobar, 1000);
  // Al volver a la app (móvil bloqueado, otra pestaña) se comprueba en el acto: los temporizadores se paran en segundo plano.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') comprobar(); });
  window.addEventListener('pageshow', comprobar);
  window.addEventListener('focus', comprobar);

  I.inactividadReiniciar = () => { ultima = Date.now(); };
})(window.INV);
