// Régimes alimentaires et « Avec mes ingrédients ».
// Pur JavaScript, sans DOM : utilisable dans le navigateur, dans les tests et plus tard sur un serveur.
// Les régimes sont DÉDUITS des noms d'ingrédients (mots-clés) : c'est une aide, pas une garantie
// (l'interface rappelle de vérifier l'étiquette des produits).

export const DIETS = [
  { id: 'vege', label: 'Végétarien', icon: '🥕' },
  { id: 'vegan', label: 'Végan', icon: '🌱' },
  { id: 'gluten', label: 'Sans gluten', icon: '🌾' },
  { id: 'lactose', label: 'Sans lactose', icon: '🥛' },
];
export const DIET_BY_ID = Object.fromEntries(DIETS.map((d) => [d.id, d]));

/** Minuscules, sans accents, « œ » → « oe », ponctuation → espaces. */
export const normName = (s) => ` ${(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()} `;

// Mots-clés cherchés comme mots entiers (pluriels en s/x acceptés).
const MEAT = ['poulet', 'volaille', 'boeuf', 'veau', 'porc', 'agneau', 'mouton', 'dinde', 'canard', 'lapin', 'jambon', 'lardon', 'bacon', 'saucisse', 'saucisson', 'chorizo', 'merguez', 'viande', 'steak', 'hache', 'foie', 'gelatine',
  'poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'sardine', 'maquereau', 'truite', 'crevette', 'moule', 'calamar', 'seiche', 'anchois', 'crabe', 'homard', 'surimi', 'fumet', 'nuoc mam', 'sauce poisson'];
const ANIMAL = ['oeuf', 'jaune d oeuf', 'blanc d oeuf', 'miel', 'lait', 'beurre', 'creme', 'fromage', 'yaourt', 'yogourt', 'mozzarella', 'parmesan', 'feta', 'chevre', 'ricotta', 'mascarpone', 'emmental', 'comte', 'gruyere', 'cheddar', 'ghee', 'pate feuilletee', 'pate brisee', 'pate sablee', 'brioche'];
const DAIRY = ['lait', 'beurre', 'creme', 'fromage', 'yaourt', 'yogourt', 'mozzarella', 'parmesan', 'feta', 'chevre', 'ricotta', 'mascarpone', 'emmental', 'comte', 'gruyere', 'cheddar', 'ghee', 'chocolat au lait', 'pate feuilletee', 'pate brisee', 'pate sablee', 'brioche'];
const GLUTEN = ['farine', 'ble', 'pate', 'pates', 'nouille', 'pain', 'semoule', 'couscous', 'boulgour', 'orge', 'seigle', 'epeautre', 'chapelure', 'biscuit', 'sauce soja', 'biere', 'tortilla', 'brioche', 'gnocchi', 'spaghetti', 'tagliatelle', 'lasagne', 'macaroni', 'raviolis'];
// Exceptions : ces ingrédients contiennent un mot-clé mais n'ont pas l'élément en question.
const NOT_ANIMAL = ['lait de coco', 'lait d amande', 'lait d avoine', 'lait de soja', 'lait de riz', 'creme de coco', 'creme de sesame', 'creme de soja', 'beurre de cacahuete', 'beurre vegetal', 'beurre de karite', 'fromage vegetal'];
const NOT_GLUTEN = ['farine de riz', 'farine de mais', 'farine de pois chiche', 'farine de sarrasin', 'farine de coco', 'farine d amande', 'ble noir', 'nouilles de riz', 'nouille de riz', 'pate de miso', 'pate d amande', 'pate de curry', 'pate de piment', 'pate d arachide', 'pain de sucre', 'sauce soja sans gluten', 'tamari', 'pates sans gluten', 'pain sans gluten'];

const words = (list) => new RegExp(`\\s(?:${list.map((w) => w.replace(/ /g, '\\s')).join('|')})(?:s|x)?(?=\\s)`);
const RE = { meat: words(MEAT), animal: words(ANIMAL), dairy: words(DAIRY), gluten: words(GLUTEN) };

function has(name, re, except) {
  let n = normName(name);
  for (const x of except) n = n.split(` ${x} `).join(' ').split(` ${x}s `).join(' ');
  return re.test(n);
}

/** Régimes compatibles avec une recette (liste d'ids), d'après ses ingrédients. */
const dietMemo = new WeakMap(); // calcul fait une fois par recette (le fil et la recherche le demandent souvent)
export function dietsOf(r) {
  if (r.kind === 'dish') return r.diets || []; // plat de restaurant : déclarés par le restaurant
  const hit = dietMemo.get(r);
  if (hit && hit.ings === r.ingredients) return hit.out;
  const out = computeDiets(r);
  dietMemo.set(r, { ings: r.ingredients, out });
  return out;
}
function computeDiets(r) {
  const names = (r.ingredients || []).map((i) => i.name);
  const meat = names.some((n) => has(n, RE.meat, []));
  const animal = meat || names.some((n) => has(n, RE.animal, NOT_ANIMAL));
  const dairy = names.some((n) => has(n, RE.dairy, NOT_ANIMAL));
  const gluten = names.some((n) => has(n, RE.gluten, NOT_GLUTEN));
  const out = [];
  if (!meat) out.push('vege');
  if (!animal) out.push('vegan');
  if (!gluten) out.push('gluten');
  if (!dairy) out.push('lactose');
  return out;
}
export const fitsDiets = (r, wanted = []) => { const ok = dietsOf(r); return wanted.every((d) => ok.includes(d)); };

// ---- Avec mes ingrédients --------------------------------------------------
// Ce que presque tout le monde a déjà : compté comme présent si l'option « basiques » est cochée.
export const BASICS = ['sel', 'poivre', 'eau', 'huile', 'glacon'];
const FILLER = new Set(['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'en', 'au', 'aux', 'a', 'et', 'un', 'une']);

const sing = (w) => (w.length > 3 ? w.replace(/(?:s|x)$/, '') : w);
const tokens = (s) => normName(s).trim().split(' ').filter((w) => w && !FILLER.has(w)).map(sing);

/** L'ingrédient de la recette correspond-il à ce que la personne a ? (« oeuf » ↔ « Œufs », « tomate » ↔ « Tomates concassées ») */
export function sameIngredient(recipeName, mine) {
  const a = tokens(recipeName);
  const b = tokens(mine);
  return b.length > 0 && b.every((w) => a.includes(w));
}

/**
 * Classe les recettes selon ce que la personne a dans sa cuisine.
 * Ne propose QUE des recettes existantes et proches : il manque au plus `maxMissing` ingrédients
 * et la personne en a au moins un (hors basiques). Renvoie [{ r, have: [i], missing: [i] }].
 */
export function matchRecipes(recipes, mine, { basics = true, maxMissing = 3 } = {}) {
  const pool = [...mine, ...(basics ? BASICS : [])];
  const out = [];
  for (const r of recipes) {
    const have = [];
    const missing = [];
    let real = 0; // ingrédients trouvés parmi ceux que la personne a tapés (pas les basiques)
    r.ingredients.forEach((ing, i) => {
      if (pool.some((m) => sameIngredient(ing.name, m))) {
        have.push(i);
        if (mine.some((m) => sameIngredient(ing.name, m))) real++;
      } else missing.push(i);
    });
    if (!real || missing.length > maxMissing) continue;
    out.push({ r, have, missing });
  }
  return out.sort((x, y) => x.missing.length - y.missing.length || y.have.length / y.r.ingredients.length - x.have.length / x.r.ingredients.length);
}

// ---- Allergies (14 grands allergènes, les plus courants) ----------------------
export const ALLERGENS = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'lait', label: 'Lait' },
  { id: 'oeuf', label: 'Œufs' },
  { id: 'arachide', label: 'Arachides' },
  { id: 'coque', label: 'Fruits à coque' },
  { id: 'poisson', label: 'Poisson' },
  { id: 'crustace', label: 'Crustacés' },
  { id: 'soja', label: 'Soja' },
  { id: 'sesame', label: 'Sésame' },
  { id: 'moutarde', label: 'Moutarde' },
];
const ALLERGEN_WORDS = {
  oeuf: [['oeuf', 'jaune d oeuf', 'blanc d oeuf', 'mayonnaise', 'brioche'], []],
  arachide: [['arachide', 'cacahuete'], []],
  coque: [['amande', 'noisette', 'noix', 'pistache', 'cajou', 'pecan', 'macadamia', 'praline', 'nougat'], ['noix de coco', 'noix de muscade', 'beurre de karite']],
  poisson: [['poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'sardine', 'maquereau', 'truite', 'anchois', 'surimi', 'fumet', 'nuoc mam', 'sauce poisson'], []],
  crustace: [['crevette', 'crabe', 'homard', 'langoustine', 'ecrevisse', 'surimi'], []],
  soja: [['soja', 'tofu', 'miso', 'edamame', 'tamari', 'tempeh'], []],
  sesame: [['sesame', 'tahini', 'tahin'], []],
  moutarde: [['moutarde'], []],
};
const ALLERGEN_RE = Object.fromEntries(Object.entries(ALLERGEN_WORDS).map(([k, [w, ex]]) => [k, [words(w), ex]]));

/** Allergènes présents dans une recette (ids), d'après ses ingrédients. */
const allergenMemo = new WeakMap();
export function allergensOf(r) {
  if (r.kind === 'dish') return r.allergens || [];
  const hit = allergenMemo.get(r);
  if (hit && hit.ings === r.ingredients) return hit.out;
  const out = computeAllergens(r);
  allergenMemo.set(r, { ings: r.ingredients, out });
  return out;
}
function computeAllergens(r) {
  const names = (r.ingredients || []).map((i) => i.name);
  const ok = dietsOf(r);
  const out = [];
  if (!ok.includes('gluten')) out.push('gluten');
  if (!ok.includes('lactose')) out.push('lait');
  for (const [id, [re, ex]] of Object.entries(ALLERGEN_RE)) if (names.some((n) => has(n, re, ex))) out.push(id);
  return out;
}
/** La recette convient-elle à mes goûts (régimes voulus, allergies à éviter) ? */
export const fitsTaste = (r, diets = [], allergies = []) => fitsDiets(r, diets) && !allergensOf(r).some((a) => allergies.includes(a));
