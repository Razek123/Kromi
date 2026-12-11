// Pasivas de las 6 gelatinas del Vestidor: el color equipado da una ventaja real en combate.
//   Menta Original      +10 % carga del Arcoíris
//   Fresa Coral         +15 % daño y radio del disparo Rojo
//   Cian Glacial        +15 % velocidad al deslizarte en pintura y −0,25 s de recarga del Dash
//   Oro Solar           +25 % Esencia y +1 rebote del disparo Oro
//   Lavanda Cósmica     +25 % daño de las Reacciones
//   Prisma Iridiscente  +1 Cambio de cartas gratis y +10 % de probabilidad de Carta Prismática
import { save } from './storage.js';

export const PASSIVE_TXT = {
  mint: '+10 % carga del Arcoíris',
  coral: '+15 % daño y radio del disparo Rojo',
  glacial: '+15 % velocidad en pintura · Dash −0,25 s',
  solar: '+25 % Esencia · +1 rebote del disparo Oro',
  lavender: '+25 % daño de las Reacciones',
  prism: '+1 Cambio de cartas gratis · +10 % Carta Prismática',
};

const is = (id) => save.cos.color === id;
export const pas = {
  rainbowCharge: () => (is('mint') ? 1.1 : 1),
  redMul: () => (is('coral') ? 1.15 : 1),
  slideMul: () => (is('glacial') ? 1.15 : 1),
  dashCut: () => (is('glacial') ? 0.25 : 0),
  essMul: () => (is('solar') ? 1.25 : 1),
  goldBounce: () => (is('solar') ? 1 : 0),
  reactMul: () => (is('lavender') ? 1.25 : 1),
  rerolls: () => (is('prism') ? 1 : 0),
  prismPts: () => (is('prism') ? 0.1 : 0),   // puntos de probabilidad extra de Prismática
};
