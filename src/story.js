// Prólogo narrativo: 3 viñetas estilo cómic/arcade (solo la primera vez; se puede volver a ver en Ajustes).
// DOM + CSS (animaciones suaves por compositor). Cada imagen tiene respaldo procedural si falta.
import { LOGO_URL, spriteUrl } from './assets.js';
import { save, writeSave } from './storage.js';
import { sfxTap, sfxFanfare } from './audio.js';

const PANELS = [
  {
    cls: 'p-dawn', img: LOGO_URL, fb: 'logo', kick: 'CROMALIA',
    text: 'Cromalia era un reino que brillaba con todos los colores del arcoíris.',
  },
  {
    cls: 'p-ink', img: spriteUrl('boss-tintero.webp'), fb: 'ink', kick: 'LA GRAN MANCHA',
    text: 'Hasta que la Gran Mancha volcó su tinta y se bebió cada color. El mundo quedó gris.',
  },
  {
    cls: 'p-hope', img: spriteUrl('kromi-idle.webp'), fb: 'kromi', kick: 'KROMI DESPIERTA',
    text: 'En la pradera despertó una última gota de gelatina: Kromi. ¡Es hora de devolver el color!',
  },
];

let root = null;

function build() {
  root = document.createElement('div');
  root.id = 'story';
  root.className = 'hidden';
  root.innerHTML = `
    <div class="halftone"></div>
    <div class="frame candy">
      <div class="art"><div class="burst"></div><img alt=""><div class="fb"></div><div class="drips"></div></div>
    </div>
    <div class="side">
      <div class="cap candy"><div class="kick"></div><div class="txt"></div></div>
      <div class="dots">${PANELS.map(() => '<i></i>').join('')}</div>
      <div class="row">
        <button class="skip" type="button">Saltar</button>
        <button class="next btn-big candy" type="button"><span>SIGUIENTE</span></button>
      </div>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  const img = root.querySelector('.art img');
  // Respaldo: si la imagen falla, se dibuja una forma CSS caricatura en su lugar
  img.onerror = () => { img.style.display = 'none'; root.querySelector('.fb').style.display = 'block'; };
}

function show(i) {
  const P = PANELS[i];
  const frame = root.querySelector('.frame'), img = root.querySelector('.art img'), fb = root.querySelector('.fb');
  root.dataset.p = i;
  frame.className = 'frame candy ' + P.cls;
  img.style.display = '';
  fb.style.display = 'none';
  fb.className = 'fb ' + P.fb;
  img.src = P.img;
  root.querySelector('.kick').textContent = P.kick;
  root.querySelector('.txt').textContent = P.text;
  root.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i));
  root.querySelector('.next span').textContent = i === PANELS.length - 1 ? '¡A JUGAR!' : 'SIGUIENTE';
  // Reinicia la animación de entrada de la viñeta
  frame.classList.remove('enter'); void frame.offsetWidth; frame.classList.add('enter');
  const cap = root.querySelector('.cap');
  cap.classList.remove('enter'); void cap.offsetWidth; cap.classList.add('enter');
}

// Muestra el prólogo y resuelve al terminar o saltar. Marca el prólogo como visto.
export function playStory() {
  if (!root) build();
  let i = 0;
  show(0);
  root.classList.remove('hidden');
  return new Promise((resolve) => {
    const done = () => {
      save.prologue = true; writeSave();
      root.classList.add('out');
      setTimeout(() => { root.classList.add('hidden'); root.classList.remove('out'); resolve(); }, 320);
    };
    root.querySelector('.next').onclick = () => {
      if (i >= PANELS.length - 1) { sfxFanfare(); done(); return; }
      sfxTap();
      show(++i);
    };
    root.querySelector('.skip').onclick = () => { sfxTap(); done(); };
  });
}
