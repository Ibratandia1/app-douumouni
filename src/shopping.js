// Liste de courses (onglet Moi → Courses, et #/courses) : marche sans compte.
// Ajout rapide qui comprend « 2 kg tomates » ou « 6 œufs », rangement par rayon ou par recette,
// quantités − / +, panier (articles cochés), articles récents, bloc-notes.
import * as S from './store.js';
import { t, loc } from './i18n.js';
import { formatQty, UNIT_BY_ID } from './rules.js';
import { esc, $, toast, modal, closeModal } from './ui.js';
import { icon } from './icons.js';

// ---- Rayons : devinés d'après le premier mot reconnu du nom -------------------
const AISLES = [
  { id: 'fresh', label: 'Fruits et légumes', ic: 'leaf', words: 'tomate oignon ail carotte pomme banane citron salade laitue poivron courgette aubergine patate echalote persil coriandre basilic menthe gingembre piment avocat mangue orange fraise framboise epinard chou champignon concombre haricot poireau fruit legume herbe thym ciboulette gombo manioc igname plantain ananas raisin poire peche abricot kiwi melon pasteque celeri radis navet betterave tomato onion garlic carrot apple banana lemon lettuce potato mushroom spinach cabbage cucumber herb mint basil parsley avocado' },
  { id: 'dairy', label: 'Crèmerie et œufs', ic: 'cup', words: 'lait beurre creme fromage yaourt yogourt oeuf mozzarella parmesan feta ricotta mascarpone emmental gruyere comte chevre egg milk butter cheese cream yogurt' },
  { id: 'bakery', label: 'Boulangerie', ic: 'basket', words: 'pain baguette brioche croissant tortilla wrap pita bread bun' },
  { id: 'meat', label: 'Viandes et poissons', ic: 'plate', words: 'poulet boeuf viande porc agneau mouton jambon lardon saucisse merguez poisson saumon thon crevette dinde canard steak cabillaud sardine maquereau chicken beef meat pork lamb ham bacon sausage fish salmon tuna shrimp turkey' },
  { id: 'pantry', label: 'Épicerie', ic: 'basket', words: 'farine sucre sel poivre huile riz pates spaghetti semoule vinaigre epice cumin paprika curry levure chocolat cafe the miel confiture sauce moutarde ketchup mayonnaise conserve lentille pois mais couscous bouillon vanille cannelle muscade hanout harissa zaatar sumac curcuma safran laurier origan clou girofle fecule maizena cacao biscuit cereale flocon avoine noix amande arachide cacahuete olive concentre flour sugar salt pepper oil rice pasta vinegar spice yeast honey jam mustard beans stock cinnamon oats nuts' },
  { id: 'drinks', label: 'Boissons', ic: 'cup', words: 'eau jus soda vin biere bissap sirop limonade water juice wine beer' },
  { id: 'home', label: 'Maison et hygiène', ic: 'check', words: 'savon papier lessive eponge dentifrice shampoing gel sac essuie liquide soap paper detergent sponge toothpaste shampoo bag' },
];
const OTHER = { id: 'other', label: 'Autres', ic: 'cart' };
const WORDS = new Map();
for (const a of AISLES) for (const w of a.words.split(' ')) WORDS.set(w, a);
const aisleCache = new Map();
export function aisleOf(name) {
  const key = S.norm(name);
  let a = aisleCache.get(key);
  if (a) return a;
  a = OTHER;
  const toks = key.split(/[^a-z]+/).filter((x) => x.length > 1);
  // Certains mots décident du rayon où qu'ils soient : « tomates en conserve », « huile d'olive »…
  const prio = toks.find((x) => PRIO[x] || PRIO[x.replace(/s$/, '')]);
  if (prio) a = AISLES.find((x) => x.id === (PRIO[prio] || PRIO[prio.replace(/s$/, '')]));
  else for (const tok of toks) {
    const hit = WORDS.get(tok) || WORDS.get(tok.replace(/(es|s|x)$/, '')) || WORDS.get(tok.replace(/s$/, ''));
    if (hit) { a = hit; break; }
  }
  aisleCache.set(key, a);
  return a;
}
const PRIO = { conserve: 'pantry', concentre: 'pantry', sauce: 'pantry', poudre: 'pantry', bouillon: 'pantry', huile: 'pantry', vinaigre: 'pantry', seche: 'pantry', jus: 'drinks', sirop: 'drinks' };

// ---- Catalogue : produits courants (avec leur unité habituelle), ingrédients des recettes, mes produits ----
const PRODUCTS = {
  fresh: 'Tomates:kg Oignons:kg Ail:piece Pommes de terre:kg Carottes:kg Courgettes:piece Aubergines:piece Poivrons:piece Concombre:piece Salade:piece Épinards:g Chou:piece Champignons:g Haricots verts:g Poireaux:piece Céleri:piece Gingembre:g Piments:piece Citrons:piece Oranges:kg Bananes:kg Pommes:kg Poires:kg Mangues:piece Ananas:piece Avocats:piece Fraises:g Raisin:kg Persil:piece Coriandre:piece Menthe:piece Basilic:piece Thym:piece Gombo:g Manioc:kg Igname:kg Plantain:piece Patates douces:kg Échalotes:kg Ciboulette:piece Aneth:piece Brocoli:piece Chou-fleur:piece Navets:kg Betteraves:kg Radis:piece Citrons verts:piece Pastèque:piece Melon:piece Kiwis:piece Pêches:kg Abricots:kg Cerises:g Myrtilles:g Framboises:g Noix de coco:piece Feuilles de manioc:g Oseille:g',
  dairy: 'Lait:l Beurre:g Œufs:piece Crème fraîche:cl Yaourts:piece Fromage râpé:g Mozzarella:g Parmesan:g Feta:g Fromage de chèvre:g Lait de coco:ml Lait concentré:piece Lait en poudre:g Crème liquide:ml Fromage frais:g Emmental:g Cheddar:g Lait d’amande:l',
  bakery: 'Pain:piece Baguette:piece Pain de mie:piece Brioche:piece Croissants:piece Tortillas:piece Pâte feuilletée:piece Pâte brisée:piece',
  meat: 'Poulet:kg Blancs de poulet:g Bœuf haché:g Steak:piece Agneau:kg Jambon:tranche Lardons:g Saucisses:piece Merguez:piece Saumon:g Thon en boîte:piece Crevettes:g Poisson blanc:g Sardines:piece Cuisses de poulet:kg Ailes de poulet:kg Côtelettes d’agneau:piece Poisson fumé:g Tilapia:piece Maquereau:piece Capitaine:piece Morue salée:g Bacon:tranche Dinde:kg',
  pantry: 'Riz:kg Pâtes:g Semoule:kg Couscous:kg Farine:kg Sucre:kg Sel: Poivre: Huile:l Huile d’olive:l Vinaigre:l Lentilles:g Pois chiches en conserve:piece Haricots rouges:g Tomates en conserve:piece Concentré de tomate:g Bouillon cube:piece Cumin: Paprika: Curry: Cannelle: Levure:sachet Chocolat:g Cacao:g Café:g Thé: Miel: Confiture: Moutarde: Ketchup: Mayonnaise: Arachides:g Pâte d’arachide:g Flocons d’avoine:g Biscuits: Céréales: Huile de tournesol:l Huile d’arachide:l Huile de palme:l Sauce soja:l Sauce tomate:piece Purée de tomates:piece Maïs en conserve:piece Petits pois en conserve:piece Haricots blancs:g Pois cassés:g Quinoa:g Boulgour:g Fonio:kg Mil:kg Attiéké:g Gari:kg Farine de maïs:kg Maïzena:g Sucre glace:g Sucre vanillé:sachet Levure chimique:sachet Bicarbonate:sachet Gélatine:sachet Piment en poudre: Gingembre en poudre: Noix de muscade: Clou de girofle: Laurier: Origan: Herbes de Provence: Curcuma: Soumbala:g Chapelure:g Raisins secs:g Dattes:g Noix de coco râpée:g Pâte de piment: Vinaigre balsamique:l Sirop d’érable:l Pâte à tartiner: Amandes:g Noix de cajou:g',
  drinks: 'Eau:l Jus d’orange:l Jus de fruits:l Soda:l Bissap:g Sirop: Eau gazeuse:l Jus de pomme:l Thé glacé:l Café moulu:g Lait de soja:l',
  home: 'Papier toilette: Essuie-tout: Liquide vaisselle: Lessive: Savon: Dentifrice: Shampoing: Éponges: Sacs poubelle: Papier aluminium: Film alimentaire: Papier cuisson: Gel douche: Eau de Javel: Déodorant: Gants de cuisine:',
};
let catalogCache = null;
/** Tous les produits qu'on peut ajouter : [{ name, unit, aisle, mine }] (sans doublons). */
function catalog() {
  if (catalogCache) return catalogCache;
  const seen = new Map();
  const add = (name, unit, mine = false, aisleId = '') => {
    const k = S.norm(name);
    if (!k || seen.has(k)) return;
    const known = aisleId && AISLES.find((x) => x.id === aisleId);
    if (known) aisleCache.set(k, known); // le catalogue sait dans quel rayon est le produit
    seen.set(k, { name, unit: unit || '', mine, aisle: known || aisleOf(name), k });
  };
  for (const p of S.shopProducts()) add(p.name, p.unit, true);
  for (const [aid, list] of Object.entries(PRODUCTS)) for (const [, n, u] of list.matchAll(/([^:]+):([a-z]*)(?:\s|$)/g)) add(t(n.trim()), u, false, aid);
  catalogCache = [...seen.values()];
  return catalogCache;
}
const forgetCatalog = () => { catalogCache = null; };
/** Produits qui correspondent à ce qu'on tape (début de mot d'abord). */
function searchProducts(q) {
  const k = S.norm(q).trim();
  if (!k) return [];
  const words = k.split(/\s+/);
  return catalog()
    .map((p) => ({ p, score: p.k.startsWith(k) ? 0 : p.k.split(/[^a-z]+/).some((w) => w.startsWith(words[0])) ? 1 : p.k.includes(k) ? 2 : 9 }))
    .filter((x) => x.score < 9 && words.every((w) => x.p.k.includes(w)))
    .sort((a, b) => a.score - b.score || (b.p.mine - a.p.mine) || a.p.name.length - b.p.name.length)
    .slice(0, 8)
    .map((x) => x.p);
}

