/* INV BETA V0 · Configuración del proyecto
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados.
   firebaseConfig no es secreto: identifica el proyecto. La seguridad está en las reglas de Firestore (firestore.rules). */
window.INV_CONFIG = {
  firebaseConfig: null, // ← pegar aquí el objeto firebaseConfig del proyecto inv-beta-v0
  dominioUsuarios: "inv-monesterio.local", // "operario01" se convierte en operario01@inv-monesterio.local
  mapa: { centro: [38.0875, -6.27444], zoom: 15 }
};
