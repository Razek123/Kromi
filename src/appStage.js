// Etapa de la app (VITE_APP_STAGE, la fija vite.config.js; por defecto 'beta_final'):
//   'beta_final'  Release Candidate / Beta Final: pantalla de agradecimiento al vencer a Lord Monocromo y
//                 tienda de prueba a $0.
//   'production'  Lanzamiento Oficial: sin pantalla de cierre de Beta (el juego sigue al epílogo / post-game)
//                 y sin compras simuladas. La vinculación de correo y la Bóveda de Fundadores siguen activas
//                 para que los testers reclamen sus aspectos.
// Pieza sin dependencias (la leen config.js, data/seasons.js y la UI sin ciclos de importación).
export const APP_STAGE = import.meta.env.VITE_APP_STAGE === 'production' ? 'production' : 'beta_final';
export const IS_BETA_FINAL = APP_STAGE === 'beta_final';
export const IS_PRODUCTION = APP_STAGE === 'production';
