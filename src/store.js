// Stockage local (V1 : tout reste dans le navigateur de l'appareil).
// Plus tard, ces fonctions appelleront un serveur : l'interface n'aura pas à changer.
import { CREATORS, RECIPES, SPONSORS, CAMPAIGNS, SEED_REVIEWS } from './data.js';
import { TOKENS } from './tokens.js';
import { slowHash } from './sha256.js';
import { t as tr } from './i18n.js';
import { putPhoto, loadPhotos, cleanPhotos, clearPhotos, src } from './photos.js';
import { fitsTaste } from './diet.js';
import { avatar } from './illus.js';
import { settings } from './settings.js';

export { src };
export { mediaStats } from './photos.js';

const KEY = 'doumouni.v2';
const OLD_KEY = 'recettes.v1';

/** Données d'une personne (compte, ou « invité » sans compte). */
const emptyUser = () => ({
  profile: null, // profil de créateur (null tant qu'on n'en a pas créé)
  favorites: [], follows: [], draft: null, subscriptions: [], donations: [],
  tokens: 0, tokenLog: [], unlocked: [], shopping: [],
  cooking: {}, // étapes faites par recette : { idRecette: [0, 1, …] }
  notes: {}, // note personnelle par recette : { idRecette: 'texte' } (visible seulement par soi)
  diet: [], // régimes choisis : ['vege', 'gluten', …]
  allergies: [], // allergènes à éviter : ['oeuf', 'coque', …]
  privacy: { private: false, reviews: 'all', messages: 'followers', mentions: 'all' }, // visibilité et interactions (réglages du compte)
  blocked: [], // créateurs bloqués
  history: [], // recettes vues récemment : [{ id, at }]
  reports: [], // problèmes signalés (envoyés plus tard au serveur)
  pantry: [], basics: true, // « Avec mes ingrédients » : ce que j'ai, et si sel / poivre / huile / eau comptent
});
const emptyDb = () => ({ v: 2, accounts: [], current: null, users: { guest: emptyUser() }, published: [], earnings: {}, reviews: {}, comments: {}, shares: {}, tips: {}, notifs: {}, messages: {}, votes: {}, promos: {} });

let db = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = { ...emptyDb(), ...JSON.parse(raw) };
      for (const id of Object.keys(d.users)) d.users[id] = { ...emptyUser(), ...d.users[id] };
      return d;
    }
    // Reprise de l'ancienne version : on garde les favoris de l'invité
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
    const d = emptyDb();
    if (old?.favorites) d.users.guest.favorites = old.favorites;
    return d;
  } catch {
    return emptyDb();
  }
}

/** Sauvegarde ; renvoie false si l'appareil est plein (photos trop lourdes). */
export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}
export function resetAll() {
  clearPhotos();
  localStorage.removeItem(KEY);
  localStorage.removeItem(OLD_KEY);
}

const user = () => db.users[db.current || 'guest'];

/** Toutes les photos encore utilisées (recettes publiées + brouillons). */
function photoRefs() {
  const refs = [];
  for (const r of db.published) refs.push(r.photo, r.video, ...r.steps.map((s) => s.photo));
  for (const u of Object.values(db.users)) if (u.draft) refs.push(u.draft.photo, u.draft.video, ...(u.draft.steps || []).map((s) => s.photo));
  for (const list of Object.values(db.cooked || {})) for (const c of list) refs.push(c.photo);
  return refs;
}
/** Au démarrage : photos prêtes à afficher, anciennes photos (data:) déplacées dans IndexedDB, photos orphelines supprimées. */
export async function initStore() {
  await loadPhotos();
  let moved = 0;
  const move = async (o, k) => { if (typeof o?.[k] === 'string' && o[k].startsWith('data:image/') && !o[k].startsWith('data:image/svg')) { o[k] = await putPhoto(o[k]); moved++; } };
  for (const r of db.published) { await move(r, 'photo'); for (const s of r.steps) await move(s, 'photo'); }
  for (const u of Object.values(db.users)) if (u.draft) { await move(u.draft, 'photo'); for (const s of u.draft.steps || []) await move(s, 'photo'); }
  if (moved) save();
  await cleanPhotos(photoRefs());
}
const tidy = () => setTimeout(() => cleanPhotos(photoRefs()), 0);
export const get = () => user();

// ---- Étapes faites (on reprend la recette là où on s'était arrêté) ----------
export const stepsDone = (rid) => user().cooking?.[rid] || [];
export function setStepDone(rid, i, on) {
  const u = user();
  u.cooking = u.cooking || {};
  const set = new Set(u.cooking[rid] || []);
  on ? set.add(i) : set.delete(i);
  if (set.size) u.cooking[rid] = [...set].sort((a, b) => a - b); else delete u.cooking[rid];
  save();
  return set.size;
}
export function resetSteps(rid) {
  const u = user();
  if (u.cooking) delete u.cooking[rid];
  save();
}

