// Règles de publication imposées par la plateforme.
// Pur JavaScript, sans DOM : utilisable dans le navigateur, dans les tests et plus tard sur un serveur.

export const UNITS = [
  { id: 'g', label: 'g', name: 'grammes' },
  { id: 'kg', label: 'kg', name: 'kilogrammes' },
  { id: 'ml', label: 'ml', name: 'millilitres' },
  { id: 'cl', label: 'cl', name: 'centilitres' },
  { id: 'l', label: 'l', name: 'litres' },
  { id: 'cas', label: 'c. à soupe', name: 'cuillère(s) à soupe' },
  { id: 'cac', label: 'c. à café', name: 'cuillère(s) à café' },
  { id: 'pincee', label: 'pincée(s)', name: 'pincée(s)' },
  { id: 'piece', label: 'pièce(s)', name: 'pièce(s) entière(s)' },
  { id: 'gousse', label: 'gousse(s)', name: 'gousse(s)' },
  { id: 'tranche', label: 'tranche(s)', name: 'tranche(s)' },
  { id: 'feuille', label: 'feuille(s)', name: 'feuille(s)' },
  { id: 'brin', label: 'brin(s)', name: 'brin(s)' },
  { id: 'sachet', label: 'sachet(s)', name: 'sachet(s)' },
];
export const UNIT_BY_ID = Object.fromEntries(UNITS.map((u) => [u.id, u]));

export const CATEGORIES = ['Entrée', 'Plat', 'Dessert', 'Boisson', 'Petit-déjeuner', 'Apéritif'];
export const DIFFICULTIES = ['Facile', 'Moyen', 'Difficile'];

export const RULES = {
  titleMin: 4,
  descMin: 20,
  ingredientsMin: 2,
  stepsMin: 2,
  stepsMax: 30, // le cuisinier choisit le nombre d'étapes, de 2 à 30
  stepMinMax: 600, // durée d'une étape : 10 h au plus
  stepCharsMin: 60,
  stepWordsMin: 10,
};

// Mots vagues interdits dans les quantités (on veut une mesure précise).
const VAGUE = ['un peu', 'quelques', 'une poignée', 'selon le goût', 'selon goût', 'à volonté', 'un filet', 'un trait', 'qs'];

const words = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;

/**
 * Vérifie une recette avant publication.
 * Renvoie { ok, errors: [{field, msg}], warnings: [{field, msg}] }.
 * field : 'title', 'desc', 'category', 'servings', 'time', 'difficulty', 'photo',
 *         'ingredients', 'ing.N.name' / 'ing.N.qty' / 'ing.N.unit', 'steps', 'step.N.text' / 'step.N.photo'
 */
