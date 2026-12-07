// Données d'exemple : créateurs, recettes, marques partenaires.
// Modèle pensé pour un futur serveur : chaque objet a un id stable.
import { illus, avatar } from './illus.js';

/**
 * Créateur
 * { id, name, handle, city, bio, avatar, color, joined,
 *   support: { donations: bool, plans: { day, month, year } }   // prix en € (maquette, aucun paiement)
 * }
 */
export const CREATORS = [
  {
    id: 'c-amina', name: 'Amina Benali', fans: 1840, handle: '@amina.cuisine', city: 'Marseille', color: '#d9624b', joined: '2026-03-02',
    bio: 'Cuisine du soleil, plats familiaux et épices douces. Je teste chaque recette trois fois avant de la publier.',
    support: { donations: true, plans: { day: 0.99, month: 3.99, year: 34.99 } },
  },
  {
    id: 'c-lucas', name: 'Lucas Moreau', fans: 3120, handle: '@lucas.patisse', city: 'Lyon', color: '#5a7bd6', joined: '2026-01-18',
    bio: 'Pâtissier amateur devenu prof de pâtisserie. Des desserts précis au gramme près, pour réussir du premier coup.',
    support: { donations: true, plans: { day: 1.49, month: 4.99, year: 44.99 } },
  },
  {
    id: 'c-mei', name: 'Mei Chen', fans: 960, handle: '@mei.wok', city: 'Paris', color: '#3c9a72', joined: '2026-05-27',
    bio: 'Recettes rapides du quotidien, cuisine asiatique maison et légumes de saison. Moins de 30 minutes la plupart du temps.',
    support: { donations: true, plans: { day: 0.99, month: 2.99, year: 24.99 } },
  },
  {
    id: 'c-zinc', kind: 'restaurant', name: 'Le Petit Zinc', fans: 2210, handle: '@lepetitzinc', city: 'Nantes', color: '#b5651d', joined: '2026-06-10',
    lat: 47.2138, lng: -1.5560, address: '8 place du Marché, Nantes', hours: 'mar–sam · 12h–14h30 et 19h–22h30',
    bio: 'Bistrot de quartier (exemple). Cuisine du marché, plats faits maison. Nos plats en photo : venez les goûter !',
    support: { donations: true, plans: { day: 0.99, month: 2.99, year: 24.99 } },
  },
  {
    id: 'c-rapido', kind: 'fastfood', name: 'Rapido Snack', fans: 1530, handle: '@rapidosnack', city: 'Lille', color: '#c2407a', joined: '2026-08-02',
    lat: 50.6365, lng: 3.0698, address: '21 rue de la Gare, Lille', hours: 'tous les jours · 11h–23h',
    bio: 'Fast-food de quartier (exemple). Wraps, burgers et frites fraîches, préparés à la commande.',
    support: { donations: true, plans: { day: 0.99, month: 2.99, year: 24.99 } },
  },
];
CREATORS.forEach((c) => (c.avatar = avatar(c.name, c.color)));

/**
 * Catégories d'ingrédients que les marques peuvent sponsoriser.
 */
export const SPONSOR_CATEGORIES = [
  { id: 'sel', label: 'Sel et épices', icon: '🧂' },
  { id: 'condiments', label: 'Condiments et sauces', icon: '🫙' },
  { id: 'conserves', label: 'Conserves', icon: '🥫' },
  { id: 'huiles', label: 'Huiles et vinaigres', icon: '🫒' },
  { id: 'epicerie', label: 'Farines, sucres et féculents', icon: '🌾' },
  { id: 'cremerie', label: 'Crèmerie', icon: '🧈' },
  { id: 'sucre', label: 'Chocolat et pâtisserie', icon: '🍫' },
];

/**
 * Marque partenaire (sponsor) : sponsorise des INGRÉDIENTS.
 * `matches` = mots qui reconnaissent l'ingrédient dans une recette (sans accents, minuscules).
 * Dans une recette : recipe.sponsors = [{ id, ing (index de l'ingrédient), note }]
 * Règle : une marque par ingrédient, 3 ingrédients sponsorisés au plus par recette.
 */
