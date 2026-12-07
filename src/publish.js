// Écran « Publier une recette » : formulaire guidé en 4 parties + règles de la plateforme.
import * as S from './store.js';
import { UNITS, CATEGORIES, DIFFICULTIES, RULES, validatePost, isDish, stepMinutes, timesOf } from './rules.js';
import { DIETS, ALLERGENS, DIET_BY_ID } from './diet.js';
import { challengeOf } from './rules.js';
import { esc, $, $$, toast, modal, closeModal, fmtTime, CURRENCIES, detectCurrency } from './ui.js';
import { go } from './app.js';
import { profileSheet } from './account.js';
import { putPhoto, putVideo } from './photos.js';
import { icon } from './icons.js';

const blankStep = () => ({ title: '', text: '', min: '', photo: null });
const blank = () => ({
  kind: 'recipe', // 'recipe' = recette complète, 'dish' = plat de restaurant sans recette
  title: '', desc: '', category: '', difficulty: '', servings: 4, prep: '', cook: '', photo: null, video: null,
  price: '', diets: [], allergens: [], allergensChecked: false, avail: 'always', availDays: [],
  ingredients: [{ name: '', qty: '', unit: '' }, { name: '', qty: '', unit: '' }, { name: '', qty: '', unit: '' }],
  steps: [blankStep(), blankStep(), blankStep()],
});

// Les 4 parties du formulaire ; `has` dit à quelle partie appartient un champ en erreur.
const PARTS = [
  { label: 'Le plat', has: (f) => /^(title|desc|category|difficulty|servings|time|prep|cook|photo)$/.test(f),
    hint: 'Commence par l’essentiel : le nom, une courte présentation et la photo du plat terminé.' },
  { label: 'Ingrédients', has: (f) => f === 'ingredients' || f.startsWith('ing.'),
    hint: 'Une ligne par ingrédient : la quantité exacte, l’unité, puis le nom.' },
  { label: 'Étapes', has: (f) => f === 'steps' || f.startsWith('step.'),
    hint: 'Choisis en combien d’étapes se fait ta recette. Pour chacune : les gestes précis. Une photo du résultat est un plus, mais elle est facultative.' },
  { label: 'Vérifier', has: () => false,
    hint: 'Relis ta recette telle que les autres la verront, puis publie-la.' },
];
// Plat de restaurant sans recette : 2 parties seulement
const DISH_PARTS = [
  { label: 'Le plat', has: (f) => /^(title|desc|category|photo|price|allergens)$/.test(f),
    hint: 'Montre ton plat : une belle photo, le prix et les allergènes. Pas besoin de recette.' },
  { label: 'Vérifier', has: () => false, hint: 'Relis ton plat tel que les autres le verront, puis publie-le.' },
];
const DISH_CHECKS = [
  { label: 'Nom, présentation et catégorie', test: (f) => /^(title|desc|category)$/.test(f) },
  { label: 'Une photo claire du plat', test: (f) => f === 'photo' },
  { label: 'Allergènes indiqués', test: (f) => f === 'allergens' },
];

// Règles affichées dans la partie « Vérifier », cochées en direct.
const CHECKS = [
  { label: 'Nom, présentation, catégorie, difficulté, personnes, préparation et cuisson', test: (f) => /^(title|desc|category|difficulty|servings|time|prep|cook)$/.test(f) },
  { label: 'Une photo claire du plat terminé', test: (f) => f === 'photo' },
  { label: `${RULES.ingredientsMin} ingrédients au moins, chacun avec une quantité précise et une unité`, test: (f) => f === 'ingredients' || f.startsWith('ing.') },
  { label: `De ${RULES.stepsMin} à ${RULES.stepsMax} étapes, chacune expliquée en détail (${RULES.stepWordsMin} mots minimum)`, test: (f) => f === 'steps' || /^step\.\d+\.(text|min|title)$/.test(f) },
];

const words = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;
const filled = (s) => !!(s.text?.trim() || s.title?.trim() || s.photo || s.min);

