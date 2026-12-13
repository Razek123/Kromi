// v1.0 · Opción A — Pasivas de ASPECTO (antes, de las gelatinas teñidas): el aspecto equipado da una ventaja real.
// Los 8 disfraces usan su perk (customization.cosPerk); el Kromi Clásico y las 6 Formas Míticas, estas:
//   Kromi Clásico     +10 % carga del Arcoíris (la de la gelatina menta original)
//   Fresa Glaseada    +15 % daño y radio del disparo Rojo
//   Cristal Helado    +15 % velocidad al deslizarte en pintura y −0,25 s de recarga del Dash
//   Espectro Neón     +25 % daño de las Reacciones
//   Ámbar Solar       +25 % Esencia y +1 rebote del disparo Oro
//   Galaxia Cósmica   +15 % carga del Arcoíris
//   Obsidiana Forja   +10 % daño a Jefes
import { save } from './storage.js';

export const PASSIVE_TXT = {
  none: '+10 % carga del Arcoíris',
  fresa_glaseada: '+15 % daño y radio del disparo Rojo',
  cristal_helado: '+15 % velocidad en pintura · Dash −0,25 s',
  espectro_neon: '+25 % daño de las Reacciones',
  ambar_solar: '+25 % Esencia · +1 rebote del disparo Oro',
  galaxia_cosmica: '+15 % carga del Arcoíris',
  obsidiana_forja: '+10 % daño a Jefes',
};

const is = (id) => save.cos.set === id;
export const pas = {
  rainbowCharge: () => (is('none') ? 1.1 : is('galaxia_cosmica') ? 1.15 : 1),
  bossMul: () => (is('obsidiana_forja') ? 1.1 : 1),
  redMul: () => (is('fresa_glaseada') ? 1.15 : 1),
  slideMul: () => (is('cristal_helado') ? 1.15 : 1),
  dashCut: () => (is('cristal_helado') ? 0.25 : 0),
  essMul: () => (is('ambar_solar') ? 1.25 : 1),
  goldBounce: () => (is('ambar_solar') ? 1 : 0),
  reactMul: () => (is('espectro_neon') ? 1.25 : 1),
  rerolls: () => 0,
  prismPts: () => 0,
};