export const SPONSORS = [
  { id: 's-salin', cat: 'sel', brand: 'Salins de l’Aube', product: 'Sel fin de mer', color: '#3f7fb5', tagline: 'Récolté à la main', matches: ['sel'] },
  { id: 's-epices', cat: 'sel', brand: 'Caravane d’Épices', product: 'Épices moulues', color: '#c0602a', tagline: 'Moulues chaque semaine', matches: ['cumin', 'paprika', 'ras el hanout', 'curry', 'cannelle', 'poivre', 'curcuma'] },
  { id: 's-moutarde', cat: 'condiments', brand: 'Maison Sénevé', product: 'Moutardes et condiments', color: '#c9a418', tagline: 'Graines de moutarde françaises', matches: ['moutarde', 'cornichon', 'mayonnaise', 'ketchup'] },
  { id: 's-soja', cat: 'condiments', brand: 'Kaori', product: 'Sauce soja et miso', color: '#8a2f2f', tagline: 'Fermentée naturellement', matches: ['sauce soja', 'soja', 'miso', 'gingembre'] },
  { id: 's-conserve', cat: 'conserves', brand: 'Potager en Boîte', product: 'Tomates, légumes secs en conserve', color: '#b8382f', tagline: 'Légumes mis en boîte le jour de la récolte', matches: ['conserve', 'concentre de tomate', 'pois chiches', 'haricots', 'lentilles', 'mais'] },
  { id: 's-oliva', cat: 'huiles', brand: 'Oliva Doré', product: "Huile d'olive vierge extra", color: '#7b8b2e', tagline: 'Pressée à froid en Provence', matches: ["huile d'olive"] },
  { id: 's-tourne', cat: 'huiles', brand: 'Champ Soleil', product: 'Huile de tournesol', color: '#d9a400', tagline: 'Tournesols du Sud-Ouest', matches: ['huile de tournesol'] },
  { id: 's-moulin', cat: 'epicerie', brand: 'Moulin Bellerive', product: 'Farines et semoules', color: '#b0873f', tagline: 'Meunier depuis 1921', matches: ['farine', 'semoule'] },
  { id: 's-sucre', cat: 'epicerie', brand: 'Canne d’Or', product: 'Sucres et miel', color: '#a8742a', tagline: 'Sucre de canne et miel de fleurs', matches: ['sucre', 'miel'] },
  { id: 's-ferme', cat: 'cremerie', brand: 'Ferme des Prés', product: 'Beurre, crème et lait', color: '#4f9a8a', tagline: 'Lait de vaches nourries à l’herbe', matches: ['beurre', 'creme', 'lait'] },
  { id: 's-cacao', cat: 'sucre', brand: 'Cacao Sélène', product: 'Chocolat noir 64 %', color: '#6b4430', tagline: 'Fèves équitables', matches: ['chocolat', 'cacao'] },
];

/**
 * Campagnes payées : une marque n'est montrée QUE si sa campagne est payée et en cours.
 * { plan: 'ingredient' | 'une', paidUntil: date de fin } — maquette, aucun paiement réel.
 * Marques sans campagne (ici Maison Sénevé et Champ Soleil) : référencées mais invisibles.
 */
export const CAMPAIGNS = {
  's-salin': { plan: 'ingredient', paidUntil: '2027-03-31' },
  's-epices': { plan: 'ingredient', paidUntil: '2027-03-31' },
  's-soja': { plan: 'ingredient', paidUntil: '2027-01-31' },
  's-conserve': { plan: 'une', paidUntil: '2027-02-28' },
  's-oliva': { plan: 'une', paidUntil: '2027-06-30' },
  's-moulin': { plan: 'ingredient', paidUntil: '2027-01-31' },
  's-sucre': { plan: 'ingredient', paidUntil: '2027-02-28' },
  's-ferme': { plan: 'ingredient', paidUntil: '2027-04-30' },
  's-cacao': { plan: 'une', paidUntil: '2027-02-28' },
};

/** Formules proposées aux marques (prix indicatifs de la maquette). */
export const BRAND_PLANS = [
  { id: 'ingredient', name: 'Ingrédient', price: 49, per: 'mois', desc: 'Votre marque affichée sur un type d’ingrédient (ex. « sel ») dans les recettes dont le créateur accepte le partenariat.' },
  { id: 'une', name: 'Ingrédient + À la une', price: 149, per: 'mois', desc: 'En plus, une recette avec votre produit dans l’encart « À la une » de l’accueil.' },
];

/**
 * Recette
 * { id, creator, title, desc, category, difficulty, servings, time (min), photo, tags[],
 *   prep, cook (minutes de préparation et de cuisson ; time = prep + cook),
 *   ingredients: [{ name, qty, unit }], steps: [{ text, photo, title?, min? }],
 *   premium: bool (« Fans uniquement » : réservée aux fans payants du créateur), sponsors?: [{ id, ing, note }],
 *   created, likes }
 */