// ---- Ajout rapide : « 2 kg tomates », « tomates 2kg », « 6 œufs », « lait » ----------
const UNIT_WORDS = { kg: 'kg', g: 'g', gr: 'g', l: 'l', cl: 'cl', ml: 'ml', sachet: 'sachet', sachets: 'sachet', tranche: 'tranche', tranches: 'tranche', gousse: 'gousse', gousses: 'gousse', brin: 'brin', brins: 'brin', pc: 'piece', pcs: 'piece', piece: 'piece', pieces: 'piece', 'pièce': 'piece', 'pièces': 'piece', x: '', boite: 'boite', boites: 'boite', 'boîte': 'boite', 'boîtes': 'boite', pot: 'pot', pots: 'pot', bouteille: 'bouteille', bouteilles: 'bouteille', paquet: 'paquet', paquets: 'paquet', botte: 'botte', bottes: 'botte', filet: 'filet', filets: 'filet', barquette: 'barquette', barquettes: 'barquette', plaquette: 'plaquette', plaquettes: 'plaquette', tablette: 'tablette', tablettes: 'tablette', pack: 'pack', packs: 'pack', rouleau: 'rouleau', rouleaux: 'rouleau', tube: 'tube', tubes: 'tube', flacon: 'flacon', flacons: 'flacon' };
const NUM = '(\\d+(?:[.,]\\d+)?)';
const UNIT_RE = '(kg|gr|g|cl|ml|l|sachets?|tranches?|gousses?|brins?|pcs?|pi[eè]ces?|bo[iî]tes?|pots?|bouteilles?|paquets?|bottes?|filets?|barquettes?|plaquettes?|tablettes?|packs?|rouleaux?|rouleau|tubes?|flacons?|x)';
export function parseItem(text) {
  const s = (text || '').trim().replace(/\s+/g, ' ');
  let m = s.match(new RegExp(`^${NUM}\\s*${UNIT_RE}?\\.?\\s+(?:d['’]|de |des )?(.+)$`, 'i'));
  if (m) return { qty: m[1], unit: UNIT_WORDS[(m[2] || '').toLowerCase()] ?? '', name: m[3] };
  m = s.match(new RegExp(`^(.+?)\\s+(?:x\\s*)?${NUM}\\s*${UNIT_RE}?$`, 'i'));
  if (m) return { qty: m[2], unit: UNIT_WORDS[(m[3] || '').toLowerCase()] ?? '', name: m[1] };
  return { qty: '', unit: '', name: s };
}

// ---- Panneau ----------------------------------------------------------------------
let view = 'list'; // 'list' (liste de courses) | 'recipe' (par recette) — gardé pendant la visite
// Unités qui ont un sens quand on achète (pas de cuillères ni de pincées en magasin)
const BUY_UNITS = ['', 'g', 'kg', 'ml', 'l', 'sachet', 'tranche'];
const NO_BUY = new Set(['cas', 'cac', 'pincee', 'feuille', 'brin', 'gousse']); // mesures de recette : on achète le produit, sans quantité
// Emballages : comment on achète vraiment en magasin (boîte, pot, bouteille…) — seulement pour les courses
const PACK = {
  boite: ['boîte', 'boîtes'], pot: ['pot', 'pots'], bouteille: ['bouteille', 'bouteilles'], paquet: ['paquet', 'paquets'],
  botte: ['botte', 'bottes'], filet: ['filet', 'filets'], barquette: ['barquette', 'barquettes'], plaquette: ['plaquette', 'plaquettes'],
  tablette: ['tablette', 'tablettes'], pack: ['pack', 'packs'], rouleau: ['rouleau', 'rouleaux'], tube: ['tube', 'tubes'],
  flacon: ['flacon', 'flacons'], tete: ['tête', 'têtes'], sachet: ['sachet', 'sachets'], tranche: ['tranche', 'tranches'],
};
const packTxt = (n, u) => `${String(n).replace('.', ',')} ${t(PACK[u][Number(n) > 1 ? 1 : 0])}`;
const qtyTxt = (x) => (!x.qty || NO_BUY.has(x.unit) ? '' : PACK[x.unit] ? packTxt(x.qty, x.unit) : formatQty(x.qty, x.unit === 'piece' ? '' : x.unit));
// Suggestions quand on n'a encore rien tapé : articles récents, puis les classiques
const STAPLES = ['Pain', 'Lait', 'Œufs', 'Beurre', 'Tomates', 'Oignons', 'Riz', 'Huile', 'Pâtes', 'Bananes', 'Eau', 'Sucre'];
const STEP = { g: 50, kg: 0.5, ml: 50, cl: 5, l: 0.5 };

