// Langues : français (par défaut), anglais et espagnol ; les langues du pays sont proposées en premier (langChoices).
// Les écrans sont écrits en français ; en anglais, chaque texte affiché est remplacé
// à la volée grâce au dictionnaire EN (phrase exacte) et aux modèles PATTERNS (phrases avec nombres).
// Un élément marqué data-notr (ex. texte écrit par un utilisateur) n'est jamais traduit.
// Le dictionnaire anglais (≈ 60 Ko) n'est chargé que si l'anglais est choisi.
let EN = {};
let PATTERNS = [];

const KEY = 'doumouni.lang';
let current = 'fr';
try {
  const nav = (navigator.language || 'fr').toLowerCase();
  current = localStorage.getItem(KEY) || (nav.startsWith('fr') ? 'fr' : nav.startsWith('es') ? 'es' : 'en');
  if (!['fr', 'en', 'es'].includes(current)) current = 'fr';
} catch { /* navigation privée */ }

export const lang = () => current;

// ---- Langues proposées selon le pays (les langues du pays d'abord, les autres ensuite) ----
/** Langues disponibles dans l'appli. Pour en ajouter une : son nom ici + son dictionnaire (i18n-xx.js). */
export const LANGS = { fr: 'Français', en: 'English', es: 'Español' };
// Langues principales parlées dans chaque pays, dans l'ordre (y compris celles qui viendront plus tard : bambara, wolof, arabe, chinois…)
const COUNTRY_LANGS = {
  CA: ['en', 'fr'], US: ['en', 'es'], MX: ['es', 'en'], HT: ['fr', 'ht'], GB: ['en'], IE: ['en'], AU: ['en'],
  FR: ['fr'], BE: ['fr', 'nl', 'de'], CH: ['fr', 'de', 'it'], LU: ['fr', 'de'], MC: ['fr'], ES: ['es', 'ca'], PT: ['pt'], IT: ['it'], DE: ['de'],
  ML: ['fr', 'bm'], SN: ['fr', 'wo'], CI: ['fr'], BF: ['fr'], NE: ['fr'], TG: ['fr'], BJ: ['fr'], GN: ['fr'], MR: ['ar', 'fr'], CM: ['fr', 'en'],
  GA: ['fr'], CG: ['fr'], CD: ['fr', 'ln', 'sw'], TD: ['fr', 'ar'], CF: ['fr'], MG: ['fr', 'mg'], RW: ['rw', 'en', 'fr'], BI: ['fr'],
  MA: ['ar', 'fr'], DZ: ['ar', 'fr'], TN: ['ar', 'fr'], EG: ['ar', 'en'], NG: ['en'], GH: ['en'], KE: ['en', 'sw'], ZA: ['en'],
  CO: ['es'], AR: ['es'], PE: ['es'], CL: ['es'], VE: ['es'], EC: ['es'], BO: ['es'], CU: ['es'], DO: ['es'], GT: ['es'],
  CN: ['zh'], TW: ['zh'], JP: ['ja'], IN: ['hi', 'en'], BR: ['pt'],
};
const TZ_COUNTRY = {
  Bamako: 'ML', Dakar: 'SN', Abidjan: 'CI', Ouagadougou: 'BF', Niamey: 'NE', Lome: 'TG', 'Porto-Novo': 'BJ', Conakry: 'GN', Nouakchott: 'MR',
  Douala: 'CM', Libreville: 'GA', Brazzaville: 'CG', Kinshasa: 'CD', Lubumbashi: 'CD', Ndjamena: 'TD', Bangui: 'CF', Kigali: 'RW', Bujumbura: 'BI',
  Casablanca: 'MA', Algiers: 'DZ', Tunis: 'TN', Cairo: 'EG', Lagos: 'NG', Accra: 'GH', Nairobi: 'KE', Johannesburg: 'ZA', Antananarivo: 'MG',
  Paris: 'FR', Brussels: 'BE', Zurich: 'CH', Luxembourg: 'LU', Monaco: 'MC', Madrid: 'ES', Lisbon: 'PT', Rome: 'IT', Berlin: 'DE', London: 'GB', Dublin: 'IE',
  Mexico_City: 'MX', Bogota: 'CO', Buenos_Aires: 'AR', Lima: 'PE', Santiago: 'CL', Caracas: 'VE', Guayaquil: 'EC', La_Paz: 'BO', Havana: 'CU', Santo_Domingo: 'DO', Guatemala: 'GT',
  'Port-au-Prince': 'HT', Sao_Paulo: 'BR', Shanghai: 'CN', Taipei: 'TW', Tokyo: 'JP', Kolkata: 'IN', Calcutta: 'IN', Sydney: 'AU', Melbourne: 'AU',
};
const CA_ZONES = /^America\/(Moncton|Halifax|Glace_Bay|Goose_Bay|St_Johns|Toronto|Montreal|Nipigon|Thunder_Bay|Iqaluit|Winnipeg|Regina|Swift_Current|Edmonton|Calgary|Vancouver|Whitehorse|Dawson|Yellowknife|Inuvik)$/;
/** Pays probable de la personne (fuseau horaire du téléphone, puis langue) */
export function country() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (CA_ZONES.test(tz)) return 'CA';
    const city = tz.split('/').pop();
    if (TZ_COUNTRY[city]) return TZ_COUNTRY[city];
    if (/^America\//.test(tz)) return 'US';
  } catch { /* */ }
  for (const l of navigator.languages || [navigator.language || '']) { const r = (l.split('-')[1] || '').toUpperCase(); if (r && COUNTRY_LANGS[r]) return r; }
  return '';
}
/** Langues à proposer : celles du pays d'abord (disponibles dans l'appli), puis les autres */
export function langChoices() {
  const ofCountry = (COUNTRY_LANGS[country()] || []).filter((l) => LANGS[l]);
  const main = ofCountry.length ? ofCountry : ['en'];
  if (!main.includes(current)) main.push(current);
  return { main, others: Object.keys(LANGS).filter((l) => !main.includes(l)) };
}
export const loc = () => ({ en: 'en-GB', es: 'es-ES' }[current] || 'fr-FR');

