// Réglages de l'application sur cet appareil (localStorage « doumouni.settings », hors des données de compte).
// Appliqués tout de suite (thème, taille du texte, animations) et lus par le fil (lecture automatique, son).

const KEY = 'doumouni.settings';
/** Numéro de version affiché (Moi, Paramètres) : permet de vérifier que le téléphone a la dernière version. */
/** Adresse courriel de contact affichée dans « Nous contacter » (pas de numéro de téléphone). */
export const CONTACT_EMAIL = 'contact@doumouni.app';
export const VERSION = '8.4';
const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export const DEFAULTS = {
  theme: 'dark', // 'auto' | 'light' | 'dark' (sombre par défaut)
  text: 'normal', // 'normal' | 'large' | 'xl'
  autoplay: 'always', // 'always' | 'wifi' | 'never'
  sound: false, // son des vidéos activé par défaut
  calm: reduce(), // réduire les animations
  hideLikes: false, // masquer le nombre de « j'aime »
  restricted: false, // mode restreint : masque les recettes avec alcool
  commentFilter: true, // masque les commentaires blessants
  muteWords: '', // mots à masquer dans les commentaires (séparés par des virgules)
  pin: '', // code de verrouillage (empreinte, jamais le code lui-même)
  histAuto: false, // effacer les recettes vues après 30 jours
  notif: { follows: true, recipes: true, reviews: true, tokens: true, messages: true, pause: false }, // types affichés + pause générale
};

let cur = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...DEFAULTS, ...s, notif: { ...DEFAULTS.notif, ...(s.notif || {}) } }; } catch { return { ...DEFAULTS }; }
}
export const settings = () => cur;
export function setSetting(key, value) {
  cur = { ...cur, [key]: value };
  try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* navigation privée */ }
  applySettings();
}

/** Thème, taille du texte et animations, appliqués à la page. */
export function applySettings() {
  const html = document.documentElement;
  if (cur.theme === 'auto') delete html.dataset.theme; else html.dataset.theme = cur.theme;
  html.dataset.text = cur.text;
  html.classList.toggle('calm', !!cur.calm);
  const dark = cur.theme === 'dark' || (cur.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#161412' : '#f4f1ec');
}

/** Les vidéos du fil peuvent-elles se lancer seules ? (réglage + réseau quand le téléphone l'indique) */
export function canAutoplay() {
  if (cur.autoplay === 'never') return false;
  if (cur.autoplay === 'wifi') {
    const c = navigator.connection;
    if (c?.saveData) return false;
    if (c?.type) return c.type === 'wifi' || c.type === 'ethernet';
  }
  return true;
}
