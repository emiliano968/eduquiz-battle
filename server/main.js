import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { check, Match } from 'meteor/check';

// ==============================
// COLECCIONES
// ==============================
export const Materias = new Mongo.Collection('materias');
export const Preguntas = new Mongo.Collection('preguntas');
export const Resultados = new Mongo.Collection('resultados');
export const Salas = new Mongo.Collection('salas');

// ==============================
// PUBLICACIONES
// ==============================
if (Meteor.isServer) {
  Meteor.publish('materias', function () {
    return Materias.find({}, { sort: { creadaEn: -1 } });
  });

  Meteor.publish('preguntas', function () {
    return Preguntas.find({}, { sort: { creadaEn: 1 } });
  });

  Meteor.publish('preguntasPorMateria', function (materiaId) {
    check(materiaId, String);
    return Preguntas.find({ materiaId }, { sort: { creadaEn: 1 } });
  });

  Meteor.publish('resultados', function () {
  return Resultados.find({}, { sort: { fecha: -1 } });
  });

  Meteor.publish('salas', function () {
  return Salas.find({});
});
}

// ==============================
// FUNCIONES DE AYUDA
// ==============================
function limpiarTexto(texto) {
  if (!texto) return '';
  return String(texto).trim();
}

function validarOpciones(opciones) {
  if (!Array.isArray(opciones) || opciones.length < 2) {
    throw new Meteor.Error('opciones-invalidas', 'La pregunta debe tener al menos 2 opciones');
  }
  const limpias = opciones.map((o) => limpiarTexto(o));
  if (limpias.some((o) => o === '')) {
    throw new Meteor.Error('opciones-vacias', 'Ninguna opción puede estar vacía');
  }
  return limpias;
}