export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* */ }
  location.reload();
}

/** Traduit une phrase française (renvoie la phrase d'origine en français ou si inconnue). */
// Mémoire des traductions déjà faites : un même texte n'est cherché qu'une fois (les modèles avec chiffres coûtent cher)
const memo = new Map();
export function t(fr) {
  if (current === 'fr' || !fr) return fr;
  const s = fr.trim();
  if (!s) return fr;
  let out = memo.get(s);
  if (out !== undefined) return out === null ? fr : fr.replace(s, out);
  out = EN[s];
  if (out == null) {
    for (const [re, fn] of PATTERNS) {
      const m = s.match(re);
      if (!m) continue;
      const r = typeof fn === 'function' ? fn(...m.slice(1)) : s.replace(re, fn);
      if (r != null) { out = r; break; }
    }
  }
  if (memo.size > 5000) memo.clear();
  memo.set(s, out == null ? null : out);
  if (out == null) return fr;
  return fr.replace(s, out); // garde les espaces autour
}

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);

function translateTree(root) {
  if (current === 'fr' || !root) return;
  if (root.nodeType === 3) { translateText(root); return; }
  if (root.nodeType !== 1 || root.closest?.('[data-notr]')) return;
  if (SKIP.has(root.nodeName)) {
    if (root.nodeName === 'TEXTAREA') for (const a of ATTRS) { const v = root.getAttribute(a); if (v) { const tv = t(v); if (tv !== v) root.setAttribute(a, tv); } }
    return;
  }
  const els = [root];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => {
      if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
      if (n.hasAttribute('data-notr')) return NodeFilter.FILTER_REJECT;
      if (SKIP.has(n.nodeName)) { if (n.nodeName === 'TEXTAREA') els.push(n); return NodeFilter.FILTER_REJECT; } // texte saisi : jamais traduit, mais l'aide (placeholder) oui
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) translateText(n);
    else els.push(n);
  }
  for (const el of els) {
    for (const a of ATTRS) {
      const v = el.getAttribute?.(a);
      if (v) { const tv = t(v); if (tv !== v) el.setAttribute(a, tv); }
    }
  }
}
function translateText(n) {
  if (n.parentElement?.closest('[data-notr]')) return;
  const v = n.nodeValue;
  if (!v || !/[A-Za-zÀ-ÿ]|\d,\d/.test(v)) return; // lettres, ou nombre à virgule (4,7 → 4.7)
  const tv = t(v);
  if (tv !== v) n.nodeValue = tv;
}

/** À appeler une fois (et attendre) : traduit la page puis tout ce qui s'affiche ensuite. */
export async function startI18n() {
  document.documentElement.lang = current;
  if (current === 'fr') return;
  try {
    ({ EN, PATTERNS } = await (current === 'es' ? import('./i18n-es.js') : import('./i18n-en.js')));
  } catch {
    current = 'fr'; // dictionnaire introuvable (hors ligne sans cache) : on reste en français
    document.documentElement.lang = 'fr';
    return;
  }
  translateTree(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') translateText(m.target);
      else if (m.type === 'attributes') translateTree(m.target);
      else m.addedNodes.forEach(translateTree);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