// ---- Note personnelle, régime, ingrédients de ma cuisine ---------------------
export const note = (rid) => user().notes?.[rid] || '';
export function setNote(rid, text) {
  const u = user();
  u.notes = u.notes || {};
  const t = (text || '').slice(0, 1000);
  if (t.trim()) u.notes[rid] = t; else delete u.notes[rid];
  return save();
}
export const diet = () => user().diet || [];
export function toggleDiet(id) {
  const u = user();
  const set = new Set(u.diet || []);
  set.has(id) ? set.delete(id) : set.add(id);
  u.diet = [...set];
  save();
  return u.diet;
}
export const allergies = () => user().allergies || [];
export function toggleAllergy(id) {
  const u = user();
  const set = new Set(u.allergies || []);
  set.has(id) ? set.delete(id) : set.add(id);
  u.allergies = [...set];
  save();
  return u.allergies;
}
/** Mes goûts : la recette convient-elle à mes régimes et à mes allergies ? (fil, recherche, « Avec mes ingrédients ») */
const ALCOHOL = /\b(vin|vins|biere|bieres|rhum|alcool|liqueur|cognac|whisky|vodka|champagne|calvados|porto|gin|tequila|kirsch|amaretto|cidre|wine|beer|rum|liquor)\b/;
/** La recette contient-elle de l'alcool ? (mode restreint) */
export const hasAlcohol = (r) => (r.ingredients || []).some((g) => ALCOHOL.test(norm(g.name || '')));
export const suits = (r) => fitsTaste(r, diet(), allergies()) && !(settings().restricted && hasAlcohol(r));
// Filtre des commentaires : mots blessants courants + mots choisis par l'utilisateur (jamais ses propres commentaires)
const OFFENSIVE = /\b(con|conne|connard|connasse|salope|pute|encule|enculee|merde|degueulasse|batard|abruti|idiot|idiote|debile|ta gueule|ferme la|fdp|ntm|stupid|shit|fuck|bitch|asshole|puta|mierda|idiota|estupido)\b/;
// Liens et mots d'arnaque ou pornographiques : refusés dans les commentaires et les messages (seuls les liens Doumouni passent)
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|ly|me|xyz|club|site|online|top|info|biz|co|fr|ca|ru|tk|gg|app|link|click)\b)/i;
const SCAM = /\b(porn|porno|xxx|sexe?|sexy|nude|nudes|onlyfans|escort|camgirl|bitcoin|crypto|forex|investis+ement|gagne[rz]? de l.?argent|argent facile|easy money|telegram|whatsapp|cash ?app|western union|moneygram|gift ?card|carte cadeau|loterie|lottery|you won|tu as gagne|click here|clique ici)\b/i;
/** Le texte contient-il un lien externe ou une arnaque ? Renvoie le message d'erreur, ou '' si tout va bien. */
export function unsafeText(text) {
  const t = norm(text || '');
  const noOwn = t.replace(/doumouni[a-z0-9./#-]*/g, '');
  if (LINK.test(noOwn)) return 'Les liens ne sont pas autorisés ici, pour éviter les arnaques. Partage plutôt une recette Doumouni.';
  if (SCAM.test(t)) return 'Ce message ressemble à une arnaque ou à un contenu interdit. Il n’a pas été envoyé.';
  return '';
}
export function commentHidden(c, r) {
  if (c && c.by !== db.current && unsafeText(c.text)) return true;
  if (!c || c.by === db.current) return false;
  if (r && restrictedBy(r.creator, c.by)) return true;
  if ((user().mentionsNo || []).includes(c.id)) return true;
  const txt = norm(c.text || '');
  if (settings().commentFilter && OFFENSIVE.test(txt)) return true;
  const words = (settings().muteWords || '').split(',').map((w) => norm(w.trim())).filter((w) => w.length > 1);
  return words.some((w) => txt.includes(w));
}
export const pantry = () => user().pantry || [];
export const pantryBasics = () => user().basics !== false;
export function setPantry(list, basics) {
  const u = user();
  u.pantry = [...new Set(list.map((x) => x.trim()).filter(Boolean))].slice(0, 40);
  if (basics !== undefined) u.basics = basics;
  save();
}

// ---- Visibilité, interactions, blocage, activité ------------------------------
// msgRequests : les messages des personnes que je ne suis pas arrivent dans « Demandes » ; showFollows : qui voit mes abonnés / abonnements
const PRIVACY0 = { private: false, reviews: 'all', messages: 'followers', mentions: 'all', publicFavs: true, msgRequests: true, showFollows: 'all', suggest: true, allowShare: true, hideCity: false, mentionApprove: false, showCooked: true };
// Restreindre : la personne ne le sait pas ; ses commentaires sous mes recettes ne sont visibles que par elle, ses messages arrivent dans « Demandes »
export const restrictedList = () => user().restricted || [];
export const isRestricted = (cid) => restrictedList().includes(cid);
export const restrictedBy = (owner, cid) => (db.users[owner]?.restricted || []).includes(cid);
export function toggleRestrict(cid) {
  const u = user();
  const set = new Set(u.restricted || []);
  if (set.has(cid)) set.delete(cid); else set.add(cid);
  u.restricted = [...set];
  save();
  return set.has(cid);
}
// Mentions à valider : l'@ ne devient un lien vers mon profil qu'après mon accord
export function mentionAllowed(uid, commentId) {
  if (!privacyOf(uid).mentionApprove) return true;
  return (db.users[uid]?.mentionsOk || []).includes(commentId);
}
export const mentionDecided = (commentId) => (user().mentionsOk || []).includes(commentId) || (user().mentionsNo || []).includes(commentId);
export function answerMention(commentId, ok) {
  const u = user();
  const k = ok ? 'mentionsOk' : 'mentionsNo';
  u[k] = [...new Set([...(u[k] || []), commentId])];
  save();
}
export const privacy = () => ({ ...PRIVACY0, ...(user().privacy || {}) });
export function setPrivacy(key, value) {
  const u = user();
  u.privacy = { ...privacy(), [key]: value };
  save();
}
/** Réglages de visibilité d'un créateur (compte de l'appareil) ; les créateurs d'exemple sont publics. */
export const privacyOf = (cid) => ({ ...PRIVACY0, ...(db.users[cid]?.privacy || {}) });
export const blocked = () => user().blocked || [];
export const isBlocked = (cid) => blocked().includes(cid);
export function toggleBlock(cid) {
  const u = user();
  const set = new Set(u.blocked || []);
  const on = !set.has(cid);
  on ? set.add(cid) : set.delete(cid);
  u.blocked = [...set];
  if (on) u.follows = u.follows.filter((c) => c !== cid); // bloquer = ne plus suivre
  save();
  return on;
}
/** Puis-je voir les recettes de ce créateur ? (pas bloqué ; compte privé : seulement ses followers) */
export function canSeeCreator(cid) {
  if (cid === db.current) return true;
  if (isBlocked(cid)) return false;
  return !privacyOf(cid).private || isFollowing(cid);
}
/** Recettes que je peux voir dans le fil, l'accueil et la recherche. */
const dishHidden = (r) => r.kind === 'dish' && !eateryOf(creator(r.creator));
export const visibleRecipes = () => recipes().filter((r) => canSeeCreator(r.creator) && !dishHidden(r));
/** Puis-je donner un avis sur cette recette ? (réglage « Qui peut donner un avis » de son créateur) */
export function canReview(r) {
  if (!loggedIn() || isMine(r)) return false;
  const who = privacyOf(r.creator).reviews;
  return who === 'all' || (who === 'followers' && isFollowing(r.creator));
}
export const history = () => (user().history || []).filter((h) => recipe(h.id));
/** Oublie les recettes vues il y a plus de N jours. */
export function pruneHistory(days = 30) {
  const u = user();
  const lim = Date.now() - days * 86400000;
  const before = (u.history || []).length;
  u.history = (u.history || []).filter((h) => new Date(h.at).getTime() >= lim);
  if (u.history.length !== before) save();
}
export function addHistory(id) {
  const u = user();
  u.history = [{ id, at: new Date().toISOString() }, ...(u.history || []).filter((h) => h.id !== id)].slice(0, 30);
  save();
}
export function clearHistory() { user().history = []; save(); }
/** Ton activité : chiffres simples pour « Compte et activité ». */
export function activity() {
  const u = user();
  const id = db.current;
  return {
    favorites: u.favorites.length,
    follows: u.follows.length,
    recipes: meId() ? recipesBy(meId()).length : 0,
    reviews: Object.values(db.reviews || {}).flat().filter((x) => x.by === id).length,
    tokensSpent: (u.tokenLog || []).filter((x) => x.delta < 0).reduce((n, x) => n - x.delta, 0),
    viewed: history().length,
  };
}
export function addReport(text, kind = 'bug') {
  const u = user();
  u.reports = [{ at: new Date().toISOString(), kind, text: (text || '').slice(0, 2000) }, ...(u.reports || [])].slice(0, 50);
  return save();
}
export const reports = () => user().reports || [];

/** Mes données (« Télécharger mes données ») : tout ce que l'appareil garde sur moi, sans l'empreinte du mot de passe. */
export function myData() {
  const id = db.current;
  const a = account();
  const u = JSON.parse(JSON.stringify(user()));
  delete u.draft; // brouillon en cours : références internes des photos, sans intérêt ici
  const mine = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, list]) => [k, (list || []).filter((x) => x.by === id)]).filter(([, l]) => l.length));
  return {
    app: 'Doumouni',
    exported: new Date().toISOString(),
    account: a ? { id: a.id, name: a.name, email: a.email, created: a.created } : null,
    ...u,
    recipes: id ? db.published.filter((r) => r.creator === id) : [],
    reviews: id ? mine(db.reviews) : {},
    comments: id ? mine(db.comments) : {},
    messages: id ? Object.fromEntries(Object.entries(db.messages || {}).filter(([k]) => k.split('|').includes(id))) : {},
    notifications: notifications(),
  };
}

// ---- Comptes -----------------------------------------------------------------
// Version de test : comptes gardés sur l'appareil, mot de passe jamais stocké en clair
// (empreinte PBKDF2 salée). Plus tard : vrais comptes sur un serveur.
export const account = () => db.accounts.find((a) => a.id === db.current) || null;
export const loggedIn = () => !!account();

// 'pbkdf2' (navigateur en https / localhost) ou 'sha' (secours en http sur le réseau local)
const ALGO = () => (globalThis.crypto?.subtle ? 'pbkdf2' : 'sha');
async function hashPw(pw, salt, algo = ALGO()) {
  if (algo === 'sha') return slowHash(pw, salt);
  if (!globalThis.crypto?.subtle) throw new Error('pbkdf2');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 120000 }, key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const cleanEmail = (e) => (e || '').trim().toLowerCase();
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(e));

/** Les favoris et les créateurs suivis en invité passent dans le compte. */
function mergeGuest(id) {
  const g = db.users.guest;
  const u = db.users[id];
  u.favorites = [...new Set([...u.favorites, ...g.favorites])];
  u.follows = [...new Set([...u.follows, ...g.follows])];
  // Listes de courses faites sans compte : elles rejoignent celles du compte
  const gl = listsOf(g).filter((l) => l.items.length || l.memo);
  if (gl.length) { const ul = listsOf(u); u.shopLists = [...gl, ...ul.filter((l) => l.items.length || l.memo || ul.length === 1 && !gl.length)]; if (!u.shopLists.length) u.shopLists = gl; u.shopListCur = gl[0].id; }
  db.users.guest = emptyUser();
}