// Quelle façon d'acheter pour ce produit ? Le poivre en boîte, l'huile en bouteille, le persil en botte, les œufs à la pièce…
// units : choix proposés (le premier est choisi d'office) ; presets : boutons rapides [quantité, unité]
const KINDS = {
  eggs: { units: [''], presets: [[6, ''], [12, ''], [24, ''], [30, '']] },
  count: { units: [''], presets: [[1, ''], [2, ''], [4, ''], [6, '']] },
  produce: { units: ['kg', 'g', ''], presets: [[500, 'g'], [1, 'kg'], [2, 'kg'], [3, '']] }, // au poids ou à la pièce
  bulb: { units: ['tete', 'filet', ''], presets: [[1, 'tete'], [2, 'tete'], [3, 'tete'], [1, 'filet']] }, // ail
  onion: { units: ['kg', 'filet', ''], presets: [[1, 'kg'], [2, 'kg'], [1, 'filet'], [3, '']] },
  herbs: { units: ['botte', 'sachet'], presets: [[1, 'botte'], [2, 'botte'], [1, 'sachet']] },
  weight: { units: ['g', 'kg', 'barquette'], presets: [[250, 'g'], [500, 'g'], [1, 'kg'], [1, 'barquette']] },
  meatpc: { units: ['', 'barquette', 'kg'], presets: [[2, ''], [4, ''], [6, ''], [1, 'barquette']] }, // saucisses, steaks
  sliced: { units: ['tranche', 'paquet'], presets: [[4, 'tranche'], [6, 'tranche'], [8, 'tranche'], [1, 'paquet']] },
  spice: { units: ['boite', 'pot', 'sachet'], presets: [[1, 'boite'], [2, 'boite'], [1, 'pot'], [1, 'sachet']] },
  salt: { units: ['paquet', 'boite', 'kg'], presets: [[1, 'paquet'], [1, 'boite'], [1, 'kg']] },
  bottle: { units: ['bouteille', 'l'], presets: [[1, 'bouteille'], [2, 'bouteille'], [1, 'l'], [5, 'l']] }, // huile, vinaigre, sirop
  drink: { units: ['l', 'bouteille', 'pack'], presets: [[1, 'l'], [2, 'l'], [1, 'bouteille'], [1, 'pack']] },
  milk: { units: ['l', 'bouteille', 'pack'], presets: [[1, 'l'], [2, 'l'], [1, 'pack']] },
  jar: { units: ['pot'], presets: [[1, 'pot'], [2, 'pot'], [3, 'pot']] }, // miel, confiture, moutarde
  sauce: { units: ['bouteille', 'pot'], presets: [[1, 'bouteille'], [2, 'bouteille'], [1, 'pot']] }, // ketchup, mayonnaise
  can: { units: ['boite'], presets: [[1, 'boite'], [2, 'boite'], [3, 'boite'], [4, 'boite']] }, // conserves
  dry: { units: ['kg', 'paquet', 'g'], presets: [[1, 'kg'], [2, 'kg'], [5, 'kg'], [1, 'paquet']] }, // riz, farine, sucre, semoule
  packet: { units: ['paquet', 'g', 'kg'], presets: [[1, 'paquet'], [2, 'paquet'], [500, 'g'], [1, 'kg']] }, // pâtes, lentilles, biscuits
  boxed: { units: ['boite', 'paquet'], presets: [[1, 'boite'], [2, 'boite'], [1, 'paquet']] }, // thé, bouillon cube, céréales
  sachet: { units: ['sachet', 'boite'], presets: [[1, 'sachet'], [2, 'sachet'], [4, 'sachet'], [1, 'boite']] }, // levure
  butter: { units: ['plaquette', 'g'], presets: [[1, 'plaquette'], [2, 'plaquette'], [250, 'g'], [500, 'g']] },
  cream: { units: ['pot', 'ml'], presets: [[1, 'pot'], [2, 'pot'], [200, 'ml'], [500, 'ml']] },
  yogurt: { units: ['', 'pack'], presets: [[4, ''], [8, ''], [12, ''], [1, 'pack']] },
  cheese: { units: ['g', 'paquet', 'kg'], presets: [[200, 'g'], [500, 'g'], [1, 'paquet'], [2, 'paquet']] },
  choc: { units: ['tablette', 'g'], presets: [[1, 'tablette'], [2, 'tablette'], [3, 'tablette'], [200, 'g']] },
  bread: { units: [''], presets: [[1, ''], [2, ''], [4, ''], [6, '']] },
  roll: { units: ['rouleau', 'paquet'], presets: [[4, 'rouleau'], [6, 'rouleau'], [12, 'rouleau'], [1, 'paquet']] }, // papier toilette, essuie-tout, sacs
  bottleHome: { units: ['bouteille', 'flacon'], presets: [[1, 'bouteille'], [2, 'bouteille'], [1, 'flacon']] }, // liquide vaisselle, shampoing
  tube: { units: ['tube'], presets: [[1, 'tube'], [2, 'tube'], [3, 'tube']] },
  sachet1: { units: ['sachet'], presets: [[1, 'sachet'], [2, 'sachet'], [4, 'sachet']] },
  tranche: { units: ['tranche'], presets: [[4, 'tranche'], [6, 'tranche'], [8, 'tranche']] },
  volume: { units: ['ml', 'l'], presets: [[250, 'ml'], [500, 'ml'], [1, 'l'], [2, 'l']] },
  any: { units: ['', 'paquet', 'boite', 'bouteille', 'pot', 'g', 'kg', 'l'], presets: [[1, ''], [2, ''], [1, 'paquet'], [1, 'boite']] },
};
// Règles lues dans l'ordre : la première qui correspond au nom gagne (« lait de coco » avant « lait », « tomates en conserve » avant « tomates »)
const KIND_RULES = [
  [/\b(oeufs?|eggs?)\b/, 'eggs'],
  [/\b(conserve|en boite|boite de|thon|sardines?|mais|lait de coco|lait concentre|coco milk|canned)\b/, 'can'],
  [/\b(concentre|puree de tomate|tomato paste)\b/, 'can'],
  [/\b(huile|vinaigre|sirop|sauce soja|sauce piquante|oil|vinegar|syrup)\b/, 'bottle'],
  [/\b(ketchup|mayonnaise|mayo|sauce)\b/, 'sauce'],
  [/\b(miel|confiture|moutarde|pate d arachide|pate de piment|pate a tartiner|nutella|beurre de cacahuete|honey|jam|mustard|peanut butter)\b/, 'jar'],
  [/\b(sel|salt)\b/, 'salt'],
  [/\b(poivre|cumin|paprika|curry|cannelle|muscade|curcuma|gingembre en poudre|piment en poudre|ras el hanout|hanout|epices?|herbes de provence|origan|laurier|clou de girofle|girofle|safran|cardamome|zaatar|sumac|vanille|pepper|cinnamon|nutmeg|turmeric|spices?)\b/, 'spice'],
  [/\b(persil|coriandre|menthe|basilic|thym|ciboulette|aneth|romarin|estragon|parsley|coriander|cilantro|mint|basil|thyme|chives|dill|rosemary)\b/, 'herbs'],
  [/\b(ail|garlic)\b/, 'bulb'],
  [/\b(oignons?|echalotes?|onions?|shallots?)\b/, 'onion'],
  [/\b(levure|yeast|sucre vanille)\b/, 'sachet'],
  [/\b(bouillon|cube|the|tea|cacao|cocoa|cereales?|cereals?|lait en poudre|corn flakes|cafe soluble|chips)\b/, 'boxed'],
  [/\b(pates|spaghettis?|macaronis?|nouilles|lentilles|pois chiches|haricots secs|haricots rouges|flocons|avoine|biscuits?|cafe|arachides|cacahuetes|amandes|noix|bissap|raisins secs|dattes|coco rapee|quinoa|boulgour|fonio|mil|attieke|gari|pois casses|haricots blancs|chapelure|pasta|noodles|lentils|chickpeas|oats|cookies|coffee|nuts)\b/, 'packet'],
  [/\b(riz|farine|sucre|semoule|couscous|maizena|fecule|rice|flour|sugar|semolina)\b/, 'dry'],
  [/\b(lait|milk)\b/, 'milk'],
  [/\b(eau|jus|soda|limonade|biere|vin|water|juice|beer|wine)\b/, 'drink'],
  [/\b(beurre|margarine|butter)\b/, 'butter'],
  [/\b(creme|cream)\b/, 'cream'],
  [/\b(yaourts?|yogourts?|yogurts?)\b/, 'yogurt'],
  [/\b(fromage|mozzarella|parmesan|feta|emmental|gruyere|comte|chevre|ricotta|mascarpone|cheese)\b/, 'cheese'],
  [/\b(chocolat|chocolate)\b/, 'choc'],
  [/\b(jambon|bacon|ham|salami|chorizo)\b/, 'sliced'],
  [/\b(saucisses?|merguez|steaks?|cotelettes?|cuisses?|pilons?|sausages?)\b/, 'meatpc'],
  [/\b(poulet|boeuf|viande|porc|agneau|mouton|lardons|dinde|canard|hache|poisson|saumon|cabillaud|crevettes?|chicken|beef|meat|pork|lamb|fish|salmon|shrimps?)\b/, 'weight'],
  [/\b(pain|baguette|brioche|croissants?|tortillas?|pita|pate feuilletee|pate brisee|bread)\b/, 'bread'],
  [/\b(papier|essuie|film|sacs?|paper|towel|bags?)\b/, 'roll'],
  [/\b(liquide|lessive|shampoing|gel douche|javel|shampoo|detergent)\b/, 'bottleHome'],
  [/\b(dentifrice|toothpaste)\b/, 'tube'],
  [/\b(savon|eponges?|soap|sponges?)\b/, 'count'],
  [/\b(pommes de terre|patates?|tomates?|carottes?|bananes?|oranges?|pommes|poires|raisin|manioc|igname|haricots verts|epinards|champignons|gombo|fraises|potatoes|tomatoes|carrots|bananas|apples|grapes|spinach|mushrooms)\b/, 'produce'],
  [/\b(citrons?|avocats?|mangues?|ananas|courgettes?|aubergines?|poivrons?|concombres?|salade|laitue|chou|poireaux?|celeri|piments?|plantains?|melon|pasteque|lemons?|avocados?|mangoes|pineapple|zucchini|eggplants?|peppers?|cucumbers?|lettuce|cabbage|leeks?)\b/, 'count'],
];
const kindCache = new Map();
function kindOf(name, unit) {
  const k = S.norm(name).replace(/[’'-]/g, ' ');
  if (!kindCache.has(k)) kindCache.set(k, KIND_RULES.find(([re]) => re.test(k))?.[1] || '');
  return kindCache.get(k) || kindByUnit(unit);
}
function kindByUnit(unit) {
  // Produit inconnu : d'après l'unité qu'il avait
  if (unit === 'g' || unit === 'kg') return 'weight';
  if (unit === 'ml' || unit === 'cl' || unit === 'l') return 'volume';
  if (unit === 'sachet') return 'sachet1';
  if (unit === 'tranche') return 'tranche';
  if (unit === 'piece') return 'count';
  return 'any';
}
const buyUnit = (u) => (NO_BUY.has(u) || u === 'piece' ? '' : u || '');
// Sans unité : « 3 pièces » quand on peut aussi acheter au poids, juste « 6 » sinon (œufs, pain…)
const presetLabel = ([q, u], K) => (!u ? (K && K.units.length > 1 ? `${q} ${t(q > 1 ? 'pièces' : 'pièce')}` : String(q)) : PACK[u] ? packTxt(q, u) : formatQty(q, u));
const unitLabel = (u, kind) => (!u ? (kind === 'any' ? t('à l’unité') : t('pièces')) : PACK[u] ? t(PACK[u][0]) : UNIT_BY_ID[u]?.label || u);

// Champs « Quantité » des fenêtres Ajouter et Modifier : choix rapides, − / +, unités utiles
function qtyFieldsHtml(qty, unit, name) {
  const kind = kindOf(name, unit);
  const K = KINDS[kind];
  // Sans quantité : la façon d'acheter la plus courante est choisie d'office ; avec une quantité, on garde son unité
  const u0 = Number(qty) > 0 ? buyUnit(unit) : K.units[0];
  const units = K.units.includes(u0) ? K.units : [...K.units, u0];
  return `<div class="field"><label>Quantité <span class="muted small">(facultatif)</span></label>
      <div class="sh-presets">${K.presets.map((p) => `<button type="button" class="sh-pre" data-pq="${p[0]}" data-pu="${p[1]}">${esc(presetLabel(p, K))}</button>`).join('')}</div>
      <div class="sh-step"><button type="button" class="sh-sb" data-s="-1" aria-label="Moins">−</button><input class="in" id="seq" name="qty" inputmode="decimal" value="${qty && !NO_BUY.has(unit) ? esc(String(qty).replace('.', ',')) : ''}" placeholder="—" aria-label="Quantité"><button type="button" class="sh-sb" data-s="1" aria-label="Plus">+</button></div></div>
    ${units.length > 1 || kind === 'any' ? `<div class="field"><label>Unité</label><div class="chips wrap sh-units">${units.map((u) => `<button type="button" class="chip ${u === u0 ? 'on' : ''}" data-u="${u}">${esc(unitLabel(u, kind))}</button>`).join('')}</div></div>` : `<div class="sh-units" hidden><button type="button" class="chip on" data-u="${units[0]}"></button></div>`}`;
}
function bindQtyFields(m, unit0) {
  let unit = m.querySelector('.sh-units .chip.on')?.dataset.u ?? buyUnit(unit0);
  const q = $('#seq', m);
  const markUnit = () => m.querySelectorAll('.sh-units .chip').forEach((x) => x.classList.toggle('on', x.dataset.u === unit));
  const markPreset = () => m.querySelectorAll('.sh-pre').forEach((x) => x.classList.toggle('on', x.dataset.pu === unit && Number(x.dataset.pq) === Number(q.value.replace(',', '.'))));
  m.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
    const cur = Number(q.value.replace(',', '.')) || 0;
    const step = STEP[unit] || 1;
    const next = Math.max(0, Math.round((cur + Number(b.dataset.s) * step) * 100) / 100);
    q.value = next ? String(next).replace('.', ',') : '';
    markPreset();
  }));
  m.querySelectorAll('.sh-pre').forEach((b) => (b.onclick = () => { q.value = b.dataset.pq.replace('.', ','); unit = b.dataset.pu; markUnit(); markPreset(); }));
  q.oninput = markPreset;
  $('.sh-units', m).onclick = (e) => {
    const c = e.target.closest('[data-u]');
    if (!c) return;
    unit = c.dataset.u;
    markUnit();
    markPreset();
  };
  markPreset();
  return () => ({ qty: q.value, unit });
}

