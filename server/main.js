import { Meteor } from 'meteor/meteor';
import { check, Match } from 'meteor/check';
import { Materias, Preguntas, Salas, Jugadores } from '../imports/api/colecciones';

// =============================
// 1. PUBLICACIONES
// =============================
Meteor.publish('materias', function () {
  return Materias.find({}, { sort: { creada: -1 } });
});

Meteor.publish('preguntas', function () {
  return Preguntas.find({}, { sort: { creada: -1 } });
});

Meteor.publish('salas', function () {
  const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return Salas.find({ creada: { $gte: ayer } }, { sort: { creada: -1 }, limit: 50 });
});

Meteor.publish('jugadores', function () {
  return Jugadores.find({}, { sort: { puntos: -1 }, limit: 50 });
});

// =============================
// 2. METODOS - MATERIAS
// =============================
Meteor.methods({
  'materias.crear': async function (datos) {
    check(datos, { nombre: String, emoji: String, color: String, descripcion: Match.Maybe(String), creador: String });
    if (!datos.nombre.trim()) throw new Meteor.Error('vacio', 'El nombre no puede estar vacio');
    const yaExiste = await Materias.find({ nombre: datos.nombre.trim() }).countAsync();
    if (yaExiste > 0) throw new Meteor.Error('duplicado', 'Esa materia ya existe');
    return Materias.insertAsync({ nombre: datos.nombre.trim(), emoji: datos.emoji || '📚', color: datos.color || '#7c3aed', descripcion: (datos.descripcion || '').trim(), creador: datos.creador || 'Anonimo', creada: new Date() });
  },

  'materias.eliminar': async function (materiaId) {
    check(materiaId, String);
    const borradas = await Preguntas.find({ materiaId }).countAsync();
    await Preguntas.removeAsync({ materiaId });
    await Materias.removeAsync(materiaId);
    return { borradas };
  },

  // =============================
  // 3. METODOS - PREGUNTAS
  // =============================
  'preguntas.crear': async function (datos) {
    check(datos, { materiaId: String, texto: String, opciones: [String], respuesta: String, dificultad: String, explicacion: Match.Maybe(String), creador: String });
    const materia = await Materias.findOneAsync(datos.materiaId);
    if (!materia) throw new Meteor.Error('no-materia', 'Esa materia no existe');
    if (datos.opciones.length !== 4) throw new Meteor.Error('opciones', 'Deben ser 4 opciones');
    return Preguntas.insertAsync({ materiaId: datos.materiaId, texto: datos.texto.trim(), opciones: datos.opciones.map(o => o.trim()), respuesta: datos.respuesta.trim(), dificultad: ['facil', 'media', 'dificil'].includes(datos.dificultad) ? datos.dificultad : 'facil', explicacion: (datos.explicacion || '').trim(), creador: datos.creador || 'Anonimo', creada: new Date() });
  },

  'preguntas.eliminar': async function (preguntaId) {
    check(preguntaId, String);
    return Preguntas.removeAsync(preguntaId);
  },

  // =============================
  // 4. METODOS - SALAS
  // =============================
  'salas.crear': async function (datos) {
    check(datos, { nombre: String, avatar: Match.Maybe(String), materias: [String], modo: String });
    const codigo = Math.random().toString(36).substring(2, 6).toUpperCase();
    const id = await Salas.insertAsync({ nombre: datos.nombre.trim(), codigo, puntos: 0, materias: datos.materias || [], modo: ['normal', 'contrarreloj', 'supervivencia'].includes(datos.modo) ? datos.modo : 'normal', jugadores: [{ nombre: datos.nombre.trim(), avatar: datos.avatar || '🦊' }], estado: 'esperando', creada: new Date() });
    return { id, codigo };
  },

  'salas.unirse': async function (codigo, nombre, avatar) {
    check(codigo, String);
    check(nombre, String);
    const sala = await Salas.findOneAsync({ codigo: codigo.toUpperCase() });
    if (!sala) throw new Meteor.Error('no-existe', 'Esa sala no existe');
    if (sala.jugadores.some(j => j.nombre === nombre)) return sala._id;
    await Salas.updateAsync(sala._id, { $push: { jugadores: { nombre: nombre.trim(), avatar: avatar || '🦊' } } });
    return sala._id;
  },

  'salas.empezar': async function (salaId) {
    check(salaId, String);
    return Salas.updateAsync(salaId, { $set: { estado: 'jugando', empezo: new Date() } });
  },

  'salas.terminar': async function (salaId, puntos) {
    check(salaId, String);
    check(puntos, Number);
    return Salas.updateAsync(salaId, { $set: { puntos, estado: 'terminada', termino: new Date() } });
  },

  // =============================
  // 5. METODOS - RANKING / STATS
  // =============================
  'jugadores.guardarResultado': async function (datos) {
    check(datos, { nombre: String, avatar: Match.Maybe(String), puntos: Number, correctas: Number, totalPreguntas: Number, modo: String });
    return Jugadores.insertAsync({ nombre: datos.nombre.trim(), avatar: datos.avatar || '🦊', puntos: datos.puntos, correctas: datos.correctas, totalPreguntas: datos.totalPreguntas, precision: datos.totalPreguntas > 0 ? Math.round((datos.correctas / datos.totalPreguntas) * 100) : 0, modo: datos.modo, fecha: new Date() });
  },

  'jugadores.limpiarRanking': async function () {
    return Jugadores.removeAsync({});
  },

  'salas.limpiarAntiguas': async function () {
    const hace2Dias = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    return Salas.removeAsync({ creada: { $lt: hace2Dias } });
  },

  'stats.generales': async function () {
    return {
      totalMaterias: await Materias.find().countAsync(),
      totalPreguntas: await Preguntas.find().countAsync(),
      totalSalas: await Salas.find().countAsync(),
      totalJugadores: await Jugadores.find().countAsync(),
      fecha: new Date(),
    };
  },
});

// =============================
// 6. INICIO
// =============================
Meteor.startup(async () => {
  const totalMaterias = await Materias.find().countAsync();
  const totalPreguntas = await Preguntas.find().countAsync();
  const totalJugadores = await Jugadores.find().countAsync();
  console.log('=================================');
  console.log('EduQuiz Battle - Servidor listo');
  console.log('Materias:', totalMaterias);
  console.log('Preguntas:', totalPreguntas);
  console.log('Jugadores:', totalJugadores);
  console.log('Sin datos de ejemplo - todo lo crea el usuario');
  console.log('=================================');
});