/** Créer un compte. Renvoie { ok } ou { error }. */
// ---- Contrôle parental : le parent décide, avec son code, si l'enfant peut commenter et avoir des conversations ----
/** Empreinte d'un code à 4 chiffres (le code lui-même n'est jamais gardé). */
export const pinHash = (code) => [...new TextEncoder().encode('doumouni-pin:' + code)].reduce((h, b) => (Math.imul(h ^ b, 16777619) >>> 0), 2166136261).toString(36);
export const parental = () => ({ on: false, pin: '', comments: true, messages: true, ...(user().parental || {}) });
export const parentalAllows = (what) => { const p = parental(); return !p.on || p[what] !== false; };
export const parentalPinOk = (code) => parental().pin === pinHash(code);
export function setParental(patch) { const u = user(); u.parental = { ...parental(), ...patch }; save(); }
// ---- Limite d'essais : après 5 erreurs, on attend 30 s, puis 60 s, 120 s… (contre ceux qui essaient tous les codes) ----
const TRY_KEY = 'doumouni.tries';
const triesOf = (k) => { try { return JSON.parse(localStorage.getItem(TRY_KEY) || '{}')[k] || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
const saveTries = (k, v) => { try { const all = JSON.parse(localStorage.getItem(TRY_KEY) || '{}'); all[k] = v; localStorage.setItem(TRY_KEY, JSON.stringify(all)); } catch { /* */ } };
/** Secondes à attendre avant un nouvel essai (0 = on peut essayer) */
export const tryWait = (k) => Math.max(0, Math.ceil((triesOf(k).until - Date.now()) / 1000));
export function tryFail(k) {
  const t = triesOf(k);
  t.n += 1;
  if (t.n >= 5) t.until = Date.now() + 30000 * 2 ** Math.min(t.n - 5, 5);
  saveTries(k, t);
}
export const tryOk = (k) => saveTries(k, { n: 0, until: 0 });
/** Version des conditions et de la politique acceptées à l'inscription (preuve de consentement). */
export const TERMS_VERSION = '2026-12-08';
export async function signUp({ name, email, password, agegroup, parent, ppin, terms }) {
  email = cleanEmail(email);
  name = (name || '').trim();
  const child = agegroup === 'u13';
  if (!agegroup) return { error: 'Indique ton âge.' };
  if (child && !parent) return { error: 'Pour un enfant de moins de 13 ans, un parent ou tuteur doit donner son accord.' };
  if (child && !/^[0-9]{4}$/.test(ppin || '')) return { error: 'Le parent doit choisir un code à 4 chiffres pour le contrôle parental.' };
  if (!terms) return { error: 'Accepte les conditions d’utilisation et la politique de confidentialité pour continuer.' };
  if (name.length < 2) return { error: 'Écris ton prénom ou ton nom (2 lettres au moins).' };
  if (!validEmail(email)) return { error: 'Adresse e-mail invalide.' };
  if ((password || '').length < 8) return { error: 'Mot de passe trop court : 8 caractères au moins.' };
  if (db.accounts.some((a) => a.email === email)) return { error: 'Un compte existe déjà avec cette adresse. Connecte-toi.' };
  const id = 'a-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const salt = crypto.getRandomValues(new Uint32Array(2)).join('-');
  const algo = ALGO();
  db.accounts.push({ id, email, name, salt, algo, hash: await hashPw(password, salt, algo), created: new Date().toISOString(), consent: { at: new Date().toISOString(), version: TERMS_VERSION, age13: !child, parent: child } });
  db.users[id] = emptyUser();
  if (child) { db.users[id].parental = { on: true, pin: pinHash(ppin), comments: false, messages: false }; db.users[id].privacy = { ...PRIVACY0, private: true, messages: 'nobody' }; }
  db.users[id].tokens = TOKENS.welcomeBonus;
  if (TOKENS.welcomeBonus) db.users[id].tokenLog.unshift({ at: new Date().toISOString(), delta: TOKENS.welcomeBonus, label: 'Cadeau de bienvenue' });
  db.current = id;
  mergeGuest(id);
  save();
  return { ok: true };
}

export async function logIn({ email, password }) {
  if (tryWait('login')) return { error: `Trop d’essais. Réessaie dans ${tryWait('login')} secondes.` };
  const a = db.accounts.find((x) => x.email === cleanEmail(email));
  let ok = false;
  try { ok = !!a && (await hashPw(password || '', a.salt, a.algo || 'pbkdf2')) === a.hash; } catch { return { error: 'Ce compte a été créé depuis une autre adresse de l’application : connecte-toi depuis celle-ci.' }; }
  if (!ok) { tryFail('login'); return { error: 'E-mail ou mot de passe incorrect.' }; }
  tryOk('login');
  db.current = a.id;
  mergeGuest(a.id);
  save();
  return { ok: true };
}

/** Changer de mot de passe : il faut l'ancien. Même empreinte salée que l'inscription. */
/** Le mot de passe du compte connecté est-il correct ? */
export async function verifyPassword(pw) {
  const a = account();
  if (!a) return false;
  try { return (await hashPw(pw || '', a.salt, a.algo || 'pbkdf2')) === a.hash; } catch { return false; }
}
export async function changePassword(oldPw, newPw) {
  const a = account();
  if (!a) return { error: 'Connecte-toi d’abord.' };
  let ok = false;
  try { ok = (await hashPw(oldPw || '', a.salt, a.algo || 'pbkdf2')) === a.hash; } catch { ok = false; }
  if (!ok) return { error: 'Ancien mot de passe incorrect.' };
  if ((newPw || '').length < 8) return { error: 'Mot de passe trop court : 8 caractères au moins.' };
  a.salt = crypto.getRandomValues(new Uint32Array(2)).join('-');
  a.algo = ALGO();
  a.hash = await hashPw(newPw, a.salt, a.algo);
  save();
  return { ok: true };
}

/** Supprimer mon compte : ses données, ses recettes publiées, ses avis et ses gains disparaissent de l'appareil. */
export function deleteAccount() {
  const id = db.current;
  if (!id) return false;
  db.published = db.published.filter((r) => r.creator !== id);
  for (const rid of Object.keys(db.reviews || {})) db.reviews[rid] = db.reviews[rid].filter((x) => x.by !== id);
  for (const rid of Object.keys(db.comments || {})) db.comments[rid] = db.comments[rid].filter((x) => x.by !== id);
  if (db.notifs) delete db.notifs[id];
  for (const k of Object.keys(db.messages || {})) if (k.split('|').includes(id)) delete db.messages[k];
  delete db.earnings[id];
  for (const u of Object.values(db.users)) u.follows = (u.follows || []).filter((c) => c !== id);
  delete db.users[id];
  db.accounts = db.accounts.filter((a) => a.id !== id);
  db.current = null;
  save();
  tidy(); // photos et vidéos de ses recettes
  return true;
}

export function logOut() {
  db.current = null;
  save();
}

// ---- Créateurs -------------------------------------------------------------
/** Identifiant de créateur de la personne connectée (si elle a un profil de créateur). */
export const meId = () => (db.current && user().profile ? db.current : null);
export const isMine = (r) => !!r && !!meId() && r.creator === meId();

function accountCreators() {
  return db.accounts.filter((a) => db.users[a.id]?.profile).map((a) => ({ ...db.users[a.id].profile, id: a.id }));
}
export const creators = () => [...CREATORS, ...accountCreators()];
export const creator = (id) => creators().find((c) => c.id === id);
/** Restaurants et fast-foods (regroupés sous « Restos » dans le fil). */
export const EATERIES = {
  restaurant: { id: 'restaurant', icon: '🍴', label: 'Restaurant', dish: 'Plat du restaurant' },
  fastfood: { id: 'fastfood', icon: '🍔', label: 'Fast-food', dish: 'Plat du fast-food' },
  // Petits cuisiniers qui vendent leurs plats faits maison : Doumouni sert seulement de vitrine (aucune transaction)
  homecook: { id: 'homecook', icon: '🏠', label: 'Cuisine maison', dish: 'Plat fait maison' },
};
export const eateryOf = (c) => EATERIES[c?.kind] || null;
/** Monnaie des prix d'un vendeur (euro par défaut) */
export const currencyOf = (r) => creator(r?.creator)?.currency || 'EUR';
/** La publication vient-elle d'un resto (restaurant ou fast-food) ? */
export const fromEatery = (r) => !!eateryOf(creator(r.creator));

// ---- Changer de type de profil : une fois tous les 7 jours (évite les faux restaurants), conditions vérifiées dans le formulaire ----
export const KIND_WAIT_DAYS = 7;
/** Jours restants avant de pouvoir changer de type (0 = possible maintenant). */
export function kindChangeWait() {
  const at = user().profile?.kindChangedAt;
  if (!at) return 0;
  const left = KIND_WAIT_DAYS - Math.floor((Date.now() - new Date(at).getTime()) / 86400000);
  return Math.max(0, left);
}
/** Plats sans recette publiés (masqués si on quitte Restaurant / Cuisine maison). */
export const myDishCount = () => recipes().filter((r) => r.creator === db.current && r.kind === 'dish').length;
export function setProfile(profile) {
  if (!db.current) return false;
  const u = user();
  const oldKind = u.profile?.kind || 'cook';
  if (u.profile && profile.kind && (profile.kind || 'cook') !== oldKind) profile = { ...profile, kindChangedAt: new Date().toISOString() };
  u.profile = { support: { donations: true, plans: { day: 0.99, month: 2.99, year: 24.99 } }, joined: new Date().toISOString().slice(0, 10), ...u.profile, ...profile };
  return save();
}

// ---- Suivre des créateurs ----------------------------------------------------
export const isFollowing = (cid) => user().follows.includes(cid);
/** Suivre / ne plus suivre. Compte privé : une demande est envoyée (renvoie 'requested'), à accepter par la personne. */
export function toggleFollow(cid) {
  const u = user();
  const target = db.users[cid];
  if (!isFollowing(cid) && target && cid !== db.current && privacyOf(cid).private) {
    const reqs = new Set(target.followReqs || []);
    if (reqs.has(db.current)) { reqs.delete(db.current); target.followReqs = [...reqs]; save(); return false; } // demande annulée
    reqs.add(db.current);
    target.followReqs = [...reqs];
    notify(cid, 'freq', {});
    save();
    return 'requested';
  }
  const on = !isFollowing(cid);
  u.follows = on ? [...u.follows, cid] : u.follows.filter((x) => x !== cid);
  if (on) notify(cid, 'follow', {});
  save();
  return on;
}
/** Une personne : créateur (avec page) ou simple compte de l'appareil (sans page). */
export const personOf = (id) => creator(id) || (db.accounts.find((a) => a.id === id) ? { id, name: db.accounts.find((a) => a.id === id).name, avatar: null, noPage: true } : null);
/** Ai-je une demande d'abonnement en attente chez ce compte ? */
export const followRequested = (cid) => !!db.users[cid]?.followReqs?.includes(db.current);
/** Demandes d'abonnement reçues (compte privé) : [{ id, name, avatar }] */
export const followRequests = () => (user().followReqs || []).map((id) => creator(id) || { id, name: db.accounts.find((a) => a.id === id)?.name || 'Compte', avatar: null, noPage: true });
export function answerFollow(id, accept) {
  const u = user();
  u.followReqs = (u.followReqs || []).filter((x) => x !== id);
  if (accept && db.users[id]) {
    db.users[id].follows = [...new Set([...(db.users[id].follows || []), db.current])];
    notify(id, 'faccept', {});
  }
  save();
}
/** Puis-je voir les abonnés / abonnements de ce compte ? */
export function canSeeFollows(cid) {
  if (cid === db.current) return true;
  const w = privacyOf(cid).showFollows;
  return w === 'all' || (w === 'followers' && isFollowing(cid));
}
/** Une conversation est-elle une « demande » ? (je ne suis pas la personne et je ne lui ai jamais écrit) */
export function isMsgRequest(cid) {
  if (isRestricted(cid)) return true;
  if (!privacy().msgRequests || isFollowing(cid)) return false;
  return !(db.messages?.[convKey(db.current, cid)] || []).some((m) => m.from === db.current);
}
/** Personnes que suit un créateur (comptes de l'appareil). */
export const followingOf = (cid) => (db.users[cid]?.follows || []).map(creator).filter(Boolean);
/** Qui suit ce compte : [{ id, name, avatar }] (les comptes de cet appareil, plus tard le serveur). */
export const followersOf = (cid) => Object.entries(db.users)
  .filter(([id, u]) => id !== 'guest' && id !== cid && (u.follows || []).includes(cid))
  .map(([id]) => creator(id) || { id, name: db.accounts.find((a) => a.id === id)?.name || 'Compte', avatar: null, noPage: true });
/** Les comptes que je suis : [{ id, name, avatar }] (créateurs, ou simples comptes sans page). */
export const followingList = () => (user().follows || []).map((id) => creator(id) || { id, name: db.accounts.find((a) => a.id === id)?.name || 'Compte', avatar: null, noPage: true });
export const followers = (cid) => Object.values(db.users).filter((u) => u.follows.includes(cid)).length;

// ---- Recettes --------------------------------------------------------------
export const recipes = () => [...db.published, ...RECIPES];
export const recipe = (id) => recipes().find((r) => r.id === id);
export const recipesBy = (cid) => recipes().filter((r) => r.creator === cid);

export function publish(r) {
  if (!meId()) return null;
  const rec = { ...r, id: 'u-' + Date.now().toString(36), creator: meId(), created: new Date().toISOString().slice(0, 10), likes: 0 };
  db.published.unshift(rec);
  for (const [id, u2] of Object.entries(db.users)) if (id !== meId() && u2.follows?.includes(meId())) notify(id, 'recipe', { rid: rec.id, text: rec.title });
  const u = user();
  const prevDraft = u.draft;
  u.draft = null;
  if (!save()) {
    db.published.shift();
    u.draft = prevDraft;
    return null;
  }
  return rec;
}

/** Modifier une de ses recettes (mêmes règles qu'à la publication). */
export function updateRecipe(id, data) {
  const i = db.published.findIndex((r) => r.id === id);
  if (i < 0 || !isMine(db.published[i])) return null;
  const prev = db.published[i];
  db.published[i] = { ...prev, ...data, id, creator: prev.creator, created: prev.created, likes: prev.likes, updated: new Date().toISOString().slice(0, 10) };
  if (!save()) { db.published[i] = prev; return null; }
  return db.published[i];
}

export function deleteMine(id) {
  if (!isMine(recipe(id))) return;
  db.published = db.published.filter((r) => r.id !== id);
  for (const u of Object.values(db.users)) u.favorites = u.favorites.filter((f) => f !== id);
  save();
  tidy();
}

export function saveDraft(d) {
  user().draft = d;
  return save();
}

// ---- Ingrédients sponsorisés -------------------------------------------------
// Une marque n'apparaît que si sa campagne est payée et en cours (CAMPAIGNS).
export const isPaying = (id) => {
  const c = CAMPAIGNS[id];
  return !!c && new Date(c.paidUntil + 'T23:59:59') >= new Date();
};
/** Marque visible (campagne payée), sinon null. */
export const sponsor = (id) => (isPaying(id) ? SPONSORS.find((s) => s.id === id) : null);
export const campaign = (id) => (isPaying(id) ? CAMPAIGNS[id] : null);
export const payingBrands = () => SPONSORS.filter((s) => isPaying(s.id));
export const MAX_SPONSORS = 3;
/** Liste des ingrédients sponsorisés d'une recette (accepte l'ancien format `sponsor`). */
export const sponsorsOf = (r) => (r.sponsors || (r.sponsor ? [r.sponsor] : [])).filter((s) => sponsor(s.id));
/** Marque qui sponsorise l'ingrédient n° i, ou null. */
export function sponsorFor(r, i) {
  const s = sponsorsOf(r).find((x) => x.ing === i);
  return s ? { ...sponsor(s.id), note: s.note } : null;
}
/** Marques partenaires qui correspondent à un nom d'ingrédient. */
export function brandsFor(name) {
  const n = norm(name);
  if (!n) return [];
  return payingBrands().filter((s) => s.matches.some((m) => n.includes(norm(m))));
}

// ---- Favoris ---------------------------------------------------------------
export const isFav = (id) => user().favorites.includes(id);
export function toggleFav(id) {
  const u = user();
  u.favorites = isFav(id) ? u.favorites.filter((f) => f !== id) : [id, ...u.favorites];
  save();
  return isFav(id);
}
export const favorites = () => user().favorites.map(recipe).filter(Boolean);
/** Favoris d'un compte de l'appareil (profil public, s'il les montre). */
export const favoritesOf = (cid) => (db.users[cid]?.favorites || []).map(recipe).filter((r) => r && canSeeCreator(r.creator));

// ---- Soutien (maquette : aucun paiement réel) -------------------------------
const PLAN_DAYS = { day: 1, month: 30, year: 365 };
export function subscription(cid) {
  const s = user().subscriptions.find((x) => x.creator === cid);
  return s && new Date(s.until) > new Date() ? s : null;
}
export function simulateSubscribe(cid, plan) {
  const u = user();
  const until = new Date(Date.now() + PLAN_DAYS[plan] * 864e5).toISOString();
  u.subscriptions = [...u.subscriptions.filter((x) => x.creator !== cid), { creator: cid, plan, until, simulated: true }];
  notify(cid, 'fan', {});
  save();
}
export function cancelSubscription(cid) {
  const u = user();
  u.subscriptions = u.subscriptions.filter((x) => x.creator !== cid);
  save();
}
export function simulateDonation(cid, amount) {
  user().donations.unshift({ creator: cid, amount, at: new Date().toISOString(), simulated: true });
  save();
}

// ---- Jetons --------------------------------------------------------------------
export const tokens = () => user().tokens;
export const tokenLog = () => user().tokenLog;
const logTok = (delta, label) => user().tokenLog.unshift({ at: new Date().toISOString(), delta, label });

/** Achat simulé d'un pack (aucun paiement réel). */
export function buyTokens(pack) {
  if (!loggedIn()) return false;
  const n = pack.tokens + (pack.bonus || 0);
  user().tokens += n;
  logTok(n, `Achat du pack ${pack.tokens} jetons (simulation)`);
  return save();
}
/** Offrir des jetons à un créateur. */
export function giveTokens(cid, n, msg = '') {
  const u = user();
  if (!loggedIn() || u.tokens < n || n <= 0) return false;
  u.tokens -= n;
  db.earnings[cid] = (db.earnings[cid] || 0) + n;
  logTok(-n, `Offert à ${creator(cid)?.name || 'un créateur'}`);
  db.tips = db.tips || {};
  notify(cid, 'tip', { n, text: (msg || '').trim().slice(0, 140) });
  db.tips[cid] = [{ by: db.current, name: u.profile?.name || account().name, n, msg: (msg || '').trim().slice(0, 140), at: new Date().toISOString() }, ...(db.tips[cid] || [])].slice(0, 30);
  return save();
}
/** Débloquer une recette « Fans uniquement » avec des jetons. */
export function unlockWithTokens(rid) {
  const r = recipe(rid);
  const u = user();
  if (!r || !loggedIn() || u.tokens < TOKENS.unlockCost) return false;
  u.tokens -= TOKENS.unlockCost;
  u.unlocked.push(rid);
  db.earnings[r.creator] = (db.earnings[r.creator] || 0) + TOKENS.unlockCost;
  logTok(-TOKENS.unlockCost, `Recette débloquée : ${r.title}`);
  return save();
}
/** Jetons reçus par un créateur. */
export const earnings = (cid) => db.earnings[cid] || 0;

/** Au lancement, toutes les recettes sont gratuites : les jetons servent seulement à soutenir les créateurs. */
export const canRead = () => true;

// ---- Avis (note + commentaire) -------------------------------------------------
export function reviews(rid) {
  return [...(db.reviews?.[rid] || []), ...(SEED_REVIEWS[rid] || [])].sort((a, b) => b.at.localeCompare(a.at));
}
export function rating(rid) {
  const list = reviews(rid);
  return list.length ? { avg: list.reduce((n, x) => n + x.rating, 0) / list.length, n: list.length } : null;
}
export const myReview = (rid) => (db.reviews?.[rid] || []).find((x) => x.by === db.current) || null;
/** Donner son avis (un par compte et par recette ; le refaire le remplace). */
export function addReview(rid, ratingVal, text) {
  if (!loggedIn() || !(ratingVal >= 1 && ratingVal <= 5)) return false;
  db.reviews = db.reviews || {};
  const list = (db.reviews[rid] || []).filter((x) => x.by !== db.current);
  const name = user().profile?.name || account().name;
  list.push({ by: db.current, name, rating: ratingVal, text: (text || '').trim().slice(0, 500), at: new Date().toISOString() });
  db.reviews[rid] = list;
  return save();
}
// ---- Commentaires (fil et fiches), partages, soutiens --------------------------
const uid = () => db.current || 'guest';
/** Commentaires d'une recette (les plus récents d'abord). Les avis notés sont mêlés à la liste, avec leurs étoiles. */
export function comments(rid) {
  const mine = (db.comments?.[rid] || []).map((c) => ({ ...c, kind: 'comment' }));
  const revs = reviews(rid).filter((x) => x.text).map((x, i) => ({ id: 'rv' + i + x.by, by: x.by, name: x.name, text: x.text, at: x.at, rating: x.rating, likes: [], kind: 'review' }));
  return [...mine, ...revs].sort((a, b) => b.at.localeCompare(a.at));
}
export const commentCount = (rid) => comments(rid).length;

// ---- « J'ai cuisiné cette recette ! » : photo + petit mot, visibles par tous sous la recette ; carnet personnel ----
export const cookedOf = (rid) => (db.cooked?.[rid] || []).filter((c) => !isBlocked(c.by));
export const hasCooked = (rid) => (user().cookedLog || []).some((x) => x.rid === rid);
export function addCooked(rid, photo, text) {
  if (!loggedIn()) return null;
  const t = (text || '').trim().slice(0, 200);
  if (t && unsafeText(t)) return null;
  db.cooked = db.cooked || {};
  const c = { id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), by: db.current, name: user().profile?.name || account().name, photo: photo || '', text: t, at: new Date().toISOString() };
  db.cooked[rid] = [c, ...(db.cooked[rid] || []).filter((x) => x.by !== db.current)];
  const u = user();
  u.cookedLog = [{ rid, at: c.at }, ...(u.cookedLog || []).filter((x) => x.rid !== rid)].slice(0, 500);
  const r = recipe(rid);
  if (r) notify(r.creator, 'cooked', { rid, text: t });
  save();
  tidy();
  return c;
}
export function removeCooked(rid) {
  if (db.cooked?.[rid]) db.cooked[rid] = db.cooked[rid].filter((x) => x.by !== db.current);
  const u = user();
  u.cookedLog = (u.cookedLog || []).filter((x) => x.rid !== rid);
  save();
  tidy();
}
/** Carnet : recettes cuisinées par un compte (les plus récentes d'abord). */
export const cookedLog = (uid = db.current) => (db.users[uid]?.cookedLog || []).filter((x) => recipe(x.rid));
export function addComment(rid, text, replyTo = null) {
  const t = (text || '').trim().slice(0, 500);
  if (!t || !loggedIn() || unsafeText(t) || !parentalAllows('comments')) return null;
  db.comments = db.comments || {};
  const parent = replyTo ? (db.comments[rid] || []).find((x) => x.id === replyTo) : null;
  const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), by: db.current, name: user().profile?.name || account().name, text: t, at: new Date().toISOString(), likes: [], ...(parent ? { replyTo: parent.id } : {}) };
  db.comments[rid] = [c, ...(db.comments[rid] || [])];
  const r = recipe(rid);
  const told = new Set([db.current]);
  if (parent && !told.has(parent.by)) { notify(parent.by, 'reply', { rid, text: t }); told.add(parent.by); }
  for (const id of mentionsIn(t)) if (!told.has(id) && privacyOf(id).mentions !== 'nobody' && (privacyOf(id).mentions === 'all' || isFollowing(id))) { notify(id, 'mention', { rid, text: t, cid: c.id }); told.add(id); }
  if (r && !told.has(r.creator)) notify(r.creator, 'comment', { rid, text: t });
  return save() ? c : null;
}
/** Comptes de l'appareil mentionnés par « @pseudo » dans un texte. */
export function mentionsIn(text) {
  const handles = [...(text || '').matchAll(/@([\w.]+)/g)].map((m) => '@' + m[1].toLowerCase());
  return db.accounts.filter((a) => handles.includes((db.users[a.id]?.profile?.handle || '').toLowerCase())).map((a) => a.id);
}
/** Créateur correspondant à un « @pseudo » (pour faire un lien). */
export const creatorByHandle = (h) => creators().find((c) => (c.handle || '').toLowerCase() === h.toLowerCase()) || null;
export function deleteComment(rid, id) {
  if (!db.comments?.[rid]) return;
  db.comments[rid] = db.comments[rid].filter((c) => !(c.id === id && c.by === db.current));
  save();
}
export function toggleCommentLike(rid, id) {
  const c = (db.comments?.[rid] || []).find((x) => x.id === id);
  if (!c) return false;
  const me = uid();
  const on = !c.likes.includes(me);
  c.likes = on ? [...c.likes, me] : c.likes.filter((x) => x !== me);
  save();
  return on;
}
// ---- Notifications --------------------------------------------------------------
// types : follow, recipe, comment, reply, mention, tip, fan, message
function notify(to, type, data) {
  if (!to || to === db.current || !db.users[to]) return; // seulement les comptes de cet appareil (plus tard : le serveur)
  db.notifs = db.notifs || {};
  const from = db.current;
  const n = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, from, fromName: user().profile?.name || account()?.name || '', at: new Date().toISOString(), read: false, ...data };
  db.notifs[to] = [n, ...(db.notifs[to] || [])].slice(0, 100);
}
export const notifications = () => (db.current ? db.notifs?.[db.current] || [] : []);
export const unreadCount = () => notifications().filter((n) => !n.read).length;
export function markAllRead(pred = () => true) { notifications().forEach((n) => { if (pred(n)) n.read = true; }); save(); }
export function clearNotifications() { if (db.current && db.notifs) { db.notifs[db.current] = []; save(); } }