// ---- Texte à partager : liste verticale simple, la note en bas ------------------------
const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
/** Articles à acheter, les doublons (même nom + même unité) additionnés : [{ ...article, keys, rids }] */
function merged(list) {
  const groups = new Map();
  for (const x of list) {
    const k = S.norm(x.name) + '|' + x.unit;
    const g = groups.get(k);
    if (g) { g.qty = (g.qty || 0) + (x.qty || 0); g.keys.push(x.key); g.rids.add(x.rid); } else groups.set(k, { ...x, keys: [x.key], rids: new Set([x.rid]) });
  }
  return [...groups.values()];
}
export function shareText() {
  const c = S.curShopList();
  const lines = [`🛒 ${c.name || t('Ma liste de courses')} (${shortDate(c.created)})`, ''];
  for (const g of merged(S.shopping().filter((y) => !y.done))) { const q = qtyTxt(g); lines.push(`• ${cap(g.name)}${q ? ` : ${q}` : ''}`); }
  const memo = S.shopMemo().trim();
  if (memo) lines.push('', `📝 ${t('Note')}`, memo);
  return lines.join('\n');
}
/** Copie le texte (marche aussi sans HTTPS, ex. téléphone en Wi-Fi) et le surligne pour qu'on voie ce qui est copié. */
async function copyText(text, field) {
  if (field) { field.focus(); field.select(); field.setSelectionRange(0, text.length); }
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* on essaie l'autre façon */ }
  try { return document.execCommand('copy'); } catch { return false; }
}