export function validateRecipe(r) {
  const errors = [];
  const warnings = [];
  const err = (field, msg) => errors.push({ field, msg });
  const warn = (field, msg) => warnings.push({ field, msg });

  if (!r.title || r.title.trim().length < RULES.titleMin) err('title', `Donne un nom au plat (${RULES.titleMin} lettres au moins).`);
  if (!r.desc || r.desc.trim().length < RULES.descMin) err('desc', `Présente le plat en une ou deux phrases (${RULES.descMin} caractères au moins).`);
  if (!CATEGORIES.includes(r.category)) err('category', 'Choisis une catégorie.');
  if (!DIFFICULTIES.includes(r.difficulty)) err('difficulty', 'Choisis une difficulté.');
  if (!(Number(r.servings) >= 1)) err('servings', 'Indique pour combien de personnes.');
  if (r.prep == null && r.cook == null) {
    if (!(Number(r.time) >= 1)) err('time', 'Indique le temps total en minutes.'); // ancienne recette
  } else {
    const p = Number(r.prep), c = Number(r.cook);
    if (r.prep === '' || !(Number.isInteger(p) && p >= 1 && p <= 2000)) err('prep', 'Indique le temps de préparation en minutes (1 au moins).');
    if (r.cook === '' || !(Number.isInteger(c) && c >= 0 && c <= 2000)) err('cook', 'Indique le temps de cuisson en minutes (0 si la recette se fait sans cuisson).');
  }
  if (!r.photo) err('photo', 'Ajoute une photo claire du plat terminé.');

  const ings = r.ingredients || [];
  if (ings.length < RULES.ingredientsMin) err('ingredients', `Ajoute au moins ${RULES.ingredientsMin} ingrédients.`);
  ings.forEach((ing, i) => {
    const n = i + 1;
    const name = (ing.name || '').trim();
    if (!name) err(`ing.${i}.name`, `Ingrédient ${n} : écris son nom.`);
    const q = Number(String(ing.qty ?? '').replace(',', '.'));
    if (ing.qty === '' || ing.qty == null || !(q > 0)) err(`ing.${i}.qty`, `Ingrédient ${n}${name ? ` (${name})` : ''} : indique une quantité précise (un nombre plus grand que 0).`);
    if (!UNIT_BY_ID[ing.unit]) err(`ing.${i}.unit`, `Ingrédient ${n}${name ? ` (${name})` : ''} : choisis une unité de mesure (g, ml, c. à soupe…).`);
    const low = name.toLowerCase();
    const vague = VAGUE.find((v) => low.includes(v));
    if (vague) err(`ing.${i}.name`, `Ingrédient ${n} : « ${vague} » n'est pas une mesure. Mets la quantité exacte dans la case prévue.`);
  });

  const steps = r.steps || [];
  if (steps.length < RULES.stepsMin) err('steps', `Explique la recette en ${RULES.stepsMin} étapes au moins.`);
  if (steps.length > RULES.stepsMax) err('steps', `${RULES.stepsMax} étapes au plus : regroupe les gestes qui vont ensemble.`);
  steps.forEach((s, i) => {
    const n = i + 1;
    const text = (s.text || '').trim();
    if (text.length < RULES.stepCharsMin || words(text) < RULES.stepWordsMin) {
      err(`step.${i}.text`, `Étape ${n} : explication trop courte. Détaille les gestes, la durée, le feu ou la température (${RULES.stepWordsMin} mots et ${RULES.stepCharsMin} caractères au moins).`);
    }
    if (s.min !== '' && s.min != null && !(Number.isInteger(Number(s.min)) && s.min >= 1 && s.min <= RULES.stepMinMax)) {
      err(`step.${i}.min`, `Étape ${n} : la durée est un nombre de minutes entre 1 et ${RULES.stepMinMax} (ou laisse la case vide).`);
    }
    if (s.title && s.title.trim().length > 60) err(`step.${i}.title`, `Étape ${n} : titre trop long (60 caractères au plus).`);
    const low = text.toLowerCase();
    const vague = VAGUE.find((v) => low.includes(v));
    if (vague) warn(`step.${i}.text`, `Étape ${n} : « ${vague} » est vague. Précise si possible (par ex. « 2 c. à soupe »).`);
  });

  // Conseil : chaque ingrédient devrait être cité dans au moins une étape.
  const all = steps.map((s) => (s.text || '').toLowerCase()).join(' ');
  ings.forEach((ing, i) => {
    const key = (ing.name || '').toLowerCase().split(/\s+/).find((w) => w.length > 3);
    if (key && all && !all.includes(key.slice(0, Math.max(4, key.length - 2)))) {
      warn(`ing.${i}.name`, `« ${ing.name} » n'est cité dans aucune étape : dis à quel moment l'utiliser.`);
    }
  });

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Moment de la journée selon l'heure : ce qu'on a envie de manger à ce moment-là.
 * cats = catégories proposées, dans l'ordre de préférence.
 */
export const MEALS = [
  { id: 'breakfast', from: 5, to: 11, label: 'Petit-déjeuner', title: 'Pour ton petit-déjeuner', hello: 'Bonjour ! C’est l’heure du petit-déjeuner', icon: 'sun', cats: ['Petit-déjeuner', 'Boisson'] },
  { id: 'lunch', from: 11, to: 15, label: 'Déjeuner', title: 'Pour le déjeuner', hello: 'Bon appétit ! C’est l’heure du déjeuner', icon: 'plate', cats: ['Plat', 'Entrée'] },
  { id: 'snack', from: 15, to: 18, label: 'Goûter', title: 'Pour le goûter', hello: 'Une petite faim ? C’est l’heure du goûter', icon: 'cup', cats: ['Dessert', 'Boisson', 'Petit-déjeuner'] },
  { id: 'aperitif', from: 18, to: 19.5, label: 'Apéritif', title: 'Pour l’apéritif', hello: 'C’est l’heure de l’apéritif', icon: 'cup', cats: ['Apéritif', 'Boisson', 'Entrée'] },
  { id: 'dinner', from: 19.5, to: 23, label: 'Dîner', title: 'Pour le dîner', hello: 'Bonsoir ! C’est l’heure du dîner', icon: 'plate', cats: ['Plat', 'Entrée', 'Dessert'] },
  { id: 'late', from: 23, to: 29, label: 'Petite faim', title: 'Pour une petite faim', hello: 'Encore debout ? Une petite faim de nuit', icon: 'moon', cats: ['Dessert', 'Apéritif', 'Boisson'] },
];
/** Moment correspondant à une heure (0–24, décimales acceptées : 19.5 = 19 h 30). */
export function mealOfHour(h) {
  const x = h < 5 ? h + 24 : h; // la nuit (0 h–5 h) prolonge la soirée
  return MEALS.find((m) => x >= m.from && x < m.to) || MEALS[0];
}

/** Un plat de restaurant publié sans recette ? (sinon : recette complète) */
export const isDish = (r) => r?.kind === 'dish';

/**
 * Vérifie un plat de restaurant publié SANS recette (vitrine du restaurant).
 * Obligatoire : nom, présentation, catégorie, photo, allergènes vérifiés. Facultatif : prix, vidéo, régimes.
 */
export function validateDish(r) {
  const errors = [];
  const err = (field, msg) => errors.push({ field, msg });
  if (!r.title || r.title.trim().length < RULES.titleMin) err('title', `Donne un nom au plat (${RULES.titleMin} lettres au moins).`);
  if (!CATEGORIES.includes(r.category)) err('category', 'Choisis une catégorie.');
  if (!r.photo) err('photo', 'Ajoute une photo claire du plat.');
  if (r.price !== '' && r.price != null && !(Number(r.price) >= 0 && Number(r.price) <= 10000000)) err('price', 'Le prix est un nombre (ou laisse la case vide).');
  if (!r.allergensChecked) err('allergens', 'Indique les allergènes du plat (ou confirme qu’il n’en contient aucun).');
  return { ok: errors.length === 0, errors, warnings: [] };
}
/** Vérifie une publication, recette complète ou plat sans recette. */
export const validatePost = (r) => (isDish(r) ? validateDish(r) : validateRecipe(r));

/** Temps d'une recette : { prep, cook, total } (une ancienne recette n'a que le total). */
export function timesOf(r) {
  if (r.prep == null && r.cook == null) return { prep: null, cook: null, total: Number(r.time) || 0 };
  const prep = Number(r.prep) || 0, cook = Number(r.cook) || 0;
  return { prep, cook, total: prep + cook };
}

/** Durée d'une étape en minutes : celle choisie par le cuisinier, sinon celle écrite dans le texte (« 8 minutes »). */
export function stepMinutes(s) {
  if (Number(s?.min) > 0) return Number(s.min);
  const m = (s?.text || '').match(/(\d+)(?:\s*(?:à|-)\s*(\d+))?\s*min/);
  return m ? Number(m[2] || m[1]) : 0;
}

/** Quantité affichée, ajustée au nombre de personnes. */
export function formatQty(qty, unitId, factor = 1) {
  const q = Number(qty) * factor;
  const u = UNIT_BY_ID[unitId];
  let txt;
  // Ce qui se compte (œufs, gousses, tranches, pincées…) : nombre entier, au moins 1.
  const countable = ['piece', 'gousse', 'tranche', 'feuille', 'brin', 'sachet', 'pincee'].includes(unitId);
  if (countable && factor !== 1 && !Number.isInteger(q)) txt = String(Math.max(1, Math.round(q)));
  else if (['g', 'ml'].includes(unitId) && q >= 10) txt = String(Math.round(q));
  else if (Number.isInteger(q)) txt = String(q);
  else {
    const r = Math.round(q * 4) / 4; // au quart près pour les cuillères, pièces…
    const whole = Math.floor(r);
    const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[+(r - whole).toFixed(2)];
    txt = frac ? (whole ? `${whole}${frac}` : frac) : String(Math.round(q * 10) / 10).replace('.', ',');
  }
  return `${txt} ${u ? u.label : ''}`.trim();
}

// ---- Horaires des restos : « Ouvert maintenant » --------------------------------
// Texte libre du restaurant, ex. « mar–sam · 12h–14h30 et 19h–22h30 », « tous les jours · 11h–23h ».
const DAYS = { dim: 0, lun: 1, mar: 2, mer: 3, jeu: 4, ven: 5, sam: 6 };
/** { days: Set(0–6), ranges: [[début, fin] en minutes] } ou null si on ne comprend pas les horaires. */
export function parseHours(text) {
  const s = (text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‑–—]/g, '-');
  const ranges = [];
  for (const m of s.matchAll(/(\d{1,2})\s*h\s*(\d{2})?\s*(?:-|a)\s*(\d{1,2})\s*h\s*(\d{2})?/g)) {
    const a = +m[1] * 60 + (+m[2] || 0);
    let b = +m[3] * 60 + (+m[4] || 0);
    if (b <= a) b += 24 * 60; // ouvert après minuit
    ranges.push([a, b]);
  }
  if (!ranges.length) return null;
  const days = new Set();
  const head = s.split(/\d/)[0]; // la partie « jours » est avant les heures
  if (/tous les jours|7j\/7|7 j\/7/.test(s) || !/(lun|mar|mer|jeu|ven|sam|dim)/.test(head)) [0, 1, 2, 3, 4, 5, 6].forEach((d) => days.add(d));
  else {
    for (const m of head.matchAll(/(lun|mar|mer|jeu|ven|sam|dim)\w*\.?\s*(?:-|au|a)\s*(lun|mar|mer|jeu|ven|sam|dim)/g)) {
      for (let d = DAYS[m[1]], n = 0; n < 7; d = (d + 1) % 7, n++) { days.add(d); if (d === DAYS[m[2]]) break; }
    }
    for (const m of head.matchAll(/\b(lun|mar|mer|jeu|ven|sam|dim)/g)) days.add(DAYS[m[1]]);
  }
  return { days, ranges };
}
/** true / false selon l'heure, ou null si les horaires ne sont pas compréhensibles. */
export function isOpenNow(text, date = new Date()) {
  const h = parseHours(text);
  if (!h) return null;
  const min = date.getHours() * 60 + date.getMinutes();
  const today = date.getDay(), yesterday = (today + 6) % 7;
  return h.ranges.some(([a, b]) => (h.days.has(today) && min >= a && min < b) || (h.days.has(yesterday) && b > 1440 && min < b - 1440));
}