// ---- Messages privés --------------------------------------------------------------
const convKey = (a, b) => [a, b].sort().join('|');
/** Puis-je écrire à ce créateur ? (son réglage « Qui peut m'envoyer un message ») */
export function canMessage(cid) {
  if (!loggedIn() || cid === db.current) return false;
  if (!parentalAllows('messages')) return false;
  if ((db.messages?.[convKey(db.current, cid)] || []).some((m) => m.from === cid)) return true; // on peut toujours répondre à qui nous a écrit
  const who = privacyOf(cid).messages;
  return who === 'all' || (who === 'followers' && isFollowing(cid));
}
export const thread = (cid) => (db.current ? db.messages?.[convKey(db.current, cid)] || [] : []);
export function sendMessage(cid, text) {
  const t = (text || '').trim().slice(0, 1000);
  if (!t || !canMessage(cid) || unsafeText(t)) return false;
  db.messages = db.messages || {};
  const k = convKey(db.current, cid);
  db.messages[k] = [...(db.messages[k] || []), { from: db.current, text: t, at: new Date().toISOString() }];
  notify(cid, 'message', { text: t.slice(0, 80) });
  return save();
}
/** Mes conversations, la plus récente d'abord : [{ cid, last, unread }] */
export function conversations() {
  if (!db.current) return [];
  const me = db.current;
  return Object.entries(db.messages || {}).filter(([k]) => k.split('|').includes(me)).map(([k, msgs]) => {
    const cid = k.split('|').find((x) => x !== me) || me;
    return { cid, last: msgs[msgs.length - 1] };
  }).filter((c) => c.last).sort((a, b) => b.last.at.localeCompare(a.last.at));
}