export const RECIPES = [
  // Plats de restaurant publiés sans recette (vitrine)
  {
    id: 'd-wrap-rapido', kind: 'dish', creator: 'c-rapido', title: 'Wrap poulet croustillant', category: 'Plat', price: 8.9,
    desc: 'Galette de blé, poulet pané croustillant, crudités fraîches et sauce maison au yaourt. Préparé à la commande.',
    allergens: ['gluten', 'lait', 'oeuf'], allergensChecked: true, diets: [],
    photo: illus(['🌯', '🥗'], { table: 1 }), ingredients: [], steps: [], tags: ['wrap', 'fast-food'], created: '2026-12-01', likes: 198,
  },
  {
    id: 'd-burger-zinc', kind: 'dish', creator: 'c-zinc', title: 'Burger du Zinc', category: 'Plat', price: 15.5,
    desc: 'Pain brioché du boulanger d’à côté, bœuf haché minute, cheddar affiné et oignons confits. Servi avec des frites maison.',
    allergens: ['gluten', 'lait', 'oeuf', 'moutarde'], allergensChecked: true, diets: [],
    photo: illus(['🍔', '🍟'], { table: 2 }), ingredients: [], steps: [], tags: ['burger', 'restaurant'], created: '2026-11-30', likes: 412,
  },
  {
    id: 'd-tarte-zinc', kind: 'dish', creator: 'c-zinc', title: 'Tarte au citron meringuée', category: 'Dessert', price: 7,
    desc: 'Pâte sablée croustillante, crème au citron acidulée et meringue dorée au chalumeau. Le dessert préféré de nos habitués.',
    allergens: ['gluten', 'lait', 'oeuf'], allergensChecked: true, diets: ['vege'],
    photo: illus(['🥧', '🍋'], { table: 4 }), ingredients: [], steps: [], tags: ['dessert', 'restaurant'], created: '2026-11-28', likes: 287,
  },
  {
    id: 'r-shakshuka', creator: 'c-amina', title: 'Chakchouka aux poivrons', category: 'Plat', difficulty: 'Facile', servings: 2, prep: 10, cook: 20, time: 30,
    desc: "Œufs pochés dans une sauce tomate aux poivrons, cumin et paprika. Un plat d'une seule poêle, parfait pour un dîner rapide.",
    tags: ['œufs', 'végétarien', 'une poêle'], created: '2026-11-10', likes: 412,
    photo: illus(['🍳', '🍅'], { pan: true, table: 2 }),
    sponsors: [
      { id: 's-oliva', ing: 0, note: 'Son goût fruité relève les poivrons.' },
      { id: 's-conserve', ing: 4, note: 'Des tomates bien mûres, sans sucre ajouté.' },
      { id: 's-salin', ing: 7, note: 'Un sel fin qui fond tout de suite dans la sauce.' },
    ],
    ingredients: [
      { name: "Huile d'olive", qty: 2, unit: 'cas' },
      { name: 'Oignon jaune', qty: 1, unit: 'piece' },
      { name: 'Poivron rouge', qty: 2, unit: 'piece' },
      { name: "Gousse d'ail", qty: 2, unit: 'gousse' },
      { name: 'Tomates concassées en conserve', qty: 400, unit: 'g' },
      { name: 'Cumin moulu', qty: 1, unit: 'cac' },
      { name: 'Paprika doux', qty: 1, unit: 'cac' },
      { name: 'Sel fin', qty: 1, unit: 'pincee' },
      { name: 'Œufs', qty: 4, unit: 'piece' },
      { name: 'Coriandre fraîche', qty: 3, unit: 'brin' },
    ],
    steps: [
      { text: "Émincez l'oignon en fines lamelles. Épépinez les poivrons et coupez-les en lanières de 1 cm de large. Pelez l'ail et hachez-le finement.", photo: illus(['🧅', '🫑'], { table: 0 }) },
      { text: "Faites chauffer l'huile d'olive dans une grande poêle à feu moyen. Ajoutez l'oignon et les poivrons et faites-les revenir 8 minutes en remuant, jusqu'à ce qu'ils soient tendres.", photo: illus(['🫑', '🧅'], { pan: true, table: 2 }) },
      { text: "Ajoutez l'ail, le cumin et le paprika. Remuez 1 minute pour libérer les arômes, sans laisser brûler l'ail.", photo: illus(['🧄', '🌶️'], { pan: true, table: 2 }) },
      { text: 'Versez les tomates concassées et le sel. Laissez mijoter 10 minutes à feu doux, sans couvercle, jusqu’à ce que la sauce épaississe.', photo: illus(['🍅'], { pan: true, table: 2 }) },
      { text: "Creusez 4 petits puits dans la sauce avec le dos d'une cuillère et cassez un œuf dans chacun. Couvrez et laissez cuire 6 à 8 minutes : le blanc doit être pris et le jaune encore coulant.", photo: illus(['🥚', '🍅'], { pan: true, table: 2 }) },
      { text: 'Ciselez la coriandre fraîche et parsemez-la sur la poêle. Servez aussitôt, directement dans la poêle, avec du pain pour saucer.', photo: illus(['🍳', '🌿'], { pan: true, table: 2 }) },
    ],
  },
  {
    id: 'r-couscous', creator: 'c-amina', title: 'Couscous aux légumes du marché', category: 'Plat', difficulty: 'Moyen', servings: 4, prep: 25, cook: 50, time: 75,
    desc: 'Bouillon parfumé, légumes fondants et semoule bien aérée. La recette de ma grand-mère, mesurée pour la première fois.',
    tags: ['végétarien', 'familial', 'épices'], created: '2026-10-28', likes: 958,
    photo: illus(['🥘'], { bowl: true, table: 4 }),
    ingredients: [
      { name: 'Semoule moyenne', qty: 300, unit: 'g' },
      { name: 'Carottes', qty: 3, unit: 'piece' },
      { name: 'Courgettes', qty: 2, unit: 'piece' },
      { name: 'Navets', qty: 2, unit: 'piece' },
      { name: 'Pois chiches cuits', qty: 240, unit: 'g' },
      { name: 'Concentré de tomate', qty: 2, unit: 'cas' },
      { name: 'Ras el hanout', qty: 2, unit: 'cac' },
      { name: 'Eau', qty: 1.5, unit: 'l' },
      { name: 'Beurre doux', qty: 20, unit: 'g' },
    ],
    steps: [
      { text: 'Épluchez les carottes et les navets, puis coupez-les en tronçons de 5 cm. Coupez les courgettes en quatre dans la longueur puis en tronçons de 5 cm.', photo: illus(['🥕', '🥒'], { table: 4 }) },
      { text: "Dans une grande marmite, délayez le concentré de tomate et le ras el hanout dans l'eau. Portez à ébullition, ajoutez carottes et navets et laissez cuire 25 minutes à feu moyen.", photo: illus(['🥕', '🍲'], { bowl: true, table: 4 }) },
      { text: 'Ajoutez les courgettes et les pois chiches égouttés. Poursuivez la cuisson 15 minutes, jusqu’à ce que les légumes soient tendres sous la pointe d’un couteau.', photo: illus(['🥒', '🫘'], { bowl: true, table: 4 }) },
      { text: 'Versez la semoule dans un grand plat, arrosez-la de 300 ml de bouillon chaud, couvrez 5 minutes puis égrainez-la à la fourchette avec le beurre doux.', photo: illus(['🍚'], { bowl: true, table: 4 }) },
      { text: 'Servez la semoule dans des assiettes creuses, déposez les légumes par-dessus et arrosez de bouillon selon votre goût, environ deux louches par assiette.', photo: illus(['🥘'], { bowl: true, table: 4 }) },
    ],
  },
  {
    id: 'r-fondant', creator: 'c-lucas', title: 'Fondant au chocolat cœur coulant', category: 'Dessert', difficulty: 'Moyen', servings: 6, prep: 16, cook: 9, time: 25,
    desc: 'Le fondant qui coule à tous les coups : temps de cuisson au degré près et astuce du moule bien froid.',
    tags: ['chocolat', 'rapide', 'gourmand'], created: '2026-11-14', likes: 1530,
    photo: illus(['🍫', '🧁'], { table: 3 }),
    sponsors: [
      { id: 's-cacao', ing: 0, note: 'Un 64 % qui fond sans masquer le cacao.' },
      { id: 's-ferme', ing: 1, note: 'Un beurre doux riche qui donne le fondant.' },
    ],
    ingredients: [
      { name: 'Chocolat noir pâtissier', qty: 200, unit: 'g' },
      { name: 'Beurre doux', qty: 150, unit: 'g' },
      { name: 'Œufs', qty: 4, unit: 'piece' },
      { name: 'Sucre en poudre', qty: 120, unit: 'g' },
      { name: 'Farine de blé', qty: 50, unit: 'g' },
      { name: 'Sel fin', qty: 1, unit: 'pincee' },
    ],
    steps: [
      { text: 'Préchauffez le four à 200 °C (chaleur tournante). Beurrez 6 ramequins, farinez-les, puis placez-les 10 minutes au réfrigérateur pour que le beurre durcisse.', photo: illus(['🧈', '🥣'], { table: 3 }) },
      { text: 'Cassez le chocolat en morceaux et faites-le fondre avec le beurre au bain-marie, à feu doux, en remuant jusqu’à obtenir un mélange lisse et brillant.', photo: illus(['🍫', '🧈'], { bowl: true, table: 3 }) },
      { text: 'Dans un saladier, fouettez les œufs, le sucre et le sel pendant 2 minutes, jusqu’à ce que le mélange blanchisse et double presque de volume.', photo: illus(['🥚', '🥣'], { bowl: true, table: 3 }) },
      { text: 'Versez le chocolat fondu sur les œufs en mélangeant doucement à la spatule, puis ajoutez la farine tamisée et mélangez juste assez pour ne plus voir de farine.', photo: illus(['🍫', '🥣'], { bowl: true, table: 3 }) },
      { text: 'Remplissez les ramequins aux trois quarts et enfournez exactement 9 minutes : les bords doivent être cuits et le centre encore tremblotant quand on secoue le moule.', photo: illus(['🧁', '🔥'], { table: 3 }) },
      { text: 'Laissez reposer 1 minute, passez la lame d’un couteau sur le tour, retournez chaque ramequin sur une assiette et démoulez délicatement. Servez tout de suite.', photo: illus(['🍫', '🧁'], { table: 3 }) },
    ],
  },
  {
    id: 'r-crepes', creator: 'c-lucas', title: 'Pâte à crêpes sans grumeaux', category: 'Petit-déjeuner', difficulty: 'Facile', servings: 4, prep: 25, cook: 15, time: 40,
    desc: 'Environ 15 crêpes fines et souples. La méthode du puits pour une pâte parfaitement lisse, sans mixeur.',
    tags: ['crêpes', 'chandeleur', 'enfants'], created: '2026-09-30', likes: 2210,
    photo: illus(['🥞', '🍓'], { table: 0 }),
    sponsors: [{ id: 's-moulin', ing: 0, note: 'Une T55 fine qui évite les grumeaux.' }],
    ingredients: [
      { name: 'Farine de blé T55', qty: 250, unit: 'g' },
      { name: 'Œufs', qty: 4, unit: 'piece' },
      { name: 'Lait demi-écrémé', qty: 500, unit: 'ml' },
      { name: 'Sucre en poudre', qty: 1, unit: 'cas' },
      { name: 'Beurre fondu', qty: 30, unit: 'g' },
      { name: 'Sel fin', qty: 1, unit: 'pincee' },
    ],
    steps: [
      { text: 'Versez la farine, le sucre et le sel dans un grand saladier, mélangez puis creusez un puits bien large au centre avec le dos d’une cuillère.', photo: illus(['🌾', '🥣'], { bowl: true, table: 0 }) },
      { text: 'Cassez les œufs dans le puits et fouettez en partant du centre, en ramenant la farine petit à petit : vous obtenez une pâte épaisse et lisse.', photo: illus(['🥚', '🥣'], { bowl: true, table: 0 }) },
      { text: 'Versez le lait en cinq fois en fouettant entre chaque ajout pour garder la pâte lisse, puis incorporez le beurre fondu. Laissez reposer 30 minutes à température ambiante.', photo: illus(['🥛', '🥣'], { bowl: true, table: 0 }) },
      { text: 'Chauffez une poêle à crêpes à feu moyen-vif, versez une petite louche de pâte et inclinez la poêle pour la répartir. Cuisez 1 minute par face, jusqu’à ce que les bords dorent.', photo: illus(['🥞'], { pan: true, table: 0 }) },
    ],
  },
  {
    id: 'r-wok', creator: 'c-mei', title: 'Nouilles sautées au poulet et brocoli', category: 'Plat', difficulty: 'Facile', servings: 2, prep: 10, cook: 10, time: 20,
    desc: 'Un wok express : poulet tendre, brocoli croquant et sauce soja-gingembre qui nappe les nouilles.',
    tags: ['wok', 'rapide', 'poulet'], created: '2026-11-15', likes: 687,
    sponsors: [{ id: 's-soja', ing: 3, note: 'Une sauce soja douce, brassée lentement.' }],
    photo: illus(['🍜', '🥦'], { bowl: true, table: 1 }),
    ingredients: [
      { name: 'Nouilles de blé', qty: 200, unit: 'g' },
      { name: 'Blanc de poulet', qty: 250, unit: 'g' },
      { name: 'Brocoli', qty: 200, unit: 'g' },
      { name: 'Sauce soja', qty: 3, unit: 'cas' },
      { name: 'Gingembre frais râpé', qty: 1, unit: 'cac' },
      { name: 'Huile de tournesol', qty: 1, unit: 'cas' },
      { name: 'Miel', qty: 1, unit: 'cac' },
    ],
    steps: [
      { text: 'Coupez le blanc de poulet en lamelles de 1 cm et le brocoli en petits bouquets. Mélangez dans un bol la sauce soja, le miel et le gingembre râpé.', photo: illus(['🍗', '🥦'], { table: 1 }) },
      { text: 'Faites cuire les nouilles dans une grande casserole d’eau bouillante selon le temps indiqué sur le paquet, en général 4 minutes, puis égouttez-les et rincez-les à l’eau froide.', photo: illus(['🍜'], { bowl: true, table: 1 }) },
      { text: 'Chauffez l’huile de tournesol dans un wok à feu vif. Saisissez le poulet 4 minutes en remuant sans arrêt, jusqu’à ce qu’il soit doré de tous les côtés.', photo: illus(['🍗'], { pan: true, table: 1 }) },
      { text: 'Ajoutez le brocoli et 3 cuillères à soupe d’eau, couvrez 2 minutes, puis ajoutez les nouilles et la sauce. Faites sauter 2 minutes jusqu’à ce que tout soit bien nappé.', photo: illus(['🍜', '🥦'], { pan: true, table: 1 }) },
    ],
  },
  {
    id: 'r-soupe-miso', creator: 'c-mei', title: 'Soupe miso tofu et champignons', category: 'Entrée', difficulty: 'Facile', servings: 2, prep: 5, cook: 10, time: 15,
    desc: 'Une soupe légère et réconfortante, prête en 15 minutes. Le secret : ne jamais faire bouillir le miso.',
    tags: ['soupe', 'végétarien', 'léger'], created: '2026-11-02', likes: 344,
    photo: illus(['🥣', '🍄'], { bowl: true, table: 3 }),
    ingredients: [
      { name: 'Eau', qty: 600, unit: 'ml' },
      { name: 'Pâte de miso blanc', qty: 2, unit: 'cas' },
      { name: 'Tofu ferme', qty: 150, unit: 'g' },
      { name: 'Champignons de Paris', qty: 100, unit: 'g' },
      { name: 'Oignon nouveau', qty: 1, unit: 'piece' },
      { name: 'Algue wakame séchée', qty: 1, unit: 'cac' },
    ],
    steps: [
      { text: 'Coupez le tofu en cubes de 1 cm, émincez finement les champignons et ciselez l’oignon nouveau. Faites tremper la wakame 5 minutes dans un bol d’eau froide.', photo: illus(['🍄', '🧅'], { table: 3 }) },
      { text: 'Portez l’eau à frémissement dans une casserole, ajoutez les champignons et laissez cuire 3 minutes à feu moyen, sans faire bouillir fort.', photo: illus(['🍄'], { bowl: true, table: 3 }) },
      { text: 'Hors du feu, délayez la pâte de miso dans une louche de bouillon puis reversez-la dans la casserole. Ajoutez le tofu et la wakame égouttée, réchauffez 1 minute sans bouillir.', photo: illus(['🥣', '🍄'], { bowl: true, table: 3 }) },
      { text: 'Répartissez la soupe dans deux bols, parsemez d’oignon nouveau ciselé et servez bien chaud, avec des baguettes et une cuillère pour boire le bouillon.', photo: illus(['🥣', '🌿'], { bowl: true, table: 3 }) },
    ],
  },
];

