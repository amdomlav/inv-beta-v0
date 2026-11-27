/* INV BETA V0 · Configuración del proyecto
   © 2026 Ángel Manuel Domínguez Lavado. Todos los derechos reservados.
   firebaseConfig no es secreto: identifica el proyecto. La seguridad está en las reglas de Firestore (firestore.rules). */
window.INV_CONFIG = {
  firebaseConfig: {
    apiKey: "AIzaSyA7pfzbaHTvtbZLaiWPNZotDwwf-7FU05U",
    authDomain: "inv-beta-v0.firebaseapp.com",
    projectId: "inv-beta-v0",
    storageBucket: "inv-beta-v0.firebasestorage.app",
    messagingSenderId: "829322831186",
    appId: "1:829322831186:web:6b9927ce31f26b7fc1c68b"
    // measurementId no se usa: la app no carga Google Analytics (privacidad del alumnado)
  },
  dominioUsuarios: "inv-monesterio.local", // "operario01" se convierte en operario01@inv-monesterio.local
  mapa: { centro: [38.0875, -6.27444], zoom: 15 }
};