// ---- Défi de la semaine : participations et votes ---------------------------------
export function challengeEntries(ch) {
  return visibleRecipes().filter((r) => r.challenge === ch.week || (!r.challenge && ch.match(r)));
}
export const myVote = (week) => db.votes?.[week]?.[uid()] || null;
export function vote(week, rid) {
  if (!loggedIn()) return false;
  db.votes = db.votes || {};
  db.votes[week] = { ...(db.votes[week] || {}), [db.current]: rid };
  return save();
}
export const votesFor = (week, rid) => Object.values(db.votes?.[week] || {}).filter((x) => x === rid).length;

// ---- Mise en avant payante d'un plat (simulée, payée en jetons) -------------------
export const PROMO = { days: 7, cost: 50 };
export const promotedUntil = (rid) => db.promos?.[rid] || null;
export const isPromoted = (rid) => !!promotedUntil(rid) && new Date(promotedUntil(rid)) > new Date();
export function promote(rid) {
  const r = recipe(rid);
  const u = user();
  if (!r || !isMine(r) || u.tokens < PROMO.cost) return false;
  u.tokens -= PROMO.cost;
  logTok(-PROMO.cost, `Mise en avant : ${r.title}`);
  db.promos = db.promos || {};
  db.promos[rid] = new Date(Date.now() + PROMO.days * 864e5).toISOString();
  return save();
}
/** Plats mis en avant en ce moment (visibles par moi). */
export const promotedRecipes = () => visibleRecipes().filter((r) => isPromoted(r.id));