// ---- Recettes ajoutées (catégories Boisson, Apéritif, Dessert, Petit-déjeuner) ----
RECIPES.push(
  {
    id: 'r-houmous', creator: 'c-amina', title: 'Houmous crémeux au citron', category: 'Apéritif', difficulty: 'Facile', servings: 4, prep: 10, cook: 0, time: 10,
    desc: 'Un houmous lisse et onctueux en 10 minutes, avec la vraie astuce : des glaçons pour le rendre aérien.',
    tags: ['pois chiches', 'végétarien', 'sans cuisson'], created: '2026-11-12', likes: 776,
    photo: illus(['🥣', '🫘'], { bowl: true, table: 4 }),
    sponsors: [{ id: 's-conserve', ing: 0, note: 'Des pois chiches tendres, prêts à mixer.' }],
    ingredients: [
      { name: 'Pois chiches en conserve égouttés', qty: 400, unit: 'g' },
      { name: 'Tahini (crème de sésame)', qty: 3, unit: 'cas' },
      { name: 'Jus de citron', qty: 3, unit: 'cas' },
      { name: "Gousse d'ail", qty: 1, unit: 'gousse' },
      { name: 'Glaçons', qty: 3, unit: 'piece' },
      { name: "Huile d'olive", qty: 2, unit: 'cas' },
      { name: 'Sel fin', qty: 1, unit: 'pincee' },
    ],
    steps: [
      { text: 'Égouttez les pois chiches dans une passoire et rincez-les 30 secondes sous l’eau froide. Gardez 2 cuillères à soupe du jus de la boîte au cas où.', photo: illus(['🫘'], { table: 4 }) },
      { text: 'Mettez dans le bol du mixeur les pois chiches, le tahini, le jus de citron, la gousse d’ail pelée et le sel fin. Mixez 1 minute à pleine vitesse.', photo: illus(['🫘', '🍋'], { bowl: true, table: 4 }) },
      { text: 'Ajoutez les glaçons et mixez encore 2 minutes, jusqu’à obtenir une crème très lisse et plus claire. Goûtez et rectifiez le sel si besoin.', photo: illus(['🧊', '🥣'], { bowl: true, table: 4 }) },
      { text: 'Étalez le houmous dans une assiette creuse en formant un creux au centre avec le dos d’une cuillère, puis versez-y l’huile d’olive. Servez avec du pain.', photo: illus(['🥣', '🫒'], { bowl: true, table: 4 }) },
    ],
  },
  {
    id: 'r-tarte-pommes', creator: 'c-lucas', title: 'Tarte fine aux pommes', category: 'Dessert', difficulty: 'Facile', servings: 6, prep: 15, cook: 30, time: 45,
    desc: 'Pâte feuilletée, pommes en lamelles très fines et beurre caramélisé : la tarte la plus simple et la plus élégante.',
    tags: ['pommes', 'goûter', 'automne'], created: '2026-11-08', likes: 1290,
    photo: illus(['🥧', '🍎'], { table: 0 }),
    sponsors: [{ id: 's-ferme', ing: 2, note: 'Un beurre doux qui caramélise joliment.' }],
    ingredients: [
      { name: 'Pâte feuilletée', qty: 1, unit: 'piece' },
      { name: 'Pommes golden', qty: 4, unit: 'piece' },
      { name: 'Beurre doux', qty: 40, unit: 'g' },
      { name: 'Sucre en poudre', qty: 3, unit: 'cas' },
    ],
    steps: [
      { text: 'Préchauffez le four à 200 °C. Déroulez la pâte feuilletée sur une plaque recouverte de papier cuisson et piquez-la partout avec une fourchette.', photo: illus(['🥐'], { table: 0 }) },
      { text: 'Épluchez les pommes, coupez-les en deux, retirez le cœur puis taillez des lamelles de 2 mm d’épaisseur avec un couteau bien aiguisé.', photo: illus(['🍎', '🔪'], { table: 0 }) },
      { text: 'Disposez les lamelles de pommes en rosace sur la pâte en les faisant se chevaucher, en laissant un bord libre de 1 cm tout autour.', photo: illus(['🍎', '🥧'], { table: 0 }) },
      { text: 'Faites fondre le beurre, badigeonnez-en les pommes au pinceau, saupoudrez de sucre et enfournez 30 minutes, jusqu’à ce que les bords soient bien dorés.', photo: illus(['🥧', '🔥'], { table: 0 }) },
    ],
  },
  {
    id: 'r-citronnade', creator: 'c-mei', title: 'Citronnade maison à la menthe', category: 'Boisson', difficulty: 'Facile', servings: 4, prep: 10, cook: 0, time: 10,
    desc: 'Une citronnade fraîche et peu sucrée, parfumée à la menthe. Se garde 2 jours au réfrigérateur.',
    tags: ['citron', 'été', 'sans cuisson'], created: '2026-11-05', likes: 512,
    photo: illus(['🍋', '🥤'], { table: 1 }),
    sponsors: [{ id: 's-sucre', ing: 2, note: 'Un sucre de canne qui se dissout vite.' }],
    ingredients: [
      { name: 'Citrons jaunes', qty: 4, unit: 'piece' },
      { name: 'Eau froide', qty: 1, unit: 'l' },
      { name: 'Sucre de canne', qty: 80, unit: 'g' },
      { name: 'Menthe fraîche', qty: 6, unit: 'brin' },
    ],
    steps: [
      { text: 'Roulez les citrons sur le plan de travail en appuyant avec la paume pour libérer le jus, puis coupez-les en deux et pressez-les : vous obtenez environ 200 ml de jus.', photo: illus(['🍋'], { table: 1 }) },
      { text: 'Versez le sucre de canne dans une carafe avec 200 ml d’eau froide et mélangez 1 minute jusqu’à ce que le sucre soit complètement dissous.', photo: illus(['🥤', '🍬'], { table: 1 }) },
      { text: 'Ajoutez le jus de citron, le reste de l’eau froide et les feuilles de menthe légèrement froissées entre les doigts. Mélangez et placez 1 heure au frais.', photo: illus(['🍋', '🌿'], { table: 1 }) },
    ],
  },
  {
    id: 'r-omelette', creator: 'c-amina', title: 'Omelette baveuse aux herbes', category: 'Petit-déjeuner', difficulty: 'Facile', servings: 1, prep: 4, cook: 4, time: 8,
    desc: 'L’omelette parfaite, dorée dehors et fondante dedans, prête en 8 minutes avec des herbes fraîches.',
    tags: ['œufs', 'rapide', 'végétarien'], created: '2026-11-16', likes: 233,
    photo: illus(['🍳', '🌿'], { pan: true, table: 2 }),
    ingredients: [
      { name: 'Œufs', qty: 3, unit: 'piece' },
      { name: 'Beurre doux', qty: 10, unit: 'g' },
      { name: 'Ciboulette', qty: 5, unit: 'brin' },
      { name: 'Sel fin', qty: 1, unit: 'pincee' },
    ],
    steps: [
      { text: 'Cassez les œufs dans un bol, ajoutez le sel fin et la ciboulette ciselée finement, puis battez 30 secondes à la fourchette sans faire mousser.', photo: illus(['🥚', '🌿'], { bowl: true, table: 2 }) },
      { text: 'Faites fondre le beurre dans une poêle de 20 cm à feu moyen. Quand il mousse sans brunir, versez les œufs battus d’un seul coup.', photo: illus(['🧈'], { pan: true, table: 2 }) },
      { text: 'Remuez doucement à la spatule pendant 1 minute en ramenant les bords vers le centre, puis laissez prendre 1 minute sans toucher : le dessus doit rester baveux.', photo: illus(['🍳'], { pan: true, table: 2 }) },
      { text: 'Pliez l’omelette en deux avec la spatule, faites-la glisser dans une assiette chaude et servez aussitôt, avec une tranche de pain grillé.', photo: illus(['🍳', '🍞'], { table: 2 }) },
    ],
  },
);