// ==============================
// MÉTODOS
// ==============================
Meteor.methods({
  // ---------- MATERIAS ----------

  async 'materias.crear'(nombre, descripcion) {
    check(nombre, String);
    check(descripcion, Match.Maybe(String));

    const nombreLimpio = limpiarTexto(nombre);
    if (!nombreLimpio) {
      throw new Meteor.Error('nombre-vacio', 'El nombre de la materia no puede estar vacío');
    }

    const id = await Materias.insertAsync({
      nombre: nombreLimpio,
      descripcion: limpiarTexto(descripcion),
      creadaEn: new Date(),
      actualizadaEn: new Date(),
    });

    console.log('MATERIA CREADA', id, nombreLimpio);
    return id;
  },

  async 'materias.editar'(id, nombre, descripcion) {
    check(id, String);
    check(nombre, String);
    check(descripcion, Match.Maybe(String));

    const nombreLimpio = limpiarTexto(nombre);
    if (!nombreLimpio) {
      throw new Meteor.Error('nombre-vacio', 'El nombre no puede estar vacío');
    }

    const resultado = await Materias.updateAsync(id, {
      $set: {
        nombre: nombreLimpio,
        descripcion: limpiarTexto(descripcion),
        actualizadaEn: new Date(),
      },
    });

    console.log('MATERIA EDITADA', id, resultado);
    return resultado;
  },

  async 'materias.borrar'(id) {
    check(id, String);
    console.log('BORRANDO MATERIA', id);

    // 1. Primero borra todas sus preguntas
    const preguntasBorradas = await Preguntas.removeAsync({ materiaId: id });
    console.log('Preguntas borradas', preguntasBorradas);

    // 2. Luego borra la materia
    const materiasBorradas = await Materias.removeAsync(id);
    console.log('Materias borradas', materiasBorradas);

    return materiasBorradas;
  },

  async 'materias.contarPreguntas'(materiaId) {
    check(materiaId, String);
    return await Preguntas.find({ materiaId }).countAsync();
  },

  // ---------- PREGUNTAS ----------

  async 'preguntas.crear'(materiaId, texto, opciones, respuestaCorrecta) {
    check(materiaId, String);
    check(texto, String);
    check(opciones, [String]);
    check(respuestaCorrecta, Number);

    const textoLimpio = limpiarTexto(texto);
    if (!textoLimpio) {
      throw new Meteor.Error('texto-vacio', 'La pregunta no puede estar vacía');
    }

    const opcionesLimpias = validarOpciones(opciones);

    if (respuestaCorrecta < 0 || respuestaCorrecta >= opcionesLimpias.length) {
      throw new Meteor.Error('respuesta-invalida', 'La respuesta correcta no es válida');
    }

    // Verificar que la materia exista
    const materia = await Materias.findOneAsync(materiaId);
    if (!materia) {
      throw new Meteor.Error('materia-no-existe', 'La materia no existe');
    }

    const id = await Preguntas.insertAsync({
      materiaId,
      texto: textoLimpio,
      opciones: opcionesLimpias,
      respuestaCorrecta,
      creadaEn: new Date(),
      actualizadaEn: new Date(),
    });

    console.log('PREGUNTA CREADA', id);
    return id;
  },

  async 'preguntas.editar'(id, texto, opciones, respuestaCorrecta) {
    check(id, String);
    check(texto, String);
    check(opciones, [String]);
    check(respuestaCorrecta, Number);

    const textoLimpio = limpiarTexto(texto);
    if (!textoLimpio) {
      throw new Meteor.Error('texto-vacio', 'La pregunta no puede estar vacía');
    }

    const opcionesLimpias = validarOpciones(opciones);

    const resultado = await Preguntas.updateAsync(id, {
      $set: {
        texto: textoLimpio,
        opciones: opcionesLimpias,
        respuestaCorrecta,
        actualizadaEn: new Date(),
      },
    });

    console.log('PREGUNTA EDITADA', id);
    return resultado;
  },

  async 'preguntas.crearLote'(materiaId, lista) {
    check(materiaId, String);
    check(lista, Array);

    // Borra las anteriores de esa materia
    await Preguntas.removeAsync({ materiaId });
    console.log('LOTE: preguntas anteriores borradas de', materiaId);

    // Inserta las nuevas una por una
    let insertadas = 0;
    for (const p of lista) {
      if (!p || !p.texto || !Array.isArray(p.opciones)) continue;
      const opcionesLimpias = validarOpciones(p.opciones);
      await Preguntas.insertAsync({
        materiaId,
        texto: limpiarTexto(p.texto),
        opciones: opcionesLimpias,
        respuestaCorrecta: p.respuestaCorrecta || 0,
        creadaEn: new Date(),
        actualizadaEn: new Date(),
      });
      insertadas += 1;
    }

    console.log('LOTE: insertadas', insertadas);
    return insertadas;
  },

  async 'preguntas.borrar'(id) {
    check(id, String);
    console.log('BORRANDO PREGUNTA', id);
    const resultado = await Preguntas.removeAsync(id);
    console.log('Pregunta borrada', resultado);
    return resultado;
  },

  async 'preguntas.limpiarPorMateria'(materiaId) {
    check(materiaId, String);
    console.log('LIMPIANDO PREGUNTAS DE', materiaId);
    const resultado = await Preguntas.removeAsync({ materiaId });
    console.log('Preguntas limpiadas', resultado);
    return resultado;
  },

  async 'preguntas.duplicar'(id) {
    check(id, String);
    const original = await Preguntas.findOneAsync(id);
    if (!original) {
      throw new Meteor.Error('pregunta-no-existe', 'La pregunta no existe');
    }
    delete original._id;
    original.creadaEn = new Date();
    original.actualizadaEn = new Date();
    original.texto = original.texto + ' (copia)';
    return await Preguntas.insertAsync(original);
  },

  async 'resultados.guardar'(datos) {
  check(datos, Object);
  return await Resultados.insertAsync({
    materiaId: datos.materiaId,
    materiaNombre: datos.materiaNombre,
    nombreAlumno: datos.nombreAlumno || 'Anónimo',
    aciertos: datos.aciertos,
    total: datos.total,
    porcentaje: Math.round((datos.aciertos / datos.total) * 100),
    fecha: new Date(),
  });
},

async 'resultados.borrar'(id) {
  check(id, String);
  return await Resultados.removeAsync(id);
},

async 'resultados.borrarTodos'() {
  return await Resultados.removeAsync({});
},
});

Meteor.startup(() => {
  console.log('EduQuiz servidor listo. Materias y Preguntas cargadas.');
});

Meteor.methods({
  'salas.crear': async function (datos) {
  const codigo = Math.random().toString(36).substring(2, 6).toUpperCase();
  const id = await Salas.insertAsync({
    nombre: datos.nombre,
    codigo: codigo,
    puntos: 0,
    materias: datos.materias,
    modo: datos.modo,
    jugadores: [{ nombre: datos.nombre, avatar: datos.avatar, puntos: 0 }],
    creadoEn: new Date()
  });
  return { _id: id, codigo };
},

'salas.unirse': async function (codigo, nombre, avatar) {
   const codigoLimpio = codigo.trim().toUpperCase();
   const sala = await Salas.findOneAsync({ codigo: codigoLimpio });
   if (!sala) throw new Meteor.Error('no-existe', 'Esa sala no existe');
   const yaEsta = sala.jugadores.find(j => j.nombre === nombre);
   if (!yaEsta) {
    await Salas.updateAsync(sala._id, { $push: { jugadores: { nombre, avatar, puntos: 0 } } });
  }
  return await Salas.findOneAsync(sala._id);
   }
});