export const shareCount = (rid) => db.shares?.[rid] || 0;
export function addShare(rid) { db.shares = db.shares || {}; db.shares[rid] = (db.shares[rid] || 0) + 1; save(); }
/** Derniers soutiens (jetons offerts) reçus par un créateur. */
export const tipsOf = (cid) => db.tips?.[cid] || [];

export function deleteReview(rid) {
  if (!db.reviews?.[rid]) return;
  db.reviews[rid] = db.reviews[rid].filter((x) => x.by !== db.current);
  save();
}

// ---- Listes de courses ------------------------------------------------------------
// Plusieurs listes : [{ id, name, created, items: [{ key, name, qty, unit, rid, done, at }], memo }]
// (quantités déjà ajustées au nombre de personnes). Les fonctions ci-dessous agissent sur la liste ouverte.
const newListId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/** Les listes d'un utilisateur (l'ancienne liste unique devient la première). */
function listsOf(u) {
  if (!u.shopLists?.length) {
    u.shopLists = [{ id: newListId(), name: '', created: new Date().toISOString(), items: u.shopping || [], memo: u.shopMemo || '' }];
    u.shopListCur = u.shopLists[0].id;
  }
  delete u.shopping; delete u.shopMemo;
  return u.shopLists;
}
function curList() {
  const u = user();
  const ls = listsOf(u);
  return ls.find((l) => l.id === u.shopListCur) || ls[0];
}
/** Toutes mes listes (la plus récente d'abord) : [{ id, name, created, left, total, cur }] */
export const shopLists = () => {
  const cur = curList().id;
  return listsOf(user()).map((l) => ({ id: l.id, name: l.name, created: l.created, total: l.items.length, left: l.items.filter((x) => !x.done).length, recipes: new Set(l.items.filter((x) => x.rid !== 'note').map((x) => x.rid)).size, cur: l.id === cur }));
};
export const curShopList = () => { const l = curList(); return { id: l.id, name: l.name, created: l.created }; };
export function openShopList(id) { const u = user(); if (listsOf(u).some((l) => l.id === id)) { u.shopListCur = id; save(); } }
export function newShopList(name = '') {
  const u = user();
  const l = { id: newListId(), name: (name || '').trim().slice(0, 60), created: new Date().toISOString(), items: [], memo: '' };
  u.shopLists = [l, ...listsOf(u)].slice(0, 30);
  u.shopListCur = l.id;
  save();
  return l.id;
}
export function renameShopList(id, name) { const l = listsOf(user()).find((x) => x.id === id); if (l) { l.name = (name || '').trim().slice(0, 60); save(); } }
/** Supprimer une liste (s'il n'en reste qu'une, elle est simplement vidée). */
export function deleteShopList(id) {
  const u = user();
  const ls = listsOf(u);
  if (ls.length <= 1) { ls[0].items = []; ls[0].memo = ''; ls[0].name = ''; save(); return; }
  u.shopLists = ls.filter((l) => l.id !== id);
  if (u.shopListCur === id) u.shopListCur = u.shopLists[0].id;
  save();
}

