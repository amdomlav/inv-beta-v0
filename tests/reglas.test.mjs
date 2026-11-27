// Pruebas de las reglas de seguridad con el emulador de Firestore:
// npx firebase emulators:exec --only firestore --project demo-inv "node tests/reglas.test.mjs"
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs, serverTimestamp, writeBatch, increment, addDoc } from 'firebase/firestore';
const env = await initializeTestEnvironment({ projectId: 'demo-inv', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 } });
let ok = 0, ko = 0;
const t = async (name, p) => { try { await p; ok++; console.log('  ✓', name); } catch (e) { ko++; console.log('  ✗', name, '\n     ', e.message.split('\n')[0]); } };
const ctx = (uid, email) => env.authenticatedContext(uid, { email: email || `${uid}@inv-monesterio.local` }).firestore();
const anon = env.unauthenticatedContext().firestore();
const ofi = ctx('ofi', 'oficina@inv-monesterio.local'), op1 = ctx('op1'), op2 = ctx('op2'), intr = ctx('intruso');
const ts = serverTimestamp;
const ficha = (uid, extra = {}) => ({ tipo: 'via', cat: '2.2', elemento: 'Banco', cantidad: 1, unidad: 'ud', estado: 'bueno', obs: '', direccion: '', validacion: 'pendiente',
  lat: 38.08, lng: -6.27, precision: 8, zona: 21, manual: false, almacenId: '', ubicInterna: '', especie: null, miniatura: '', nFotos: 1,
  actualizadoEn: ts(), actualizadoPor: uid, codigo: 'INV-X', creadoPor: uid, creadoNombre: 'A B.', creadoEn: ts(), baja: false, comentarioOficina: '', devoluciones: 0, stockMin: 0, ...extra });

console.log('Usuarios');
await t('anónimo no lee nada', assertFails(getDoc(doc(anon, 'zonas/1'))));
await t('oficina inicial crea su perfil', assertSucceeds(setDoc(doc(ofi, 'usuarios/ofi'), { nombre: 'Ángel', inicial: 'D', rol: 'oficina', activo: true, zonas: [], almacenRestringido: true, creadoEn: ts() })));
await t('operario pide alta inactiva', assertSucceeds(setDoc(doc(op1, 'usuarios/op1'), { nombre: 'Ana', inicial: 'G', rol: 'operario', activo: false, zonas: [], almacenRestringido: false, creadoEn: ts() })));
await t('operario NO puede darse alta activa', assertFails(setDoc(doc(op2, 'usuarios/op2'), { nombre: 'Luis', inicial: 'P', rol: 'operario', activo: true, zonas: [], almacenRestringido: false, creadoEn: ts() })));
await t('operario NO puede darse rol oficina', assertFails(setDoc(doc(op2, 'usuarios/op2'), { nombre: 'Luis', inicial: 'P', rol: 'oficina', activo: false, zonas: [], almacenRestringido: false, creadoEn: ts() })));
await t('operario2 pide alta', assertSucceeds(setDoc(doc(op2, 'usuarios/op2'), { nombre: 'Luis', inicial: 'P', rol: 'operario', activo: false, zonas: [], almacenRestringido: false, creadoEn: ts() })));
await t('inactivo no lee zonas', assertFails(getDoc(doc(op1, 'zonas/21'))));
await t('operario NO se activa a sí mismo', assertFails(updateDoc(doc(op1, 'usuarios/op1'), { activo: true })));
await t('oficina activa op1 con zonas 21 y 22', assertSucceeds(updateDoc(doc(ofi, 'usuarios/op1'), { activo: true, zonas: [21, 22] })));
await t('oficina activa op2 con zona 8', assertSucceeds(updateDoc(doc(ofi, 'usuarios/op2'), { activo: true, zonas: [8] })));
await t('oficina NO se desactiva a sí misma', assertFails(updateDoc(doc(ofi, 'usuarios/ofi'), { activo: false })));
await t('operario NO lee perfil de otro', assertFails(getDoc(doc(op1, 'usuarios/op2'))));
await t('intruso sin perfil no lee', assertFails(getDoc(doc(intr, 'zonas/21'))));