// ---- Plusieurs listes : nom (facultatif) et date --------------------------------------
const shortDate = (iso) => new Date(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
const longDate = (iso) => new Date(iso).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
const listName = (l) => l.name || `${t('Liste du')} ${shortDate(l.created)}`;

/** Dessine la liste de courses dans `box` (et se redessine elle-même). onChange : prévenir l'écran parent. */
export function shoppingPanel(box, onChange) {
  let basketOpen = false;
  const openR = new Set(); // recettes dont on a déplié les ingrédients
  let flash = ''; // dernier article ajouté : il s'allume un instant
  const changed = () => { draw(); onChange?.(); };

  // Une ligne : rond à cocher, nom puis sa quantité juste à côté (à toucher pour modifier), X à droite pour supprimer
  function line(x, { merged = false, sub = '' } = {}) {
    const q = qtyTxt(x);
    return `<li class="sh-it ${x.done ? 'done' : ''} ${flash && x.key.split(',').includes(flash) ? 'sh-new' : ''}">
      <button class="sh-row-b" data-tog="${esc(x.key)}" aria-pressed="${x.done}" aria-label="${x.done ? 'Remettre dans la liste' : 'Mettre dans le panier'}">
        <span class="sh-ck">${x.done ? icon('check', { size: 20 }) : ''}</span>
        <span class="sh-txt"><span class="sh-nm" data-notr>${esc(x.name)}</span>${sub ? `<span class="small muted sh-sub" ${merged ? '' : 'data-notr'}>${sub}</span>` : ''}</span>
      </button>
      <button class="sh-pill ${q ? '' : 'empty'}" data-edit="${esc(x.key)}" aria-label="Modifier ${esc(x.name)}">${q ? esc(q) : icon('edit', { size: 15 })}</button>
      <button class="sh-fill" data-tog="${esc(x.key)}" tabindex="-1" aria-hidden="true"></button>
      <button class="sh-x" data-del="${esc(x.key)}" aria-label="Supprimer ${esc(x.name)}">${icon('close', { size: 18 })}</button>
    </li>`;
  }

  function draw() {
    const items = S.shopping();
    const lists = S.shopLists();
    const cur = lists.find((l) => l.cur) || lists[0];
    const todo = items.filter((x) => !x.done);
    const done = items.filter((x) => x.done);
    const pct = items.length ? Math.round((done.length / items.length) * 100) : 0;
    const inList = new Set(items.map((x) => S.norm(x.name)));
    const seen = new Set();

    let body = '';
    if (view === 'list') {
      const list = merged(todo);
      body = list.length ? `<section class="sh-aisle sh-main"><ul class="sh-list">${list.map((g) => {
        const r = g.rids.size === 1 && g.rid !== 'note' ? S.recipe(g.rid) : null;
        const many = g.keys.length > 1;
        return line({ ...g, key: g.keys.join(',') }, { merged: many, sub: many ? t('Plusieurs recettes') : r ? esc(r.title) : '' });
      }).join('')}</ul></section>` : '';
    } else {
      // Recettes à préparer : photo, avancement des courses, ingrédients, « Faire la recette »
      const rids = [...new Set(items.filter((x) => x.rid !== 'note').map((x) => x.rid))];
      const notes = todo.filter((x) => x.rid === 'note');
      body = (rids.length ? `<p class="sh-rhint small muted">Touche « Faire la recette » le jour J : elle s’ouvre en mode cuisine.</p>` : `<div class="sh-empty sh-empty-sm"><b>Aucune recette dans ta liste</b><p class="small muted">Sur une recette, touche « Ajouter à ma liste de courses » : elle apparaîtra ici avec ses ingrédients.</p></div>`)
        + rids.map((rid) => {
          const r = S.recipe(rid);
          const all = items.filter((x) => x.rid === rid);
          const left = all.filter((x) => !x.done);
          const ok = all.length - left.length;
          return `<section class="sh-aisle sh-rcard">
            <div class="sh-rh">
              ${r ? `<a href="#/r/${esc(rid)}" aria-label="Voir la recette"><img class="sh-rph" src="${S.src(r.photo)}" alt="" loading="lazy"></a>` : `<span class="sh-ai">${icon('chef', { size: 18 })}</span>`}
              <div class="grow" style="min-width:0">${r ? `<a class="sh-rtitle" href="#/r/${esc(rid)}" data-notr>${esc(r.title)}</a>` : `<b class="sh-rtitle">${esc(t('Recette'))}</b>`}
                <span class="small muted" data-notr>${left.length ? `${left.length} ${esc(t('à acheter'))} · ${ok}/${all.length}` : esc(t('Tout est acheté 🎉'))}${all[0]?.at ? ` · ${esc(t('ajoutée le'))} ${esc(shortDate(all[0].at))}` : ''}</span>
                <div class="sh-bar"><span style="width:${all.length ? Math.round((ok / all.length) * 100) : 0}%"></span></div></div>
              <button class="sh-ib" data-rm="${esc(rid)}" aria-label="Retirer cette recette">${icon('trash', { size: 18 })}</button>
            </div>
            <div class="sh-rbtns">${r ? `<a class="btn" href="#/r/${esc(rid)}?cook=1">${icon('chef', { size: 18 })}<span>Faire la recette</span></a>` : ''}${left.length ? `<button class="btn ghost sh-rexp" data-rexp="${esc(rid)}" aria-expanded="${openR.has(rid)}"><span>Ingrédients</span><span class="sh-cnt">${left.length}</span>${icon('next', { size: 16, cls: 'sh-chev' })}</button>` : ''}</div>
            ${left.length && openR.has(rid) ? `<ul class="sh-list">${left.map((x) => line(x)).join('')}</ul>` : ''}
          </section>`;
        }).join('')
        + (notes.length ? `<section class="sh-aisle"><h3 class="sh-ah"><span class="sh-ai">${icon('edit', { size: 16 })}</span><span class="grow">Mes articles</span><span class="sh-cnt">${notes.length}</span></h3><ul class="sh-list">${notes.map((x) => line(x)).join('')}</ul></section>` : '');
    }

    const shareTxt = todo.length || S.shopMemo() ? shareText() : '';
    box.innerHTML = `
      <div class="sh-lists" role="tablist" aria-label="Mes listes">
        <button class="sh-lchip sh-lnew" id="newlist">${icon('plus', { size: 18 })}<span>Nouvelle liste</span></button>
        ${lists.map((l) => `<button class="sh-lchip ${l.cur ? 'on' : ''}" role="tab" aria-selected="${l.cur}" data-list="${esc(l.id)}"><b data-notr>${esc(listName(l))}</b><small data-notr>${l.name ? `${esc(shortDate(l.created))} · ` : ''}${l.left ? `${l.left} ${esc(t('à acheter'))}` : esc(t('vide'))}</small></button>`).join('')}
      </div>
      <div class="sh-lhead">
        <div class="grow" style="min-width:0"><h2 class="sh-lname" data-notr>${esc(listName(cur))}</h2><span class="sh-ldate">${esc(t('Créée le'))} ${esc(longDate(cur.created))}</span></div>
        <button class="sh-ib sh-ib-lg ${items.length || S.shopMemo() ? '' : 'is-off'}" id="savelist" aria-label="Sauvegarder la liste et en commencer une nouvelle" title="Sauvegarder">${icon('save', { size: 20 })}</button>
        <button class="sh-ib sh-ib-lg" id="renlist" aria-label="Nommer la liste" title="Nommer">${icon('edit', { size: 24 })}</button>
        ${lists.length > 1 || items.length || S.shopMemo() ? `<button class="sh-ib sh-ib-lg sh-ib-del" id="dellist" aria-label="Supprimer la liste" title="Supprimer">${icon('trash', { size: 24 })}</button>` : ''}
      </div>
      <div class="sh-top">
        <label class="sh-guide" for="shin"><span class="sh-gi">${icon('edit', { size: 18 })}</span><span><b>Ajoute tes produits ici</b><span>Commence à écrire, puis touche le produit proposé.</span></span></label>
        <form class="sh-quick" id="shq" autocomplete="off" role="search">
          <span class="sh-qi">${icon('search', { size: 20 })}</span>
          <input id="shin" name="item" type="search" maxlength="90" placeholder="Écris un produit : tomates, lait, riz…" aria-label="Écris un produit à ajouter" enterkeyhint="done" aria-controls="shac">
        </form>
        <div class="sh-ac" id="shac" hidden></div>
      </div>

      ${items.length ? `
        <div class="sh-head">
          <div class="sh-ring" style="--p:${pct}"><span>${done.length}<small>/${items.length}</small></span></div>
          <div class="grow">
            <b>${todo.length ? `${todo.length} article${todo.length > 1 ? 's' : ''} à acheter` : 'Tout est dans le panier 🎉'}</b>
            <div class="seg sm sh-view" role="radiogroup" aria-label="Ranger">
              <button type="button" role="radio" aria-checked="${view === 'list'}" class="${view === 'list' ? 'on' : ''}" data-view="list">Ma liste</button>
              <button type="button" role="radio" aria-checked="${view === 'recipe'}" class="${view === 'recipe' ? 'on' : ''}" data-view="recipe">Par recette</button>
            </div>
          </div>
        </div>
        ${body}
        ${done.length ? `<section class="sh-aisle sh-basket" data-a="basket">
            <button class="sh-ah sh-bh" id="basket" aria-expanded="${basketOpen}"><span class="sh-ai">${icon('cart', { size: 16 })}</span><span class="grow">Dans le panier</span><span class="sh-cnt">${done.length}</span>${icon('next', { size: 16, cls: 'sh-chev' })}</button>
            ${basketOpen ? `<ul class="sh-list">${done.map((x) => line(x)).join('')}</ul><button class="btn ghost sm" id="cleardone">Vider le panier</button>` : ''}
          </section>` : ''}`
      : `<div class="sh-empty"><span class="sh-empty-ic">${icon('cart', { size: 34 })}</span><b>Ta liste est vide</b><p class="small muted">Cherche un produit ci-dessus ou touche une suggestion. Depuis une recette, ajoute ce qui te manque.</p></div>`}

      <section class="sh-aisle sh-notes" data-a="notes"><h3 class="sh-ah"><span class="sh-ai">${icon('edit', { size: 16 })}</span><span class="grow">Bloc-notes</span><span class="small muted" id="memost"></span></h3>
        <textarea class="sh-memo" id="memo" maxlength="3000" placeholder="Tes notes : marché du samedi, penser aux sacs, idées de repas…" aria-label="Bloc-notes">${esc(S.shopMemo())}</textarea></section>

      ${todo.length || S.shopMemo() ? `<section class="sh-aisle sh-share" data-a="share">
        <h3 class="sh-ah"><span class="sh-ai">${icon('share', { size: 16 })}</span><span class="grow">Partager ma liste</span></h3>
        <p class="sh-share-hint small muted">Voici ce qui sera envoyé. Copie-le puis colle-le dans une conversation.</p>
        <textarea class="sh-out" id="shtext" readonly rows="${Math.min(40, shareTxt.split('\n').length + 1)}" aria-label="${esc(t('Liste prête à partager'))}" data-notr>${esc(shareTxt)}</textarea>
        <div class="sh-share-btns">
          <button class="btn soft" id="copy">${icon('copy', { size: 18 })}<span>Copier</span></button>
          <button class="btn" id="more">${icon('share', { size: 18 })}<span>Partager</span></button>
        </div>
      </section>` : ''}
      ${items.length ? `<button class="btn ghost block sh-clear" id="clearall">${icon('trash', { size: 18 })}<span>Tout effacer</span></button>` : ''}`;

    const f = $('#shq', box);
    const ac = $('#shac', box);
    // Pendant qu'on tape : les produits qui correspondent, et « Créer » si le produit n'existe pas
    f.item.oninput = () => {
      const typed = f.item.value.trim();
      const p = parseItem(typed);
      if (!p.name) { ac.hidden = true; ac.innerHTML = ''; return; }
      const found = searchProducts(p.name);
      const exact = found.some((x) => x.k === S.norm(p.name));
      ac.innerHTML = found.map((x) => `<button type="button" class="sh-ac-it" data-pick="${esc(x.name)}" data-u="${esc(x.unit)}" data-q="${esc(p.qty)}" data-qu="${esc(p.unit)}">
          <span class="sh-ai" style="--c:var(--c-${x.aisle.id})">${icon(x.aisle.ic, { size: 15 })}</span><span class="grow" data-notr>${esc(x.name)}</span>${x.mine ? '<span class="small muted">Mes produits</span>' : ''}${icon('plus', { size: 18 })}</button>`).join('')
        + (exact ? '' : `<button type="button" class="sh-ac-it sh-ac-new" data-new="${esc(p.name)}" data-q="${esc(p.qty)}" data-qu="${esc(p.unit)}"><span class="sh-ai">${icon('edit', { size: 15 })}</span><span class="grow">${esc(t('Créer'))} « <b data-notr>${esc(p.name)}</b> »</span>${icon('plus', { size: 18 })}</button>`);
      ac.hidden = false;
    };
    // Entrée : ajoute tout de suite ce qui est tapé (« 2 kg tomates »), et retient un produit nouveau
    f.onsubmit = (e) => {
      e.preventDefault();
      const p = parseItem(f.item.value);
      if (!p.name) return;
      if (!catalog().some((x) => x.k === S.norm(p.name))) { S.addShopProduct(p.name, p.unit); forgetCatalog(); }
      if (!S.addShopNote(p.name, p.qty, p.unit)) return;
      flash = S.shopping()[0]?.key || '';
      changed();
      $('#shq input', box)?.focus();
    };
    let timer;
    $('#memo', box).oninput = (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        S.setShopMemo(e.target.value);
        const s = $('#memost', box); if (s) s.textContent = t('Enregistré ✓');
        refreshShare(); // la note apparaît tout de suite en bas du texte à partager
      }, 400);
    };
    flash = '';
  }

  // Fenêtre « Modifier l'article » : nom, quantité (− / +), unité, supprimer
  function editSheet(keyList) {
    const keys = keyList.split(',');
    const items = S.shopping().filter((x) => keys.includes(x.key));
    if (!items.length) return;
    const it = items[0];
    if (keys.length > 1) {
      const total = items.reduce((n, x) => n + (x.qty || 0), 0);
      modal(`<h2 data-notr>${esc(it.name)}</h2>
        <p class="muted">${esc(t('Vient de plusieurs recettes'))} : <b>${esc(qtyTxt({ ...it, qty: total }))}</b></p>
        <ul class="sh-from">${items.map((x) => `<li><span class="grow" data-notr>${esc(S.recipe(x.rid)?.title || t('Mes articles'))}</span><b>${esc(qtyTxt(x))}</b></li>`).join('')}</ul>
        <div class="two"><button class="btn ghost danger-txt" id="sdel">Supprimer</button><button class="btn" data-close>OK</button></div>`);
      $('#sdel').onclick = () => { keys.forEach((k) => S.removeShopItem(k)); closeModal(); changed(); };
      return;
    }
    const m = modal(`<h2>Modifier l’article</h2>
      <form id="sef" class="stack" style="margin-top:10px" autocomplete="off">
        <div class="field"><label for="sen">Article</label><input class="in" id="sen" name="name" maxlength="80" value="${esc(it.name)}" required></div>
        ${qtyFieldsHtml(it.qty, it.qty ? it.unit : '', it.name)}
        <div class="two"><button type="button" class="btn ghost danger-txt" id="sdel">${icon('trash', { size: 18 })}<span>Supprimer</span></button><button class="btn">Enregistrer</button></div>
      </form>`);
    const get = bindQtyFields(m, it.qty ? it.unit : '');
    $('#sdel', m).onclick = () => { S.removeShopItem(it.key); closeModal(); toast('Article supprimé'); changed(); };
    $('#sef', m).onsubmit = (e) => {
      e.preventDefault();
      S.updateShopItem(it.key, { name: e.target.name.value, ...get() });
      closeModal();
      changed();
    };
  }

  // Fenêtre « Ajouter » : le produit choisi (ou nouveau), sa quantité et son unité
  function addSheet(name, unit = '', qty = '', isNew = false) {
    const m = modal(`<div class="row sh-addh"><span class="sh-ai" style="--c:var(--c-${aisleOf(name).id})">${icon(aisleOf(name).ic, { size: 18 })}</span><div class="grow"><h2 data-notr>${esc(name)}</h2><span class="small muted">${esc(t(aisleOf(name).label))}</span></div></div>
      <form id="saf" class="stack" style="margin-top:12px" autocomplete="off">
        ${isNew ? `<div class="field"><label for="san">Nom du produit</label><input class="in" id="san" name="name" maxlength="80" value="${esc(name)}" required></div>` : ''}
        ${qtyFieldsHtml(qty, unit, name)}
        ${isNew ? `<label class="set-row sh-keep"><span class="grow small">Garder dans « Mes produits » pour le retrouver dans la recherche</span><input type="checkbox" name="keep" checked></label>` : ''}
        <button class="btn block">${icon('plus', { size: 18 })}<span>Ajouter à ma liste</span></button>
      </form>`);
    const get = bindQtyFields(m, unit);
    setTimeout(() => $('#seq', m)?.focus(), 50);
    $('#saf', m).onsubmit = (e) => {
      e.preventDefault();
      const n = isNew ? e.target.name.value.trim() : name;
      const v = get();
      if (isNew && e.target.keep.checked) { S.addShopProduct(n, v.unit); forgetCatalog(); }
      if (!S.addShopNote(n, v.qty, v.unit)) return;
      closeModal();
      flash = S.shopping()[0]?.key || '';
      toast(t('Ajouté à ta liste'));
      changed();
    };
  }

  function nameSheet(current, done, mode = 'new') {
    if (mode === true) mode = 'rename';
    const rename = mode !== 'new';
    const m = modal(`<h2>${mode === 'save' ? 'Enregistrer la liste' : rename ? 'Nommer la liste' : 'Nouvelle liste'}</h2>
      ${mode === 'save' ? '<p class="small muted" style="margin:4px 0 0">Elle reste dans tes listes en haut, et une nouvelle liste vide s’ouvre.</p>' : ''}
      <form id="lnf" class="stack" style="margin-top:10px" autocomplete="off">
        <div class="field"><label for="lnn">Nom <span class="muted small">(facultatif)</span></label>
          <input class="in" id="lnn" name="name" maxlength="60" value="${esc(current)}" placeholder="Tape le nom de ta liste" enterkeyhint="done"></div>
        <div class="two"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn">${mode === 'save' ? 'Enregistrer' : rename ? 'Valider' : 'Créer la liste'}</button></div>
      </form>`);
    const inp = $('#lnn', m);
    setTimeout(() => inp.focus(), 50);
    $('#lnf', m).onsubmit = (e) => { e.preventDefault(); closeModal(); done(inp.value); };
  }

  box.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !box.contains(b)) return;
    const d = b.dataset;
    if (d.tog) { d.tog.split(',').forEach((k) => S.toggleShop(k)); changed(); }
    else if (d.edit) editSheet(d.edit);
    else if (d.del) { d.del.split(',').forEach((k) => S.removeShopItem(k)); toast(t('Article supprimé')); changed(); }
    else if (d.pick) { const p = catalog().find((x) => x.k === S.norm(d.pick)); addSheet(d.pick, d.qu || d.u || p?.unit || '', d.q || ''); }
    else if (d.new) addSheet(d.new, d.qu || '', d.q || '', true);
    else if (d.view) { view = d.view; draw(); }
    else if (d.list) { S.openShopList(d.list); openR.clear(); basketOpen = false; changed(); window.scrollTo(0, 0); }
    else if (b.id === 'newlist') nameSheet('', (name) => { S.newShopList(name); changed(); toast(t('Nouvelle liste créée')); });
    else if (b.id === 'renlist') { const c = S.curShopList(); nameSheet(c.name, (name) => { S.renameShopList(c.id, name); changed(); }, 'rename'); }
    else if (b.id === 'savelist' && b.classList.contains('is-off')) toast('Ajoute d’abord des articles à ta liste, puis sauvegarde-la');
    else if (b.id === 'savelist') {
      // Enregistrer : la liste garde son nom (ou en reçoit un) et une nouvelle liste vide s'ouvre
      const c = S.curShopList();
      nameSheet(c.name, (name) => {
        S.renameShopList(c.id, name);
        const saved = listName({ ...c, name: (name || '').trim() });
        S.newShopList('');
        openR.clear(); basketOpen = false;
        changed();
        window.scrollTo(0, 0);
        toast(`${t('Liste enregistrée :')} ${saved}`);
      }, 'save');
    }
    else if (b.id === 'dellist') {
      const c = S.curShopList();
      const many = S.shopLists().length > 1;
      modal(`<h2>${many ? 'Supprimer cette liste ?' : 'Vider cette liste ?'}</h2><p class="muted"><b data-notr>${esc(listName(c))}</b></p><p class="muted">${many ? 'Ses articles et sa note seront supprimés.' : 'Ses articles et sa note seront effacés.'}</p>
        <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">${many ? 'Supprimer' : 'Vider'}</button></div>`);
      $('#ok').onclick = () => { S.deleteShopList(c.id); closeModal(); openR.clear(); changed(); };
    }
    else if (d.rexp) { openR.has(d.rexp) ? openR.delete(d.rexp) : openR.add(d.rexp); draw(); }
    else if (d.rm) { S.removeShopRecipe(d.rm); changed(); }
    else if (b.id === 'basket') { basketOpen = !basketOpen; draw(); }
    else if (b.id === 'cleardone') { S.clearShopping(true); basketOpen = false; changed(); }
    else if (b.id === 'clearall') {
      modal(`<h2>Effacer la liste ?</h2><p class="muted">Tous les articles seront retirés. Le bloc-notes est gardé.</p><div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Effacer</button></div>`);
      $('#ok').onclick = () => { S.clearShopping(false); closeModal(); changed(); };
    } else if (b.id === 'copy') {
      const ok = await copyText(shareText(), $('#shtext', box));
      if (ok) {
        b.classList.add('done');
        b.lastElementChild.textContent = t('Copié ✓');
        toast('Liste copiée : colle-la dans une conversation');
        setTimeout(() => { b.classList.remove('done'); b.lastElementChild.textContent = t('Copier'); }, 2200);
      } else toast('Le texte est sélectionné : appuie longuement dessus puis « Copier »');
    } else if (b.id === 'more') {
      const text = shareText();
      // Le menu de partage du téléphone (toutes les applis) n'existe qu'en HTTPS : sinon, notre propre menu
      if (navigator.share) { try { await navigator.share({ title: t('Liste de courses'), text }); } catch { /* annulé */ } } else shareSheet(text);
    }
  };
  // Menu de partage : applis qui acceptent un texte tout prêt, et celles où il faut coller (Snapchat, Instagram…)
  function shareSheet(text) {
    const enc = encodeURIComponent(text);
    const apps = [
      ['WhatsApp', `https://wa.me/?text=${enc}`, '#25d366'],
      ['Messages', `sms:?&body=${enc}`, '#34c759'],
      ['Telegram', `https://t.me/share/url?url=%20&text=${enc}`, '#2aabee'],
      ['E-mail', `mailto:?subject=${encodeURIComponent(t('Liste de courses'))}&body=${enc}`, '#6b7280'],
    ];
    const paste = [['Snapchat', 'snapchat://', '#f7d600'], ['Instagram', 'instagram://direct-inbox', '#e1306c'], ['Messenger', 'fb-messenger://', '#0084ff']];
    const m = modal(`<h2>Partager ma liste</h2>
      <div class="sh-apps">${apps.map(([n, href, c]) => `<a class="sh-app" href="${href}" target="_blank" rel="noopener"><span class="sh-app-ic" style="background:${c}">${icon('share', { size: 20 })}</span><span>${n}</span></a>`).join('')}</div>
      <p class="small muted" style="margin:14px 0 8px">Snapchat, Instagram, Messenger : la liste est copiée, puis l’appli s’ouvre. Colle-la dans la conversation.</p>
      <div class="sh-apps">${paste.map(([n, href, c]) => `<button class="sh-app" data-paste="${href}"><span class="sh-app-ic" style="background:${c}">${icon('copy', { size: 20 })}</span><span>${n}</span></button>`).join('')}</div>
      <button class="btn ghost block" data-close style="margin-top:14px">Fermer</button>`);
    m.querySelectorAll('[data-paste]').forEach((b) => (b.onclick = async () => {
      await copyText(text, $('#shtext', box));
      toast('Liste copiée : colle-la dans la conversation');
      setTimeout(() => { location.href = b.dataset.paste; }, 400);
    }));
  }
  // Si le bloc-notes change : le texte à partager et le lien WhatsApp suivent
  function refreshShare() {
    const out = $('#shtext', box);
    if (!out) return; // (le bloc apparaîtra au prochain affichage : on ne coupe pas la saisie)
    const text = shareText();
    out.value = text;
    out.rows = Math.min(40, text.split('\n').length + 1);

  }
  draw();
}