export const shopping = () => curList().items;
const setItems = (items) => { curList().items = items; };
// Mesures de cuisine qui n'ont pas de sens en magasin : on note le produit, sans quantité
const KITCHEN_ONLY = new Set(['cas', 'cac', 'pincee', 'feuille', 'brin', 'gousse']);
export function addToShopping(r, servings, only = null) {
  const items = shopping().filter((x) => x.rid !== r.id);
  const k = servings / r.servings;
  const at = new Date().toISOString();
  let n = 0;
  r.ingredients.forEach((ing, i) => {
    if (only && !only.includes(i)) return;
    const kitchen = KITCHEN_ONLY.has(ing.unit);
    items.push({ key: `${r.id}:${i}`, name: ing.name, qty: kitchen ? null : ing.qty * k, unit: kitchen ? '' : ing.unit, rid: r.id, done: false, at });
    n++;
  });
  setItems(items);
  save();
  return n;
}
/** Un seul ingrédient d'une recette (celui qu'on n'a pas) : ajouté à la liste ouverte, ou retiré s'il y est déjà. Renvoie true si ajouté. */
export function toggleIngredientShop(r, i, servings) {
  const key = `${r.id}:${i}`;
  const items = shopping();
  if (items.some((x) => x.key === key)) { setItems(items.filter((x) => x.key !== key)); save(); return false; }
  const ing = r.ingredients[i];
  const kitchen = KITCHEN_ONLY.has(ing.unit);
  items.push({ key, name: ing.name, qty: kitchen ? null : ing.qty * (servings / r.servings), unit: kitchen ? '' : ing.unit, rid: r.id, done: false, at: new Date().toISOString() });
  save();
  return true;
}
export const inShopping = (key) => shopping().some((x) => x.key === key);
export function toggleShop(key) {
  const it = shopping().find((x) => x.key === key);
  if (it) { it.done = !it.done; save(); }
}
export function clearShopping(onlyDone) {
  setItems(onlyDone ? shopping().filter((x) => !x.done) : []);
  save();
}
export function removeShopRecipe(rid) {
  setItems(shopping().filter((x) => x.rid !== rid));
  save();
}
// Articles ajoutés à la main (rid « note ») : quantité et unité facultatives.
export function addShopNote(name, qty, unit) {
  const n = (name || '').trim().slice(0, 80);
  if (!n) return false;
  const q = KITCHEN_ONLY.has(unit) ? 0 : Number(String(qty || '').replace(',', '.'));
  const u = user();
  u.shopRecent = [n, ...(u.shopRecent || []).filter((x) => norm(x) !== norm(n))].slice(0, 16); // articles récents (suggestions)
  setItems([{ key: 'note:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: n, qty: q > 0 ? Math.min(q, 99999) : null, unit: q > 0 ? unit || '' : '', rid: 'note', done: false, at: new Date().toISOString() }, ...shopping()]);
  return save();
}
export function setShopQty(key, qty) {
  const it = shopping().find((x) => x.key === key);
  if (!it) return;
  it.qty = qty > 0 ? Math.round(qty * 100) / 100 : null;
  if (!it.qty) it.unit = '';
  save();
}
/** Modifier un article : nom, quantité, unité. */
export function updateShopItem(key, { name, qty, unit }) {
  const it = shopping().find((x) => x.key === key);
  if (!it) return false;
  const n = (name || '').trim().slice(0, 80);
  if (n) it.name = n;
  const q = Number(String(qty ?? '').replace(',', '.'));
  it.qty = q > 0 ? Math.min(Math.round(q * 100) / 100, 99999) : null;
  it.unit = it.qty ? unit || '' : '';
  return save();
}
export function removeShopItem(key) { setItems(shopping().filter((x) => x.key !== key)); save(); }
/** Articles récents (suggestions), communs à toutes les listes. */
export const shopRecent = () => user().shopRecent || [];
/** Mes produits : ceux que j'ai créés parce qu'ils n'étaient pas dans le catalogue. */
export const shopProducts = () => user().shopProducts || [];
export function addShopProduct(name, unit = '') {
  const n = (name || '').trim().slice(0, 80);
  if (!n) return false;
  const u = user();
  u.shopProducts = [{ name: n, unit }, ...shopProducts().filter((p) => norm(p.name) !== norm(n))].slice(0, 100);
  return save();
}
export function removeShopProduct(name) { const u = user(); u.shopProducts = shopProducts().filter((p) => norm(p.name) !== norm(name)); save(); }
/** Bloc-notes de la liste ouverte. */
export const shopMemo = () => curList().memo || '';
export function setShopMemo(text) { curList().memo = (text || '').slice(0, 3000); save(); }

// ---- Recherche -------------------------------------------------------------
export const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe');

/**
 * Recherche par nom de plat, ingrédient, mot-clé ou créateur.
 * filters : { category, maxTime, difficulty, diets: ['vege', …], allergies: ['oeuf', …] }
 */
// Recherche tolérante : sans accents, au singulier comme au pluriel, et avec une petite faute de frappe (« mafe », « tieb », « pouler »)
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
/** 1 = trouvé tel quel, 0.6 = trouvé avec une petite faute, 0 = absent */
function hit(hay, t) {
  if (hay.includes(t)) return 1;
  const base = t.replace(/(es|s|x)$/, '');
  if (base.length > 2 && hay.includes(base)) return 1;
  if (t.length < 4) return 0;
  const max = t.length >= 7 ? 2 : 1;
  for (const w of hay.split(/[^a-z0-9]+/)) if (w.length > 2 && lev(w, t, max) <= max) return 0.6;
  return 0;
}
// Textes de chaque recette préparés une seule fois (français + langue affichée)
const searchCache = new Map();
function searchText(r) {
  const key = r.id + '|' + (r.updated || r.created || '') + '|' + (r.ingredients || []).length;
  let x = searchCache.get(key);
  if (x) return x;
  const T = (s) => norm(s) + ' ' + norm(tr(s));
  const c = creator(r.creator);
  x = { title: T(r.title), ings: (r.ingredients || []).map((i) => T(i.name)).join(' '), tags: (r.tags || []).map(T).join(' '), who: c ? norm(c.name) + ' ' + norm(c.handle) : '', cat: T(r.category), desc: T(r.desc || '') };
  if (searchCache.size > 800) searchCache.clear();
  searchCache.set(key, x);
  return x;
}
export function search(q, filters = {}) {
  const terms = norm(q).split(/\s+/).filter((t) => t.length > 1);
  const out = [];
  for (const r of visibleRecipes()) {
    if (filters.category && r.category !== filters.category) continue;
    if (filters.difficulty && r.difficulty !== filters.difficulty) continue;
    if (filters.maxTime && (r.kind === 'dish' || r.time > filters.maxTime)) continue;
    if ((filters.diets?.length || filters.allergies?.length) && !fitsTaste(r, filters.diets, filters.allergies)) continue;
    let score = 0;
    let all = true;
    if (terms.length) {
      const x = searchText(r);
      for (const t of terms) {
        const s = 10 * hit(x.title, t) + 5 * hit(x.ings, t) + 4 * hit(x.tags, t) + 6 * hit(x.who, t) + 3 * hit(x.cat, t) + (x.desc.includes(t) ? 1 : 0);
        if (!s) { all = false; break; }
        score += s;
      }
    }
    if (terms.length && !all) continue;
    out.push({ r, score: score + Math.log10(1 + (r.likes || 0)) });
  }
  return out.sort((a, b) => b.score - a.score).map((x) => x.r);
}

// ---- Mode démonstration : comptes fictifs sur cet appareil, pour essayer l'appli ----------
// Marqués « demo: true » (aucun mot de passe, on ne peut pas s'y connecter) ; retirables d'un geste.
const DEMO = [
  { name: 'Léa Martin', handle: '@lea.cuisine', color: '#c2407a', bio: 'Pâtisserie maison et goûters.' },
  { name: 'Karim Benali', handle: '@karim.grill', color: '#3c9a72', bio: 'Grillades et plats du dimanche.' },
  { name: 'Sofia Diallo', color: '#5a7bd6' },
  { name: 'Hugo Petit', color: '#b5651d' },
  { name: 'Inès Moreau', color: '#8e5bb5' },
];
const DEMO_MSGS = ['Coucou ! J’adore tes recettes 😍', 'Tu as une astuce pour une pâte plus légère ?', 'Merci pour la recette, j’ai testé hier soir !', 'On cuisine ensemble ce week-end ?', 'Ta photo donne trop faim 😋'];
export const demoAccounts = () => db.accounts.filter((a) => a.demo);
export function seedDemo() {
  if (!db.current) return 0;
  let n = 0;
  DEMO.forEach((d, i) => {
    const id = 'demo-' + i;
    if (db.accounts.some((a) => a.id === id)) return;
    db.accounts.push({ id, email: `demo${i}@doumouni.demo`, name: d.name, salt: '', hash: '', demo: true, created: new Date().toISOString() });
    const u = emptyUser();
    if (d.handle) u.profile = { name: d.name, handle: d.handle, bio: d.bio, color: d.color, avatar: avatar(d.name, d.color), kind: 'cook', support: { donations: true, plans: { day: 0.99, month: 2.99, year: 24.99 } }, joined: new Date().toISOString().slice(0, 10) };
    db.users[id] = u;
    n++;
  });
  save();
  return n;
}
const pushNotif = (from, type, data = {}) => {
  db.notifs = db.notifs || {};
  const n = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, from, fromName: db.accounts.find((a) => a.id === from)?.name || '', at: new Date().toISOString(), read: false, ...data };
  db.notifs[db.current] = [n, ...(db.notifs[db.current] || [])].slice(0, 100);
};
/** Simule un événement venant d'un compte fictif : 'follow', 'request', 'message' ou 'tip'. Renvoie le nom de la personne. */
export function demoEvent(type) {
  if (!db.current) return null;
  if (!demoAccounts().length) seedDemo();
  const me = db.current;
  const pool = demoAccounts();
  let a;
  if (type === 'follow' || type === 'request') {
    a = pool.find((x) => !(db.users[x.id].follows || []).includes(me) && !(user().followReqs || []).includes(x.id));
    if (!a) return null; // tout le monde te suit déjà
    if (type === 'request' || privacy().private) {
      user().followReqs = [...new Set([...(user().followReqs || []), a.id])];
      pushNotif(a.id, 'freq');
    } else {
      db.users[a.id].follows = [...new Set([...(db.users[a.id].follows || []), me])];
      pushNotif(a.id, 'follow');
    }
  } else if (type === 'message') {
    a = pool[Math.floor(Math.random() * pool.length)];
    const text = DEMO_MSGS[Math.floor(Math.random() * DEMO_MSGS.length)];
    db.messages = db.messages || {};
    const k = convKey(me, a.id);
    db.messages[k] = [...(db.messages[k] || []), { from: a.id, text, at: new Date().toISOString() }];
    pushNotif(a.id, 'message', { text: text.slice(0, 80) });
  } else if (type === 'tip') {
    a = pool[Math.floor(Math.random() * pool.length)];
    const n = [5, 10, 20][Math.floor(Math.random() * 3)];
    db.earnings[me] = (db.earnings[me] || 0) + n;
    pushNotif(a.id, 'tip', { n, text: 'Merci pour tes recettes !' });
  }
  save();
  return a?.name || null;
}
/** Retire tous les comptes fictifs et ce qu'ils ont laissé (abonnements, messages, notifications, demandes). */
export function removeDemo() {
  if (account()?.demo) { db.current = db.demoReturn || null; delete db.demoReturn; } // on sort d'abord du compte fictif
  const ids = new Set(demoAccounts().map((a) => a.id));
  if (!ids.size) return 0;
  db.accounts = db.accounts.filter((a) => !ids.has(a.id));
  ids.forEach((id) => delete db.users[id]);
  for (const u of Object.values(db.users)) {
    u.follows = (u.follows || []).filter((x) => !ids.has(x));
    if (u.followReqs) u.followReqs = u.followReqs.filter((x) => !ids.has(x));
  }
  for (const k of Object.keys(db.messages || {})) if (k.split('|').some((x) => ids.has(x))) delete db.messages[k];
  for (const k of Object.keys(db.notifs || {})) db.notifs[k] = db.notifs[k].filter((n) => !ids.has(n.from));
  save();
  return ids.size;
}
/** Entrer dans un compte fictif (sans mot de passe) pour essayer l'appli « de l'autre côté » ; on revient ensuite à son compte. */
export function enterDemo(id) {
  const a = db.accounts.find((x) => x.id === id && x.demo);
  if (!a || !db.current) return false;
  if (!account()?.demo) db.demoReturn = db.current; // le vrai compte, pour revenir
  db.current = id;
  return save();
}
export const inDemo = () => !!account()?.demo;
export const demoReturnName = () => db.accounts.find((a) => a.id === db.demoReturn)?.name || '';
export function leaveDemo() {
  if (!db.demoReturn || !db.accounts.some((a) => a.id === db.demoReturn)) { db.current = null; delete db.demoReturn; return save(); }
  db.current = db.demoReturn;
  delete db.demoReturn;
  return save();
}
export const demoReturnId = () => db.demoReturn || null;

// ---- Statistiques du créateur (Paramètres → Statistiques) ----------------------------
// Pour l'instant : ce qui s'est passé sur cet appareil (les vrais chiffres arriveront avec le serveur).
export function creatorStats(cid = db.current) {
  const favBy = (rid) => Object.entries(db.users).filter(([id, u]) => id !== cid && (u.favorites || []).includes(rid)).length;
  const rows = recipesBy(cid).map((r) => {
    const saves = favBy(r.id);
    const rt = rating(r.id);
    return { r, likes: (r.likes || 0) + saves, saves, comments: commentCount(r.id), shares: shareCount(r.id), reviews: rt?.n || 0, rating: rt?.avg || 0 };
  });
  const sum = (k) => rows.reduce((n, x) => n + x[k], 0);
  const notifs = cid === db.current ? notifications() : [];
  const now = Date.now(), d7 = now - 7 * 864e5, d14 = now - 14 * 864e5;
  const inRange = (n, a, b) => { const t = +new Date(n.at); return t >= a && t < b; };
  const period = (a, b) => ({
    followers: notifs.filter((n) => (n.type === 'follow' || n.type === 'faccept') && inRange(n, a, b)).length,
    tips: notifs.filter((n) => n.type === 'tip' && inRange(n, a, b)).reduce((s, n) => s + (n.n || 0), 0),
    comments: notifs.filter((n) => ['comment', 'reply', 'mention'].includes(n.type) && inRange(n, a, b)).length,
    messages: new Set(notifs.filter((n) => n.type === 'message' && inRange(n, a, b)).map((n) => n.from)).size,
  });
  return {
    rows: rows.sort((a, b) => b.likes + b.comments * 3 + b.shares * 2 - (a.likes + a.comments * 3 + a.shares * 2)),
    totals: { followers: followers(cid), likes: sum('likes'), saves: sum('saves'), comments: sum('comments'), shares: sum('shares'), tokens: earnings(cid) },
    week: period(d7, now + 1),
    prev: period(d14, d7),
  };
}