console.log('Datos maestros');
await t('oficina crea zona', assertSucceeds(setDoc(doc(ofi, 'zonas/21'), { codigo: 21, nombre: 'Las Moreras', contorno: null })));
await t('oficina crea almacenes', assertSucceeds(Promise.all([setDoc(doc(ofi, 'almacenes/nave'), { nombre: 'Nave', restringido: false }), setDoc(doc(ofi, 'almacenes/portugal'), { nombre: 'Peq', restringido: true })])));
await t('operario lee zona', assertSucceeds(getDoc(doc(op1, 'zonas/21'))));
await t('operario NO cambia zona', assertFails(updateDoc(doc(op1, 'zonas/21'), { nombre: 'x' })));

console.log('Fichas');
await t('operario crea ficha en su zona', assertSucceeds(setDoc(doc(op1, 'fichas/f1'), ficha('op1'))));
await t('operario NO crea ficha fuera de su zona', assertFails(setDoc(doc(op1, 'fichas/f2'), ficha('op1', { zona: 8 }))));
await t('operario NO crea ficha a nombre de otro', assertFails(setDoc(doc(op1, 'fichas/f3'), ficha('op2'))));
await t('operario NO crea ficha ya validada', assertFails(setDoc(doc(op1, 'fichas/f4'), ficha('op1', { validacion: 'validado' }))));
await t('ficha sin GPS rechazada', assertFails(setDoc(doc(op1, 'fichas/f5'), ficha('op1', { lat: null }))));
await t('ficha con foto en el mismo lote', assertSucceeds((async () => { const b = writeBatch(op1); b.set(doc(op1, 'fichas/f6'), ficha('op1')); b.set(doc(op1, 'fichas/f6/fotos/a'), { n: 0, data: 'data:image/jpeg;base64,AAAA' }); await b.commit(); })()));
await t('foto que no es jpeg rechazada', assertFails(setDoc(doc(op1, 'fichas/f6/fotos/b'), { n: 1, data: 'data:text/html;base64,AAAA' })));
await t('op2 NO puede añadir foto a ficha de op1', assertFails(setDoc(doc(op2, 'fichas/f6/fotos/c'), { n: 1, data: 'data:image/jpeg;base64,AAAA' })));
await t('op2 NO lee ficha de op1 (otra zona)', assertFails(getDoc(doc(op2, 'fichas/f1'))));
await t('op2 NO lee foto de op1', assertFails(getDoc(doc(op2, 'fichas/f6/fotos/a'))));
await t('op1 consulta sus fichas', assertSucceeds(getDocs(query(collection(op1, 'fichas'), where('creadoPor', '==', 'op1')))));
await t('op1 consulta fichas de su zona 21', assertSucceeds(getDocs(query(collection(op1, 'fichas'), where('zona', '==', 21)))));
await t('op1 NO consulta fichas de zona 8', assertFails(getDocs(query(collection(op1, 'fichas'), where('zona', '==', 8)))));
await t('op1 NO consulta todas las fichas', assertFails(getDocs(collection(op1, 'fichas'))));
await t('operario NO se valida a sí mismo', assertFails(updateDoc(doc(op1, 'fichas/f1'), { validacion: 'validado', actualizadoEn: ts(), actualizadoPor: 'op1' })));
await t('operario edita su ficha pendiente', assertSucceeds(updateDoc(doc(op1, 'fichas/f1'), { elemento: 'Banco madera', validacion: 'pendiente', actualizadoEn: ts(), actualizadoPor: 'op1' })));
await t('operario NO cambia autor', assertFails(updateDoc(doc(op1, 'fichas/f1'), { creadoPor: 'op2', actualizadoEn: ts(), actualizadoPor: 'op1' })));
await t('operario NO borra', assertFails(deleteDoc(doc(op1, 'fichas/f1'))));
await t('oficina devuelve ficha', assertSucceeds(updateDoc(doc(ofi, 'fichas/f1'), { validacion: 'corregir', comentarioOficina: 'Falta foto', devoluciones: increment(1), actualizadoEn: ts(), actualizadoPor: 'ofi' })));
await t('operario NO resetea devoluciones', assertFails(updateDoc(doc(op1, 'fichas/f1'), { devoluciones: 0, validacion: 'pendiente', actualizadoEn: ts(), actualizadoPor: 'op1' })));
await t('operario corrige ficha devuelta', assertSucceeds(updateDoc(doc(op1, 'fichas/f1'), { obs: 'corregida', validacion: 'pendiente', actualizadoEn: ts(), actualizadoPor: 'op1' })));
await t('oficina valida', assertSucceeds(updateDoc(doc(ofi, 'fichas/f1'), { validacion: 'validado', validadoPor: 'ofi', validadoEn: ts(), actualizadoEn: ts(), actualizadoPor: 'ofi' })));
await t('operario NO edita ficha validada', assertFails(updateDoc(doc(op1, 'fichas/f1'), { obs: 'x', validacion: 'pendiente', actualizadoEn: ts(), actualizadoPor: 'op1' })));
await t('oficina NO borra (solo baja)', assertFails(deleteDoc(doc(ofi, 'fichas/f1'))));
await t('ficha almacén normal', assertSucceeds(setDoc(doc(op1, 'fichas/a1'), ficha('op1', { tipo: 'almacen', cat: '6', elemento: 'Azada', lat: null, lng: null, precision: null, zona: null, almacenId: 'nave', ubicInterna: 'P1' }))));
await t('almacén restringido sin permiso rechazado', assertFails(setDoc(doc(op1, 'fichas/a2'), ficha('op1', { tipo: 'almacen', cat: '6', lat: null, lng: null, precision: null, zona: null, almacenId: 'portugal', ubicInterna: 'P1' }))));
await t('op2 lee fichas de almacén', assertSucceeds(getDocs(query(collection(op2, 'fichas'), where('tipo', '==', 'almacen')))));

