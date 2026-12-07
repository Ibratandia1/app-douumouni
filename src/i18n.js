// Langues : français (par défaut), anglais et espagnol.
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