/** Distance à vol d'oiseau en km entre deux points { lat, lng }. */
export function distanceKm(a, b) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---- Défi de la semaine -----------------------------------------------------------
import { dietsOf as _diets } from './diet.js';
export const CHALLENGES = [
  { id: 'tarte', title: 'Ta plus belle tarte', desc: 'Sucrée ou salée, montre-nous ta plus belle tarte.', match: (r) => /tarte/i.test(r.title) },
  { id: 'rapide', title: 'Un plat en 20 minutes', desc: 'Une recette complète, prête en 20 minutes ou moins.', match: (r) => r.kind !== 'dish' && r.time <= 20 },
  { id: 'dessert', title: 'Le dessert qui fait craquer', desc: 'Ton dessert le plus gourmand.', match: (r) => r.category === 'Dessert' },
  { id: 'vege', title: '100 % végétarien', desc: 'Un plat sans viande ni poisson, plein de saveurs.', match: (r) => _diets(r).includes('vege') && r.category === 'Plat' },
  { id: 'brunch', title: 'Le brunch du dimanche', desc: 'Crêpes, œufs, boissons : ton meilleur brunch.', match: (r) => r.category === 'Petit-déjeuner' || r.category === 'Boisson' },
  { id: 'apero', title: 'L’apéro entre amis', desc: 'De quoi grignoter et trinquer.', match: (r) => r.category === 'Apéritif' || r.category === 'Entrée' },
];
/** Semaine ISO « 2026-W49 » d'une date. */
export function weekId(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = d.getUTCFullYear();
  const w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}