/** Avis d'exemple (les avis des comptes s'ajoutent par-dessus). */
export const SEED_REVIEWS = {
  'r-fondant': [
    { by: 'x1', name: 'Julie', rating: 5, text: 'Réussi du premier coup grâce aux 9 minutes exactes. Le cœur coule parfaitement !', at: '2026-11-15T19:20:00Z' },
    { by: 'x2', name: 'Karim', rating: 5, text: 'Les photos de chaque étape m’ont beaucoup aidé pour la texture des œufs.', at: '2026-11-16T12:05:00Z' },
    { by: 'x3', name: 'Inès', rating: 4, text: 'Très bon. Avec mon four, j’ai dû laisser 10 minutes.', at: '2026-11-16T21:40:00Z' },
  ],
  'r-crepes': [
    { by: 'x4', name: 'Thomas', rating: 5, text: 'Enfin une pâte sans grumeaux, la méthode du puits marche vraiment.', at: '2026-10-02T09:10:00Z' },
    { by: 'x5', name: 'Sofia', rating: 5, text: 'Les enfants ont adoré, j’ai doublé les quantités sans souci.', at: '2026-10-20T16:30:00Z' },
  ],
  'r-shakshuka': [
    { by: 'x6', name: 'Nadia', rating: 5, text: 'Simple et délicieux, j’ai ajouté de la feta à la fin.', at: '2026-11-11T20:00:00Z' },
    { by: 'x7', name: 'Paul', rating: 4, text: 'Très clair. Je mettrai moins de cumin la prochaine fois.', at: '2026-11-13T19:45:00Z' },
  ],
  'r-wok': [{ by: 'x8', name: 'Léa', rating: 5, text: 'Prêt en 20 minutes comme annoncé, parfait en semaine.', at: '2026-11-16T19:15:00Z' }],
  'r-houmous': [{ by: 'x9', name: 'Yanis', rating: 5, text: 'L’astuce des glaçons change tout, il est très crémeux.', at: '2026-11-14T18:00:00Z' }],
};