export function publishView(v, editId) {
  if (!S.loggedIn()) {
    v.innerHTML = `<div class="top"><h1>Publier une recette</h1></div>
      <div class="card center stack">
        <div style="font-size:2.4rem">👩‍🍳</div>
        <h2>Partage tes recettes</h2>
        <p class="muted">Crée un compte gratuit pour publier tes recettes. Elles seront toujours rattachées à ton nom.</p>
        <ol class="howto small">
          <li><b>Le plat</b> : nom, présentation, photo</li>
          <li><b>Les ingrédients</b> : quantités exactes</li>
          <li><b>Les étapes</b> : autant que tu veux, photos facultatives</li>
          <li><b>Tu vérifies</b> et tu publies</li>
        </ol>
        <a class="btn block" href="#/compte?next=%23%2Fpublier">Créer un compte</a>
        <a class="btn ghost block" href="#/compte?mode=login&next=%23%2Fpublier">Se connecter</a>
      </div>`;
    return;
  }
  if (!S.get().profile) {
    v.innerHTML = `<div class="top"><h1>Publier une recette</h1></div>
      <div class="card center stack">
        <div style="font-size:2.4rem">👩‍🍳</div>
        <h2>Crée d'abord ton profil de créateur</h2>
        <p class="muted">Ton nom apparaîtra sur tes recettes : on pourra te retrouver et te soutenir.</p>
        <button class="btn block" id="mk">Créer mon profil</button>
      </div>`;
    $('#mk', v).onclick = () => profileSheet(() => publishView(v));
    return;
  }

  const editing = editId ? S.recipe(editId) : null;
  if (editId && !S.isMine(editing)) { go('#/moi'); return; }
  const d = editing ? JSON.parse(JSON.stringify({ ...blank(), ...editing })) : S.get().draft || blank();
  d.steps = d.steps.map((s) => ({ ...blankStep(), ...s }));
  if (d.prep == null && d.cook == null) { d.prep = d.time || ''; d.cook = d.time ? 0 : ''; } // ancienne recette : tout en préparation
  const isResto = !!S.eateryOf(S.get().profile); // restaurant ou fast-food
  if (!isResto && !editing) d.kind = 'recipe'; // seuls les restaurants publient des plats sans recette
  if (isResto && !editing && /[?&]plat=1/.test(location.hash)) d.kind = 'dish';
  d.diets = d.diets || []; d.allergens = d.allergens || [];
  const P = () => (isDish(d) ? DISH_PARTS : PARTS);
  const partOf = (f) => Math.max(0, P().findIndex((p) => p.has(f)));
  let part = 0;
  const shown = new Set(); // parties dont on montre les erreurs (déjà quittées, ou essai de publication)
  let saveTimer;

  const persist = () => {
    clearTimeout(saveTimer);
    if (editing) return; // une modification n'écrase pas le brouillon
    saveTimer = setTimeout(() => {
      if (!S.saveDraft(d)) toast("Mémoire de l'appareil pleine : brouillon non enregistré.");
    }, 400);
  };

  // ---- Les 4 parties ---------------------------------------------------------
  const platHTML = () => `
      <div class="card stack">
        <div class="field"><label for="f-title">Nom du plat</label>
          <input class="in" id="f-title" data-f="title" maxlength="80" value="${esc(d.title)}" placeholder="Ex. : Gratin dauphinois">
          <div class="errmsg" data-err="title"></div></div>
        <div class="field"><label for="f-desc">Présentation</label>
          <textarea class="in" id="f-desc" data-f="desc" maxlength="300" placeholder="Ce qui rend ce plat spécial, en une ou deux phrases">${esc(d.desc)}</textarea>
          <div class="errmsg" data-err="desc"></div></div>
        <div class="field"><span class="lbl">Catégorie</span>
          <div class="chips wrap" data-f="category" role="radiogroup" aria-label="Catégorie">${CATEGORIES.map((c) => `<button type="button" class="chip ${c === d.category ? 'on' : ''}" data-pick="category" data-val="${esc(c)}">${esc(c)}</button>`).join('')}</div>
          <div class="errmsg" data-err="category"></div></div>
        ${isDish(d) ? dishFields() : `<div class="field"><span class="lbl">Difficulté</span>
          <div class="chips wrap" data-f="difficulty" role="radiogroup" aria-label="Difficulté">${DIFFICULTIES.map((c) => `<button type="button" class="chip ${c === d.difficulty ? 'on' : ''}" data-pick="difficulty" data-val="${esc(c)}">${esc(c)}</button>`).join('')}</div>
          <div class="errmsg" data-err="difficulty"></div></div>
        <div class="three">
          <div class="field"><label for="f-serv">Personnes</label>
            <input class="in" id="f-serv" data-f="servings" type="number" inputmode="numeric" min="1" max="24" value="${esc(d.servings)}"></div>
          <div class="field"><label for="f-prep">Préparation</label>
            <input class="in" id="f-prep" data-f="prep" type="number" inputmode="numeric" min="1" max="2000" value="${esc(d.prep)}" placeholder="min"></div>
          <div class="field"><label for="f-cook">Cuisson</label>
            <input class="in" id="f-cook" data-f="cook" type="number" inputmode="numeric" min="0" max="2000" value="${esc(d.cook)}" placeholder="min"></div>
        </div>
        <div class="small muted" id="ttotal" style="margin-top:6px"></div>
        <div class="errmsg" data-err="servings"></div><div class="errmsg" data-err="prep"></div><div class="errmsg" data-err="cook"></div>`}
        <div class="field"><span class="lbl">Photo du plat terminé</span>
          ${photoBox('photo', d.photo, 'Ajouter la photo du plat fini')}
          <div class="errmsg" data-err="photo"></div></div>
        <div class="field"><span class="lbl">Vidéo courte <span class="muted small">(facultatif, jusqu’à 3 min : idéal 30 à 90 s)</span></span>
          ${d.video
            ? `<div class="vidprev"><video src="${S.src(d.video)}" controls muted playsinline preload="metadata"></video>
                <button type="button" class="btn ghost sm" id="delvideo">🗑️ Retirer la vidéo</button></div>`
            : `<label class="photo vidbox" data-video>
                <span>${icon('film', { size: 30 })}<br>Ajouter une vidéo<br><span class="small">filmée en hauteur, 3 minutes au plus</span></span>
                <input type="file" accept="video/*">
              </label>`}
          <span class="hint">${isDish(d) ? "Elle s'affichera dans le fil : une belle vitrine pour ton restaurant." : "Elle s'affichera dans le fil, avec la recette détaillée juste en dessous."}</span></div>
      </div>`;

  // Restaurant : publier un plat seul (vitrine) ou une recette complète
  const kindHTML = () => !isResto || editing ? '' : `
      <div class="kinds" role="radiogroup" aria-label="Type de publication">
        <button type="button" class="kind ${isDish(d) ? 'on' : ''}" data-kind="dish"><span class="ki">🍽️</span><b>Plat seul</b><span class="small muted">Photo, prix, allergènes. Sans recette : une vitrine pour ton restaurant.</span></button>
        <button type="button" class="kind ${isDish(d) ? '' : 'on'}" data-kind="recipe"><span class="ki">📖</span><b>Recette complète</b><span class="small muted">Ingrédients et étapes détaillées, pour que chacun la refasse.</span></button>
      </div>`;

  const dishFields = () => `
        <div class="field"><label for="f-price">${S.get().profile?.kind === 'homecook' ? 'Prix indicatif' : 'Prix au restaurant'} <span class="muted small">(facultatif, en ${(CURRENCIES[S.get().profile?.currency || detectCurrency()] || CURRENCIES.EUR).sym})</span></label>
          <input class="in" id="f-price" data-f="price" type="number" inputmode="decimal" min="0" max="10000000" step="any" value="${esc(d.price)}" placeholder="Ex. : 14,50" style="max-width:160px">
          <div class="errmsg" data-err="price"></div></div>
        <div class="field"><span class="lbl">Disponibilité</span>
          <div class="seg" role="radiogroup">${[['always', 'Tous les jours'], ['days', 'Certains jours'], ['order', 'Sur commande']].map(([v, l]) => `<button type="button" class="${(d.avail || 'always') === v ? 'on' : ''}" data-pick="avail" data-val="${v}">${l}</button>`).join('')}</div>
          <div class="chips wrap av-days" ${d.avail === 'days' ? '' : 'hidden'} style="margin-top:8px">${[[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Jeu'], [5, 'Ven'], [6, 'Sam'], [0, 'Dim']].map(([n, l]) => `<button type="button" class="chip ${(d.availDays || []).includes(n) ? 'on' : ''}" data-avday="${n}">${l}</button>`).join('')}</div></div>
        <div class="field"><span class="lbl">Régimes <span class="muted small">(facultatif)</span></span>
          <div class="chips wrap">${DIETS.map((x) => `<button type="button" class="chip ${d.diets.includes(x.id) ? 'on' : ''}" data-dpick="${x.id}">${x.icon} ${x.label}</button>`).join('')}</div></div>
        <div class="field" data-f="allergens"><span class="lbl">Allergènes présents dans le plat</span>
          <div class="chips wrap">${ALLERGENS.map((x) => `<button type="button" class="chip ${d.allergens.includes(x.id) ? 'on' : ''}" data-apick="${x.id}">${x.label}</button>`).join('')}</div>
          <label class="row small" style="margin-top:8px;cursor:pointer"><input type="checkbox" id="achk" ${d.allergensChecked ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent)"> <span class="grow">J'ai vérifié les allergènes de ce plat (aucun coché = le plat n'en contient pas).</span></label>
          <div class="errmsg" data-err="allergens"></div></div>`;

  const ingsHTML = () => `
      <div class="section"><h2>Ingrédients</h2><span class="small muted">quantité · unité · nom</span></div>
      <div class="card stack" id="ings">
        ${d.ingredients.map((ing, i) => `
          <div>
            <div class="ingrow">
              <input class="in" data-f="ing.${i}.qty" data-ing="${i}" data-k="qty" inputmode="decimal" value="${esc(ing.qty)}" placeholder="200" aria-label="Quantité de l'ingrédient ${i + 1}">
              <select class="in" data-f="ing.${i}.unit" data-ing="${i}" data-k="unit" aria-label="Unité de l'ingrédient ${i + 1}">
                <option value="">Unité…</option>${UNITS.map((u) => `<option value="${u.id}" ${u.id === ing.unit ? 'selected' : ''}>${esc(u.label)}</option>`).join('')}
              </select>
              <input class="in" data-f="ing.${i}.name" data-ing="${i}" data-k="name" value="${esc(ing.name)}" placeholder="Ex. : farine de blé" aria-label="Nom de l'ingrédient ${i + 1}">
              <button class="del" data-deling="${i}" aria-label="Retirer l'ingrédient ${i + 1}" ${d.ingredients.length <= 1 ? 'disabled' : ''}>✕</button>
            </div>
            <div class="errmsg" data-err="ing.${i}.qty"></div><div class="errmsg" data-err="ing.${i}.unit"></div><div class="errmsg" data-err="ing.${i}.name"></div><div class="warnmsg" data-warn="ing.${i}.name"></div>
          </div>`).join('')}
        <div class="errmsg" data-err="ingredients"></div>
        <button class="btn soft block" id="addIng">＋ Ajouter un ingrédient</button>
      </div>
      <div class="section"><h2>Marques partenaires</h2><span class="small muted">facultatif</span></div>
      <div class="card stack" id="brands"></div>`;

  const stepsHTML = () => {
    const n = d.steps.length;
    const total = d.steps.reduce((t, s) => t + stepMinutes(s), 0);
    return `
      <div class="card stepcount">
        <div class="row">
          <div class="grow"><b>Nombre d'étapes</b><div class="small muted">De ${RULES.stepsMin} à ${RULES.stepsMax} : c'est toi qui décides.</div></div>
          <div class="servings"><button id="sminus" aria-label="Une étape de moins" ${n <= RULES.stepsMin ? 'disabled' : ''}>−</button><b id="scount" class="big-n">${n}</b><button id="splus" aria-label="Une étape de plus" ${n >= RULES.stepsMax ? 'disabled' : ''}>+</button></div>
        </div>
        <div class="chips wrap" style="margin-top:10px">${[3, 4, 5, 6, 8, 10, 12].map((k) => `<button type="button" class="chip ${k === n ? 'on' : ''}" data-nsteps="${k}">${k}</button>`).join('')}</div>
        ${total ? `<div class="small muted" style="margin-top:8px">⏱ Durée des étapes : ${fmtTime(total)}</div>` : ''}
      </div>
      <div class="errmsg" data-err="steps" style="margin-top:8px"></div>
      <div class="stack" id="steps" style="margin-top:12px">
        ${d.steps.map((s, i) => `
          <div class="stepedit" id="se-${i}">
            <div class="head">
              <span class="num">${i + 1}</span>
              <b class="grow">Étape ${i + 1}</b>
              <button class="btn ghost sm" data-move="${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Monter l'étape">↑</button>
              <button class="btn ghost sm" data-move="${i}:1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descendre l'étape">↓</button>
              <button class="del" data-delstep="${i}" ${n <= RULES.stepsMin ? 'disabled' : ''} aria-label="Supprimer l'étape ${i + 1}">✕</button>
            </div>
            <input class="in stitle-in" data-f="step.${i}.title" data-step="${i}" data-sk="title" maxlength="60" value="${esc(s.title)}" placeholder="Titre (facultatif) : ex. La pâte" aria-label="Titre de l'étape ${i + 1}">
            <div class="errmsg" data-err="step.${i}.title"></div>
            <div class="field">
              <textarea class="in" data-f="step.${i}.text" data-step="${i}" data-sk="text" placeholder="Décris les gestes précis, la durée, le feu ou la température. Ex. : Faites fondre le beurre à feu doux 2 minutes, puis…" aria-label="Explication de l'étape ${i + 1}">${esc(s.text)}</textarea>
              <div class="counter" data-count="${i}"></div>
              <div class="errmsg" data-err="step.${i}.text"></div><div class="warnmsg" data-warn="step.${i}.text"></div>
            </div>
            <div class="row" style="margin-top:8px">
              <label class="lbl grow" for="min-${i}">⏱ Durée de l'étape <span class="muted small">(facultatif, en minutes)</span></label>
              <input class="in mini" id="min-${i}" data-f="step.${i}.min" data-step="${i}" data-sk="min" type="number" inputmode="numeric" min="1" max="${RULES.stepMinMax}" value="${esc(s.min)}" placeholder="—">
            </div>
            <div class="errmsg" data-err="step.${i}.min"></div>
            <div class="field" style="margin-top:10px"><span class="lbl">Photo du résultat de l'étape ${i + 1}</span>
              ${photoBox(`step.${i}.photo`, s.photo, 'Ajouter une photo (facultatif)')}
              <div class="errmsg" data-err="step.${i}.photo"></div></div>
          </div>`).join('')}
        <button class="btn soft block" id="addStep" ${n >= RULES.stepsMax ? 'disabled' : ''}>＋ Ajouter une étape</button>
      </div>`;
  };

  const checkHTML = () => isDish(d) ? `
      <div class="card preview">
        ${d.photo ? `<img src="${S.src(d.photo)}" alt="">` : `<div class="ph-empty">${icon('camera', { size: 22 })}</div>`}
        <div style="padding:12px 14px">
          <b>${esc(d.title) || '<span class="muted">Sans nom</span>'}</b>
          <div class="small muted">${[d.category, d.price !== '' && d.price != null ? euroTxt(d.price) : ''].filter(Boolean).map(esc).join(' · ')}</div>
          <div class="small muted">${d.allergens.length ? `Allergènes : ${d.allergens.map((a) => ALLERGENS.find((x) => x.id === a).label).join(', ')}` : 'Sans allergène déclaré'}</div>
          ${d.diets.length ? `<div class="small muted">${d.diets.map((x) => DIET_BY_ID[x].label).join(', ')}</div>` : ''}
        </div>
      </div>
      <div class="section"><h2>Règles de publication</h2></div>
      <div class="card"><ul class="checks" id="checks"></ul>
        <p class="small muted" style="margin:6px 0 0">Un plat sans recette apparaît dans le fil avec l'adresse de ton restaurant.</p></div>` : checkRecipeHTML();
  const challengeBox = () => { const ch = challengeOf(); return `<label class="card row chal" style="cursor:pointer;margin-top:12px">
        <input type="checkbox" id="chal" ${d.challenge === ch.week ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent)">
        <span class="grow"><b>Participer au défi de la semaine</b><span class="small muted" style="display:block">« ${esc(ch.title)} » : les autres pourront voter pour toi.</span></span>
      </label>`; };
  const euroTxt = (p) => Number(p).toFixed(2).replace('.', ',') + ' €';
  const checkRecipeHTML = () => {
    const total = d.steps.reduce((t, s) => t + stepMinutes(s), 0);
    return `
      <div class="card preview">
        ${d.photo ? `<img src="${S.src(d.photo)}" alt="">` : `<div class="ph-empty">${icon('camera', { size: 22 })}</div>`}
        <div style="padding:12px 14px">
          <b>${esc(d.title) || '<span class="muted">Sans nom</span>'}</b>
          <div class="small muted">${[d.category, d.difficulty, d.servings ? `${d.servings} pers.` : '', timesOf(d).total ? fmtTime(timesOf(d).total) : ''].filter(Boolean).map(esc).join(' · ')}</div>
          <div class="small muted">${d.ingredients.length} ingrédients · ${d.steps.length} étapes${total ? ` · ⏱ ${fmtTime(total)}` : ''}</div>
          <ol class="mini-steps small">${d.steps.map((s, i) => `<li><a data-goto="step.${i}.text">${s.title?.trim() ? esc(s.title) : `Étape ${i + 1}`}</a>${stepMinutes(s) ? ` <span class="muted">· ${fmtTime(stepMinutes(s))}</span>` : ''}</li>`).join('')}</ol>
        </div>
      </div>
      <div class="section"><h2>Règles de publication</h2></div>
      <div class="card"><ul class="checks" id="checks"></ul>
        <p class="small muted" style="margin:6px 0 0">Ces règles garantissent que chacun réussit la recette du premier coup.</p></div>
      <div id="tips"></div>`;
  };

  function render() {
    v.innerHTML = `
      <div class="top">${editing ? '<button class="iconbtn" data-back="#/moi" aria-label="Retour">←</button>' : ''}<h1>${editing ? (isDish(d) ? 'Modifier le plat' : 'Modifier la recette') : (isDish(d) ? 'Publier un plat' : 'Publier une recette')}</h1></div>
      ${part === 0 ? kindHTML() : ''}
      <nav class="wiz ${isDish(d) ? 'two-parts' : ''}" id="wiz" aria-label="Parties du formulaire">${P().map((p, k) => `<button type="button" class="wz ${k === part ? 'on' : ''}" data-part="${k}" ${k === part ? 'aria-current="step"' : ''}><span class="b">${k + 1}</span><span class="l">${p.label}</span></button>`).join('')}</nav>
      <p class="wiz-hint">${P()[part].hint}</p>
      ${(isDish(d) ? [platHTML, checkHTML] : [platHTML, ingsHTML, stepsHTML, checkHTML])[part]()}
      <div id="errbox" style="margin-top:16px"></div>
      <div class="pubbar">
        ${part ? '<button class="btn ghost" id="prev" aria-label="Partie précédente">←</button>' : ''}
        <span class="st" id="st"></span>
        ${part < P().length - 1 ? '<button class="btn" id="next">Continuer →</button>' : `<button class="btn" id="pub">${editing ? 'Enregistrer' : 'Publier'}</button>`}
      </div>
      ${editing ? '' : '<p class="center small muted" style="margin-top:12px">Brouillon enregistré automatiquement sur cet appareil. <a href="#" id="clear" style="text-decoration:underline">Tout recommencer</a></p>'}`;
    refresh();
  }

  function setPart(k, field) {
    if (k !== part) shown.add(part); // on a vu cette partie : ses oublis s'affichent désormais
    part = Math.max(0, Math.min(P().length - 1, k));
    if (part === P().length - 1) P().forEach((_, j) => shown.add(j));
    render();
    if (field) focusField(field); else window.scrollTo({ top: 0 });
  }

  function photoBox(field, src, label) {
    return `<label class="photo" data-f="${field}" data-photo="${field}">
      ${src ? `<img src="${S.src(src)}" alt=""><span class="chg">Changer</span>` : `<span>${icon('camera', { size: 30 })}<br>${label}<br><span class="small">nette, bien éclairée, vue de près</span></span>`}
      <input type="file" accept="image/*">
    </label>`;
  }

  /** Marques qui ont payé et qui correspondent aux ingrédients : le créateur choisit d'accepter ou non. */
  function drawBrands() {
    d.sponsors = (d.sponsors || []).filter((x) => d.ingredients[x.ing] && S.brandsFor(d.ingredients[x.ing].name).some((b) => b.id === x.id));
    const box = $('#brands', v);
    if (!box) return;
    const offers = [];
    d.ingredients.forEach((ing, i) => S.brandsFor(ing.name).forEach((b) => offers.push({ i, b, ing })));
    if (!offers.length) {
      box.innerHTML = '<p class="small muted" style="margin:0">Pas encore de marque partenaire. Les marques qui paient une campagne apparaîtront ici, à toi de les accepter.</p>';
      return;
    }
    const full = d.sponsors.length >= S.MAX_SPONSORS;
    box.innerHTML = `<p class="small muted" style="margin:0">Ces marques paient pour être présentées sur un ingrédient. Accepte celles que tu utilises vraiment (${S.MAX_SPONSORS} au plus) : la recette reste la tienne.</p>
      ${offers.map(({ i, b, ing }) => {
        const on = d.sponsors.some((x) => x.ing === i && x.id === b.id);
        const taken = d.sponsors.some((x) => x.ing === i && x.id !== b.id);
        return `<label class="row" style="cursor:pointer;opacity:${!on && (full || taken) ? 0.5 : 1}">
          <input type="checkbox" data-sp="${i}:${b.id}" ${on ? 'checked' : ''} ${!on && (full || taken) ? 'disabled' : ''} style="width:22px;height:22px;accent-color:var(--sponsor)">
          <div class="brand-dot" style="background:${b.color};width:32px;height:32px">${esc(b.brand[0])}</div>
          <span class="grow small"><b>${esc(b.brand)}</b> pour « ${esc(ing.name)} »<br><span class="muted">${esc(b.product)}</span></span>
        </label>`;
      }).join('')}`;
  }

  /** Met à jour pastilles, compteurs, erreurs et barre du bas (sans redessiner le formulaire). */
  function refresh() {
    drawBrands();
    const res = validatePost(d);
    const visible = (f) => shown.has(partOf(f));
    const bad = (f) => visible(f) && res.errors.some((e) => e.field === f);

    // Pastilles des parties : ✓ quand tout est bon, sinon le nombre de points restants
    $$('.wz', v).forEach((b) => {
      const k = +b.dataset.part;
      if (k === P().length - 1) return;
      const n = res.errors.filter((e) => P()[k].has(e.field)).length;
      b.classList.toggle('ok', !n);
      b.classList.toggle('ko', !!n && shown.has(k) && k !== part);
      $('.b', b).textContent = n ? (shown.has(k) && k !== part ? '!' : k + 1) : '✓';
    });

    const tt = $('#ttotal', v);
    if (tt) {
      const { prep, cook, total } = timesOf(d);
      tt.textContent = total && d.cook !== '' && d.prep !== '' ? (cook ? `Temps total : ${fmtTime(total)} (préparation ${fmtTime(prep)} + cuisson ${fmtTime(cook)})` : `Temps total : ${fmtTime(total)} · sans cuisson`) : 'Mets 0 en cuisson si la recette se fait sans cuisson.';
    }
    const checks = $('#checks', v);
    if (checks) checks.innerHTML = (isDish(d) ? DISH_CHECKS : CHECKS).map((c) => `<li class="${res.errors.some((e) => c.test(e.field)) ? 'ko' : 'ok'}">${esc(c.label)}</li>`).join('');
    const tips = $('#tips', v);
    if (tips) tips.innerHTML = res.warnings.length
      ? `<div class="section"><h2>Conseils</h2><span class="small muted">facultatif</span></div><div class="card stack">${res.warnings.slice(0, 6).map((w) => `<a class="warnmsg" data-goto="${esc(w.field)}">⚠ ${esc(w.msg)}</a>`).join('')}</div>`
      : '';

    d.steps.forEach((s, i) => {
      const el = $(`[data-count="${i}"]`, v);
      if (!el) return;
      const n = words(s.text);
      const ok = n >= RULES.stepWordsMin && s.text.trim().length >= RULES.stepCharsMin;
      el.textContent = ok ? `✓ ${n} mots` : `${n} / ${RULES.stepWordsMin} mots minimum`;
      el.classList.toggle('ok', ok);
    });

    $$('[data-f]', v).forEach((el) => el.classList.toggle('err', bad(el.dataset.f)));
    $$('[data-err]', v).forEach((el) => {
      const e = bad(el.dataset.err) && res.errors.find((x) => x.field === el.dataset.err);
      el.textContent = e ? e.msg : '';
    });
    $$('[data-warn]', v).forEach((el) => {
      const w = res.warnings.find((x) => x.field === el.dataset.warn);
      el.textContent = w && !bad(el.dataset.warn) ? '⚠ ' + w.msg : '';
    });

    const here = part === P().length - 1 ? res.errors : res.errors.filter((e) => P()[part].has(e.field));
    const n = here.length;
    const st = $('#st', v);
    st.className = 'st ' + (n ? (shown.has(part) ? 'ko' : '') : 'ok');
    st.textContent = part === P().length - 1
      ? (n ? `${n} point${n > 1 ? 's' : ''} à compléter avant de publier` : '✓ Prête à être publiée')
      : (n ? `${n} point${n > 1 ? 's' : ''} à compléter ici` : '✓ Cette partie est complète');

    $('#errbox', v).innerHTML = part === P().length - 1 && n
      ? `<div class="errors"><b>Il manque encore :</b><ul>${res.errors.slice(0, 8).map((e) => `<li><a data-goto="${esc(e.field)}">${esc(e.msg)}</a></li>`).join('')}${n > 8 ? `<li>… et ${n - 8} autre${n - 8 > 1 ? 's' : ''}</li>` : ''}</ul></div>`
      : '';
    return res;
  }

  function focusField(field) {
    const k = partOf(field);
    if (k !== part) { shown.add(part); part = k; render(); }
    const el = $(`[data-f="${CSS.escape(field)}"]`, v) || $(`[data-err="${CSS.escape(field)}"]`, v);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el.matches('input, select, textarea')) setTimeout(() => el.focus({ preventScroll: true }), 350);
  }

  /** Le cuisinier choisit le nombre d'étapes : on ajoute des étapes vides ou on retire les dernières. */
  function setStepCount(n) {
    n = Math.max(RULES.stepsMin, Math.min(RULES.stepsMax, n));
    if (n === d.steps.length) return;
    if (n > d.steps.length) {
      while (d.steps.length < n) d.steps.push(blankStep());
      persist();
      render();
      return;
    }
    const lost = d.steps.slice(n).filter(filled).length;
    const apply = () => { d.steps.length = n; persist(); closeModal(); render(); };
    if (!lost) { apply(); return; }
    const what = d.steps.length - n === 1
      ? `L'étape ${n + 1} sera retirée, avec son texte et sa photo.`
      : `Les étapes ${n + 1} à ${d.steps.length} seront retirées, avec leur texte et leur photo.`;
    modal(`<h2>Passer à ${n} étapes ?</h2><p class="muted">${what}</p>
      <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ok">Retirer</button></div>`);
    $('#ok').onclick = apply;
  }

  // ---- Saisie --------------------------------------------------------------
  v.addEventListener('input', (e) => {
    const t = e.target;
    const f = t.dataset.f;
    if (!f) return;
    if (t.dataset.ing !== undefined) d.ingredients[+t.dataset.ing][t.dataset.k] = t.value;
    else if (t.dataset.step !== undefined) {
      const k = t.dataset.sk || 'text';
      d.steps[+t.dataset.step][k] = k === 'min' ? (t.value === '' ? '' : Number(t.value)) : t.value;
    } else if (['servings', 'time', 'prep', 'cook', 'price'].includes(f)) d[f] = t.value === '' ? '' : Number(t.value);
    else d[f] = t.value;
    persist();
    refresh();
  });

  v.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.sp) {
      const [i, id] = t.dataset.sp.split(':');
      d.sponsors = (d.sponsors || []).filter((x) => !(x.ing === +i && x.id === id));
      if (t.checked) d.sponsors.push({ id, ing: +i, note: S.sponsor(id).tagline });
      S.saveDraft(d);
      refresh();
      return;
    }
    if (t.id === 'chal') { d.challenge = t.checked ? challengeOf().week : null; persist(); return; }
    if (t.id === 'achk') { d.allergensChecked = t.checked; persist(); refresh(); return; }
    if (t.type !== 'file' || !t.files[0]) return;
    const vbox = t.closest('[data-video]');
    if (vbox) {
      vbox.classList.add('loading');
      try {
        d.video = await readVideo(t.files[0]);
        persist();
        const y = window.scrollY;
        render();
        window.scrollTo(0, y);
        toast('Vidéo ajoutée ✓');
      } catch (err) {
        vbox.classList.remove('loading');
        t.value = '';
        modal(`<h2>Vidéo refusée</h2><p>${esc(err.message)}</p><button class="btn block" data-close>J'ai compris</button>`);
      }
      return;
    }
    const field = t.closest('[data-photo]').dataset.photo;
    const label = t.closest('[data-photo]');
    label.classList.add('loading');
    try {
      const url = await readPhoto(t.files[0]);
      if (field === 'photo') d.photo = url;
      else d.steps[+field.split('.')[1]].photo = url;
      persist();
      const y = window.scrollY;
      render();
      window.scrollTo(0, y);
      toast('Photo ajoutée ✓');
    } catch (err) {
      label.classList.remove('loading');
      t.value = '';
      modal(`<h2>Photo refusée</h2><p>${esc(err.message)}</p><button class="btn block" data-close>J'ai compris</button>`);
    }
  });

  v.addEventListener('click', (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    const keep = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
    if (t.dataset.part !== undefined) { setPart(+t.dataset.part); return; }
    if (t.id === 'next') { setPart(part + 1); return; }
    if (t.id === 'prev') { setPart(part - 1); return; }
    if (t.dataset.kind) { d.kind = t.dataset.kind; part = 0; shown.clear(); persist(); render(); return; }
    if (t.dataset.avday) {
      const n = Number(t.dataset.avday);
      d.availDays = (d.availDays || []).includes(n) ? d.availDays.filter((x) => x !== n) : [...(d.availDays || []), n];
      t.classList.toggle('on', d.availDays.includes(n));
      persist(); return;
    }
    if (t.dataset.dpick || t.dataset.apick) {
      const key = t.dataset.dpick ? 'diets' : 'allergens';
      const id = t.dataset.dpick || t.dataset.apick;
      d[key] = d[key].includes(id) ? d[key].filter((x) => x !== id) : [...d[key], id];
      t.classList.toggle('on', d[key].includes(id));
      persist(); refresh(); return;
    }
    if (t.dataset.pick) {
      d[t.dataset.pick] = t.dataset.val;
      if (t.dataset.pick === 'avail') { const box = v.querySelector('.av-days'); if (box) box.hidden = t.dataset.val !== 'days'; }
      $$(`[data-pick="${t.dataset.pick}"]`, v).forEach((b) => b.classList.toggle('on', b === t));
      persist(); refresh(); return;
    }
    if (t.dataset.nsteps) { setStepCount(+t.dataset.nsteps); return; }
    if (t.id === 'splus') { setStepCount(d.steps.length + 1); return; }
    if (t.id === 'sminus') { setStepCount(d.steps.length - 1); return; }
    if (t.id === 'addIng') { d.ingredients.push({ name: '', qty: '', unit: '' }); keep(); $(`[data-f="ing.${d.ingredients.length - 1}.qty"]`, v).focus(); }
    else if (t.id === 'addStep') { d.steps.push(blankStep()); keep(); const last = $(`[data-f="step.${d.steps.length - 1}.text"]`, v); last.scrollIntoView({ block: 'center' }); last.focus({ preventScroll: true }); }
    else if (t.hasAttribute('data-deling')) { d.ingredients.splice(+t.getAttribute('data-deling'), 1); keep(); }
    else if (t.hasAttribute('data-delstep')) {
      const i = +t.getAttribute('data-delstep');
      const del = () => { d.steps.splice(i, 1); persist(); closeModal(); keep(); };
      if (!filled(d.steps[i])) { del(); return; }
      modal(`<h2>Supprimer l'étape ${i + 1} ?</h2><p class="muted">Son texte et sa photo seront effacés.</p>
        <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ok">Supprimer</button></div>`);
      $('#ok').onclick = del;
      return;
    } else if (t.dataset.move) {
      const [i, dir] = t.dataset.move.split(':').map(Number);
      [d.steps[i], d.steps[i + dir]] = [d.steps[i + dir], d.steps[i]];
      keep();
      $(`#se-${i + dir}`, v)?.scrollIntoView({ block: 'center' });
    } else if (t.dataset.goto) { e.preventDefault(); focusField(t.dataset.goto); return; }
    else if (t.id === 'delvideo') { d.video = null; keep(); }
    else if (t.id === 'clear') {
      e.preventDefault();
      modal(`<h2>Tout recommencer ?</h2><p class="muted">Le brouillon actuel (textes et photos) sera effacé.</p>
        <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ok">Effacer</button></div>`);
      $('#ok').onclick = () => { Object.assign(d, blank()); shown.clear(); part = 0; S.saveDraft(null); closeModal(); render(); };
      return;
    } else if (t.id === 'pub') { tryPublish(); return; }
    else return;
    persist();
  });

  function tryPublish() {
    P().forEach((_, k) => shown.add(k));
    const res = refresh();
    if (!res.ok) {
      toast(`${res.errors.length} point${res.errors.length > 1 ? 's' : ''} à corriger`);
      focusField(res.errors[0].field);
      return;
    }
    const me = S.get().profile;
    modal(`<h2>${editing ? 'Enregistrer les modifications' : 'Publier'} « ${esc(d.title)} » ?</h2>
      <p class="muted">${isDish(d) ? `Ton plat sera publié sous le nom <b>${esc(me.name)}</b>, sans recette, avec l'adresse de ton restaurant.` : `${editing ? 'Elle restera publiée' : 'Elle sera publiée'} sous le nom <b>${esc(me.name)}</b> avec ${d.ingredients.length} ingrédients et ${d.steps.length} étapes.`}</p>
      ${res.warnings.length ? `<div class="sim" style="margin-bottom:12px">${res.warnings.length} conseil${res.warnings.length > 1 ? 's' : ''} non suivi${res.warnings.length > 1 ? 's' : ''} (facultatif) : ${esc(res.warnings[0].msg)}</div>` : ''}
      <div class="two"><button class="btn ghost" data-close>Relire</button><button class="btn" id="ok">${editing ? 'Enregistrer' : 'Publier'}</button></div>`);
    $('#ok').onclick = () => {
      const clean = isDish(d) ? {
        kind: 'dish', title: d.title.trim(), desc: d.desc.trim(), category: d.category, photo: d.photo, video: d.video || null,
        price: d.price === '' || d.price == null ? null : Math.round(Number(d.price) * 100) / 100,
        diets: d.diets, allergens: d.allergens, allergensChecked: true, avail: d.avail || 'always', availDays: d.avail === 'days' ? (d.availDays || []) : [], ingredients: [], steps: [], sponsors: [], challenge: d.challenge || null,
        tags: editing?.tags || [S.norm(d.category)],
      } : {
        kind: 'recipe',
        ...d,
        title: d.title.trim(), desc: d.desc.trim(), servings: Number(d.servings),
        prep: Number(d.prep), cook: Number(d.cook), time: Number(d.prep) + Number(d.cook),
        ingredients: d.ingredients.map((i) => ({ name: i.name.trim(), qty: Number(String(i.qty).replace(',', '.')), unit: i.unit })),
        steps: d.steps.map((s) => ({
          text: s.text.trim(), photo: s.photo,
          ...(s.title?.trim() ? { title: s.title.trim() } : {}),
          ...(Number(s.min) > 0 ? { min: Number(s.min) } : {}),
        })),
        sponsors: (d.sponsors || []).slice(0, S.MAX_SPONSORS),
        tags: editing?.tags || [S.norm(d.category)],
      };
      const rec = editing ? S.updateRecipe(editing.id, clean) : S.publish(clean);
      closeModal();
      if (!rec) { toast("Mémoire de l'appareil pleine : supprime une ancienne recette."); return; }
      if (editing) S.resetSteps(editing.id); // les étapes ont pu changer
      toast(editing ? 'Modifications enregistrées ✓' : isDish(d) ? 'Plat publié 🎉' : 'Recette publiée 🎉');
      go('#/r/' + rec.id);
    };
  }

  render();
}

/**
 * Lit une photo, refuse celles qui ne sont pas claires (trop petites, trop sombres, trop pâles),
 * puis la réduit (1000 px max, JPEG) pour tenir dans la mémoire de l'appareil.
 */
/** Lit une vidéo : 3 minutes au plus, 300 Mo au plus ; la range sur l'appareil (IndexedDB). */
export const VIDEO_MAX_S = 180;
export function readVideo(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('video/')) return reject(new Error("Ce fichier n'est pas une vidéo."));
    if (file.size > 300 * 1024 * 1024) return reject(new Error('Vidéo trop lourde (300 Mo au plus). Filme-la en qualité standard ou raccourcis-la.'));
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.muted = true;
    const fail = () => { URL.revokeObjectURL(url); reject(new Error('Impossible de lire cette vidéo sur cet appareil.')); };
    vid.onerror = fail;
    const check = async (dur) => {
      vid.ontimeupdate = null;
      URL.revokeObjectURL(url);
      if (!isFinite(dur) || dur <= 0) return fail();
      if (dur > VIDEO_MAX_S + 0.5) return reject(new Error(`Vidéo trop longue (${Math.round(dur)} s). Elle doit durer ${VIDEO_MAX_S} secondes au plus : coupe-la sur ton téléphone puis réessaie.`));
      const ref = await putVideo(file);
      if (!ref) return reject(new Error("Mémoire de l'appareil pleine : impossible de garder la vidéo."));
      resolve(ref);
    };
    vid.onloadedmetadata = () => {
      if (vid.duration !== Infinity) return check(vid.duration);
      // Certaines vidéos (WebM) n'annoncent pas leur durée : on saute à la fin pour la connaître
      vid.ontimeupdate = () => vid.duration !== Infinity && check(vid.duration);
      vid.currentTime = 1e9;
    };
    vid.src = url;
  });
}

export function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error("Ce fichier n'est pas une image."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      if (w0 < 480 || h0 < 360) return reject(new Error(`Photo trop petite (${w0} × ${h0} pixels). Il faut au moins 480 × 360 pour qu'on voie bien le résultat.`));
      const k = Math.min(1, 1000 / Math.max(w0, h0));
      const w = Math.round(w0 * k), h = Math.round(h0 * k);
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d');
      g.drawImage(img, 0, 0, w, h);
      // Luminosité moyenne sur un échantillon de pixels
      const px = g.getImageData(0, 0, w, h).data;
      let sum = 0, n = 0;
      for (let i = 0; i < px.length; i += 4 * 37) { sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; n++; }
      const lum = sum / n;
      if (lum < 45) return reject(new Error('Photo trop sombre : on ne distingue pas bien le résultat. Reprends-la près d’une fenêtre ou avec plus de lumière.'));
      if (lum > 240) return reject(new Error('Photo trop claire (surexposée) : on ne voit pas le détail. Reprends-la sans flash direct.'));
      cv.toBlob((b) => (b ? putPhoto(b).then(resolve) : reject(new Error('Impossible de lire cette image.'))), 'image/jpeg', 0.72);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Impossible de lire cette image.")); };
    img.src = url;
  });
}