/** Nombre d'articles encore à acheter (pastille de l'onglet). */
export const shopLeft = () => S.shopping().filter((x) => !x.done).length;

// ---- Depuis une recette : « Ajouter aux courses » --------------------------------------
// On choisit la liste (ou on en crée une, nommée si on veut) et on décoche ce qu'on a déjà.
export function recipeShopSheet(r, servings, done) {
  const lists = S.shopLists();
  let target = (lists.find((l) => l.cur) || lists[0]).id; // 'new' = nouvelle liste
  const k = servings / r.servings;

  const qtyOf = (g) => (NO_BUY.has(g.unit) ? '' : formatQty(g.qty, g.unit === 'piece' ? '' : g.unit, k));
  const m = modal(`<h2>Ajouter aux courses</h2>
    <p class="small muted rs-sub"><span data-notr>${esc(r.title)}</span> · ${servings} pers.</p>
    <form id="rsf" class="stack" autocomplete="off">
      <div class="field"><label>Dans quelle liste ?</label>
        <div class="rs-lists"><button type="button" class="sh-lchip sh-lnew" data-tl="new">${icon('plus', { size: 18 })}<span>Nouvelle liste</span></button>${lists.map((l) => `<button type="button" class="sh-lchip ${l.id === target ? 'on' : ''}" data-tl="${esc(l.id)}"><b data-notr>${esc(listName(l))}</b><small data-notr>${esc(shortDate(l.created))}${l.recipes ? ` · ${l.recipes} ${esc(t(l.recipes > 1 ? 'recettes' : 'recette'))}` : ''}</small></button>`).join('')}</div>
        <input class="in rs-newname" name="newname" maxlength="60" placeholder="Nom de la nouvelle liste (facultatif)" hidden>
      </div>
      <div class="field"><label>Ce qu’il te manque</label>
        <p class="small muted" style="margin:0 0 6px">Décoche ce que tu as déjà à la maison.</p>
        <div class="rs-tools"><button type="button" class="chip" id="rsall">Tout</button><button type="button" class="chip" id="rsnone">Rien</button></div>
        <ul class="rs-ings">${r.ingredients.map((g, i) => `<li><label class="rs-ing"><input type="checkbox" data-i="${i}" checked><span class="grow" data-notr>${esc(g.name)}</span><span class="rs-q" data-notr>${esc(qtyOf(g))}</span></label></li>`).join('')}</ul>
      </div>
      <button class="btn block" id="rsgo">${icon('cart', { size: 18 })}<span id="rsn"></span></button>
    </form>`);
  const boxes = [...m.querySelectorAll('[data-i]')];
  const count = () => {
    const n = boxes.filter((b) => b.checked).length;
    $('#rsn', m).textContent = n ? `${t('Ajouter')} ${n} ${t(n > 1 ? 'ingrédients' : 'ingrédient')}` : t('Coche au moins un ingrédient');
    $('#rsgo', m).disabled = !n;
  };
  boxes.forEach((b) => (b.onchange = count));
  $('#rsall', m).onclick = () => { boxes.forEach((b) => (b.checked = true)); count(); };
  $('#rsnone', m).onclick = () => { boxes.forEach((b) => (b.checked = false)); count(); };
  m.querySelectorAll('[data-tl]').forEach((b) => (b.onclick = () => {
    target = b.dataset.tl;
    m.querySelectorAll('[data-tl]').forEach((x) => x.classList.toggle('on', x === b));
    const inp = m.querySelector('.rs-newname');
    inp.hidden = target !== 'new';
    if (target === 'new') inp.focus();
  }));
  $('#rsf', m).onsubmit = (e) => {
    e.preventDefault();
    const only = boxes.filter((b) => b.checked).map((b) => +b.dataset.i);
    if (!only.length) return;
    if (target === 'new') S.newShopList(e.target.newname.value); else S.openShopList(target);
    const n = S.addToShopping(r, servings, only);
    const c = S.curShopList();
    closeModal();
    toast(`${n} ${t(n > 1 ? 'ingrédients ajoutés à' : 'ingrédient ajouté à')} « ${listName(c)} »`);
    done?.();
  };
  count();

}