console.log('Movimientos');
const mov = (uid, extra = {}) => ({ fichaId: 'a1', codigo: 'INV-A1', almacenId: 'nave', tipo: 'salida', cantidad: 1, motivo: 'riego', zona: 21, parteId: null, por: uid, porNombre: 'x', en: ts(), ...extra });
await t('operario registra salida', assertSucceeds(addDoc(collection(op1, 'movimientos'), mov('op1'))));
await t('operario NO hace ajustes', assertFails(addDoc(collection(op1, 'movimientos'), mov('op1', { tipo: 'ajuste', cantidad: -3 }))));
await t('oficina hace ajuste negativo', assertSucceeds(addDoc(collection(ofi, 'movimientos'), mov('ofi', { tipo: 'ajuste', cantidad: -3 }))));
await t('salida en restringido sin permiso rechazada', assertFails(addDoc(collection(op1, 'movimientos'), mov('op1', { almacenId: 'portugal' }))));
await t('cantidad negativa en salida rechazada', assertFails(addDoc(collection(op1, 'movimientos'), mov('op1', { cantidad: -1 }))));
await t('movimiento a nombre de otro rechazado', assertFails(addDoc(collection(op1, 'movimientos'), mov('op2'))));

console.log('Partes y semanas');
const parte = (uid, extra = {}) => ({ uid, nombre: 'Ana G.', fecha: '2026-11-30', semana: '2026-11-30', zonas: [21], uf: 'UF0021', tarea: 'Riego', horas: 2, recursos: [], otros: '', creadoEn: ts(), ...extra });
await t('operario anota parte', assertSucceeds(setDoc(doc(op1, 'partes/p1'), parte('op1'))));
await t('parte con 20 horas rechazado', assertFails(setDoc(doc(op1, 'partes/p2'), parte('op1', { horas: 20 }))));
await t('op2 NO lee parte de op1', assertFails(getDoc(doc(op2, 'partes/p1'))));
await t('op1 consulta sus partes', assertSucceeds(getDocs(query(collection(op1, 'partes'), where('uid', '==', 'op1')))));
await t('alumno cierra su semana', assertSucceeds(setDoc(doc(op1, 'semanas/op1_2026-11-30'), { uid: 'op1', semana: '2026-11-30', obsAlumno: 'bien', vbAlumno: true })));
await t('alumno NO pone VºBº del monitor', assertFails(updateDoc(doc(op1, 'semanas/op1_2026-11-30'), { vbMonitor: true })));
await t('oficina pone VºBº monitor', assertSucceeds(updateDoc(doc(ofi, 'semanas/op1_2026-11-30'), { vbMonitor: true, obsResponsable: 'ok', vbMonitorEn: ts() })));
await t('semana cerrada: alumno NO añade parte', assertFails(setDoc(doc(op1, 'partes/p3'), parte('op1'))));
await t('semana cerrada: alumno NO borra parte', assertFails(deleteDoc(doc(op1, 'partes/p1'))));
await t('semana cerrada: alumno NO cambia obs', assertFails(updateDoc(doc(op1, 'semanas/op1_2026-11-30'), { obsAlumno: 'x' })));
await t('oficina lee todos los partes', assertSucceeds(getDocs(collection(ofi, 'partes'))));

console.log(`\n${ok} correctas, ${ko} fallidas`);
await env.cleanup(); process.exit(ko ? 1 : 0);
