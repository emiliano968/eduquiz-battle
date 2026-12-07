import { Mongo } from 'meteor/mongo';

export const Materias = new Mongo.Collection('materias');
export const Preguntas = new Mongo.Collection('preguntas');
export const Salas = new Mongo.Collection('salas');
export const Jugadores = new Mongo.Collection('jugadores');
export const Resultados = new Mongo.Collection('resultados');