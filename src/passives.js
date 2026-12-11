// Pasivas de las 6 gelatinas del Vestidor: el color equipado da una ventaja real en combate.
//   Menta Original      +10 % carga del Arcoíris
//   Fresa Coral         +15 % daño y radio del disparo Rojo
//   Cian Glacial        +15 % velocidad al deslizarte en pintura y −0,25 s de recarga del Dash
//   Oro Solar           +25 % Esencia y +1 rebote del disparo Oro
//   Lavanda Cósmica     +25 % daño de las Reacciones
//   Prisma Iridiscente  +1 Cambio de cartas gratis y +10 % de probabilidad de Carta Prismática
//   Obsidiana Ámbar     +10 % daño a Jefes (Temporada 0)
//   Galaxia Neón        +15 % carga del Arcoíris (Temporada 0)
import { save } from './storage.js';

export const PASSIVE_TXT = {
  mint: '+10 % carga del Arcoíris',
  coral: '+15 % daño y radio del disparo Rojo',
  glacial: '+15 % velocidad en pintura · Dash −0,25 s',
  solar: '+25 % Esencia · +1 rebote del disparo Oro',
  lavender: '+25 % daño de las Reacciones',
  prism: '+1 Cambio de cartas gratis · +10 % Carta Prismática',
  obsidiana_ambar: '+10 % daño a Jefes',
  galaxia_neon: '+15 % carga del Arcoíris',
};

const is = (id) => save.cos.color === id;
export const pas = {
  rainbowCharge: () => (is('mint') ? 1.1 : is('galaxia_neon') ? 1.15 : 1),
  bossMul: () => (is('obsidiana_ambar') ? 1.1 : 1),   // Obsidiana Ámbar (Temporada 0)
  redMul: () => (is('coral') ? 1.15 : 1),
  slideMul: () => (is('glacial') ? 1.15 : 1),
  dashCut: () => (is('glacial') ? 0.25 : 0),
  essMul: () => (is('solar') ? 1.25 : 1),
  goldBounce: () => (is('solar') ? 1 : 0),
  reactMul: () => (is('lavender') ? 1.25 : 1),
  rerolls: () => (is('prism') ? 1 : 0),
  prismPts: () => (is('prism') ? 0.1 : 0),   // puntos de probabilidad extra de Prismática
};