/** Défi de la semaine (change chaque lundi). */
export function challengeOf(date = new Date()) {
  const id = weekId(date);
  const n = +id.slice(-2) + +id.slice(0, 4);
  return { ...CHALLENGES[n % CHALLENGES.length], week: id };
}

// ---- Horaire semaine par jour : { 0: [['11:30','14:30'], ['18:00','22:00']], 1: [...], … } (0 = dimanche) ----
export const WEEK = [1, 2, 3, 4, 5, 6, 0];
export const DAY_SHORT = { 0: 'Dim', 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Jeu', 5: 'Ven', 6: 'Sam' };
const toMin = (hm) => { const [h, m] = String(hm || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
/** Ouvert maintenant ? (horaire par jour si présent, sinon l'ancien texte) — null si inconnu */
export function openNow(c, date = new Date()) {
  const s = c?.schedule;
  if (!s || !Object.keys(s).length) return c?.hours ? isOpenNow(c.hours, date) : null;
  const min = date.getHours() * 60 + date.getMinutes();
  const today = date.getDay(), yday = (today + 6) % 7;
  const inSlot = ([a, b], shift = 0) => { const x = toMin(a), y0 = toMin(b); if (x == null || y0 == null) return false; const y = y0 <= x ? y0 + 1440 : y0; return min + shift >= x && min + shift < y; };
  return (s[today] || []).some((sl) => inSlot(sl)) || (s[yday] || []).some((sl) => inSlot(sl, 1440));
}
/** Prochaine ouverture aujourd'hui (« 18:00 ») ou '' */
export function opensAt(c, date = new Date()) {
  const s = c?.schedule?.[date.getDay()] || [];
  const min = date.getHours() * 60 + date.getMinutes();
  const next = s.map(([a]) => a).filter((a) => toMin(a) > min).sort()[0];
  return next || '';
}
