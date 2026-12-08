// Finitions : mode cuisine, avis, liste de courses, écran de bienvenue.
import { loc, lang, setLang, t, langChoices, LANGS } from './i18n.js';
import * as S from './store.js';
import { formatQty, UNIT_BY_ID, stepMinutes } from './rules.js';
import { esc, $, $$, toast, modal, closeModal, back } from './ui.js';
import { TOKENS, tok } from './tokens.js';
import { icon } from './icons.js';

// ---------------------------------------------------------------------------
// Mode cuisine : une étape à la fois, en grand, écran gardé allumé, minuteur.
// start = page de départ (0 = ingrédients, n = étape n) ; onChange est appelé en sortant (étapes faites).
export async function cookMode(r, servings, start = 0, onChange) {
  const k = servings / r.servings;
  const pages = [{ ings: true }, ...r.steps.map((s, i) => ({ ...s, n: i + 1 }))];
  let i = Math.max(0, Math.min(pages.length - 1, start));
  let timer = null;
  let peek = false; // ingrédients affichés au-dessus de l'étape (bouton panier en haut)
  let wake = null;
  // Lecture à voix haute : une fois lancée, chaque nouvelle étape est lue jusqu'à ce qu'on touche « Arrêter »
  const SAY = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voice = false;
  const sayText = () => {
    const p = pages[i];
    if (p.ings) return [t('Prépare tes ingrédients'), ...r.ingredients.map((g) => `${t(formatQty(g.qty, g.unit, k))} ${t(g.name)}`)].join('. ');
    return [`${t(`Étape ${p.n} sur ${r.steps.length}`)}`, p.title ? t(p.title) : '', t(p.text)].filter(Boolean).join('. ');
  };
  const speak = () => {
    if (!SAY) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(sayText());
    const want = { fr: 'fr-FR', en: 'en-US', es: 'es-ES' }[lang()] || 'fr-FR';
    u.lang = want;
    const v = speechSynthesis.getVoices().find((x) => x.lang?.replace('_', '-').startsWith(want.slice(0, 2)));
    if (v) u.voice = v;
    u.rate = 0.95;
    speechSynthesis.speak(u);
  };
  const hush = () => { if (SAY) speechSynthesis.cancel(); };
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* pas grave */ }

  const el = document.createElement('div');
  el.className = 'cook';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Mode cuisine');
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';

  const draw = () => {
    const p = pages[i];
    const mins = p.ings ? 0 : stepMinutes(p);
    const done = new Set(S.stepsDone(r.id));
    el.innerHTML = `
      <div class="cook-top">
        <button class="iconbtn" data-x aria-label="Quitter le mode cuisine">✕</button>
        <div class="grow center"><b>${esc(r.title)}</b><div class="small muted">${p.ings ? 'Préparation' : `Étape ${p.n} sur ${r.steps.length}`}</div></div>
        ${p.ings ? '<span style="width:44px"></span>' : `<button class="iconbtn ${peek ? 'on' : ''}" data-peek aria-pressed="${peek}" aria-label="Revoir les ingrédients">${icon('basket', { size: 22 })}</button>`}
      </div>
      <div class="cook-bar"><span style="width:${(i / (pages.length - 1)) * 100}%"></span></div>
      <div class="cook-steps" role="tablist" aria-label="Aller à une étape">
        <button class="${p.ings ? 'on' : ''}" data-page="0" aria-label="Ingrédients">${icon('basket', { size: 18 })}</button>
        ${r.steps.map((_, j) => `<button class="${i === j + 1 ? 'on' : ''} ${done.has(j) ? 'ok' : ''}" data-page="${j + 1}" aria-label="Étape ${j + 1}">${done.has(j) ? '✓' : j + 1}</button>`).join('')}
      </div>
      <div class="cook-body">
        ${p.ings
          ? `<h2 style="margin-bottom:10px">Prépare tes ingrédients <span class="muted small">(${servings} pers.)</span></h2>
             <ul class="ings">${r.ingredients.map((g) => `<li><span class="q">${esc(formatQty(g.qty, g.unit, k))}</span><span>${esc(g.name)}</span></li>`).join('')}</ul>
             ${S.note(r.id) ? `<div class="hint"><span class="ic">📝</span><span class="grow"><b>Ma note</b><br><span data-notr>${esc(S.note(r.id))}</span></span></div>` : ''}`
          : `${peek ? `<div class="card cook-peek"><b>Ingrédients <span class="muted small">(${servings} pers.)</span></b><ul class="ings">${r.ingredients.map((g) => `<li><span class="q">${esc(formatQty(g.qty, g.unit, k))}</span><span>${esc(g.name)}</span></li>`).join('')}</ul></div>` : ''}
             ${p.photo ? `<img src="${S.src(p.photo)}" alt="Résultat attendu de l'étape ${p.n}">` : ''}
             ${p.title ? `<h2 class="cook-title">${esc(p.title)}</h2>` : ''}
             <p class="cook-text">${esc(p.text)}</p>
             ${mins ? `<button class="btn soft block" data-timer="${mins}">${timer ? '⏱ Minuteur en cours…' : `⏱ Lancer un minuteur de ${mins} min`}</button>` : ''}
             <details class="moretimer"><summary>⏱ ${mins ? 'Autre durée' : 'Minuteur'}</summary>
               <div class="chips wrap">${[1, 3, 5, 10, 15, 20, 30, 45, 60].map((m) => `<button class="chip" data-timer="${m}">${m} min</button>`).join('')}</div>
             </details>`}
        <div id="tleft" class="center" style="font-size:2rem;font-weight:800;margin-top:10px"></div>
        ${SAY ? `<button class="btn ghost block cook-say ${voice ? 'on' : ''}" data-say aria-pressed="${voice}">${voice ? '⏹ Arrêter la lecture' : '🔊 Écouter à voix haute'}</button>` : ''}
      </div>
      <div class="cook-nav">
        <button class="btn ghost" data-prev ${i === 0 ? 'disabled' : ''}>← Précédent</button>
        ${i < pages.length - 1 ? `<button class="btn" data-next>${p.ings ? 'C’est parti →' : 'Étape faite →'}</button>` : '<button class="btn" data-end>🎉 Terminé</button>'}
      </div>`;
    tick();
    if (voice) speak();
  };

  let end = 0;
  const tick = () => {
    const t = $('#tleft', el);
    if (!t || !end) return;
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  const beep = () => {
    try {
      const ac = new AudioContext();
      [0, 0.35, 0.7].forEach((d) => {
        const o = ac.createOscillator(); const g = ac.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.25, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d + 0.3);
        o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.3);
      });
    } catch { /* pas de son */ }
    navigator.vibrate?.([300, 150, 300]);
  };
  const startTimer = (mins) => {
    clearInterval(timer);
    end = Date.now() + mins * 60000;
    timer = setInterval(() => {
      tick();
      if (Date.now() >= end) { clearInterval(timer); timer = null; end = 0; beep(); toast('⏱ Temps écoulé !'); const t = $('#tleft', el); if (t) t.textContent = '✓'; }
    }, 500);
    draw();
  };
  const close = () => {
    clearInterval(timer);
    voice = false;
    hush();
    wake?.release?.().catch(() => {});
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    el.remove();
    onChange?.();
  };
  // « Étape faite » : on la coche, pour pouvoir reprendre plus tard au bon endroit
  const markDone = () => { const p = pages[i]; if (!p.ings) S.setStepDone(r.id, p.n - 1, true); };
  const go = (d) => { i = Math.max(0, Math.min(pages.length - 1, i + d)); draw(); el.querySelector('.cook-body').scrollTop = 0; };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-x')) close();
    else if (b.hasAttribute('data-peek')) { peek = !peek; draw(); el.querySelector('.cook-body').scrollTop = 0; }
    else if (b.hasAttribute('data-next')) { markDone(); go(1); }
    else if (b.hasAttribute('data-end')) { markDone(); toast('🎉 Bon appétit !'); close(); if (!S.isMine(r) && !S.hasCooked(r.id)) setTimeout(() => document.getElementById('cooked')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300); }
    else if (b.dataset.page !== undefined) { i = +b.dataset.page; draw(); el.querySelector('.cook-body').scrollTop = 0; }
    else if (b.hasAttribute('data-prev')) go(-1);
    else if (b.dataset.timer) startTimer(+b.dataset.timer);
    else if (b.hasAttribute('data-say')) { voice = !voice; if (voice) { speak(); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.textContent = t('⏹ Arrêter la lecture'); } else { hush(); b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.textContent = t('🔊 Écouter à voix haute'); } }
  });
  let x0 = null;
  el.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
  el.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
    x0 = null;
  });
  draw();
}

// ---------------------------------------------------------------------------
// Avis : note sur 5 + commentaire, un par compte et par recette.
const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

export function reviewsBlock(box, r, onChange) {
  let pick = S.myReview(r.id)?.rating || 0;
  const draw = () => {
    const list = S.reviews(r.id);
    const rt = S.rating(r.id);
    const mine = S.myReview(r.id);
    const canReview = S.canReview(r);
    const closed = S.loggedIn() && !S.isMine(r) && !canReview;
    box.innerHTML = `
      <div class="section"><h2>Avis</h2>${rt ? `<span class="stars">${stars(rt.avg)} <b>${rt.avg.toFixed(1).replace('.', ',')}</b> <span class="muted small">(${rt.n})</span></span>` : ''}</div>
      ${canReview ? `<form class="card stack" id="rv">
          <b>${mine ? 'Ton avis' : 'Tu as réalisé cette recette ?'}</b>
          <div class="starpick" role="radiogroup" aria-label="Note">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" class="${n <= pick ? 'on' : ''}" aria-label="${n} étoile${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
          <textarea class="in" name="text" maxlength="500" placeholder="Raconte comment ça s'est passé (facultatif)">${esc(mine?.text || '')}</textarea>
          <div class="row"><button class="btn grow" ${pick ? '' : 'disabled'}>${mine ? 'Mettre à jour' : 'Publier mon avis'}</button>${mine ? '<button type="button" class="btn ghost" id="rvdel">Supprimer</button>' : ''}</div>
        </form>`
      : closed ? `<p class="small muted card">${S.privacyOf(r.creator).reviews === 'nobody' ? 'Le créateur a désactivé les avis sur ses recettes.' : 'Seules les personnes qui suivent ce créateur peuvent donner un avis.'}</p>`
      : !S.loggedIn() ? `<a class="card row" href="#/compte?next=${encodeURIComponent('#/r/' + r.id)}"><span style="font-size:1.4rem">⭐</span><span class="grow small">Connecte-toi pour donner ton avis sur cette recette.</span><span class="muted">›</span></a>` : ''}
      <div class="stack" style="margin-top:10px">
        ${list.length ? list.map((x) => `<div class="card" style="padding:12px 14px">
            <div class="row"><b class="grow">${esc(x.name)}${x.by === S.account()?.id ? ' <span class="badge mine">Toi</span>' : ''}</b><span class="stars small">${stars(x.rating)}</span></div>
            ${x.text ? `<p style="margin:6px 0 0">${esc(x.text)}</p>` : ''}
            <div class="small muted" style="margin-top:4px">${new Date(x.at).toLocaleDateString(loc())}</div>
          </div>`).join('')
        : '<p class="muted small">Pas encore d’avis. Sois la première personne à donner le tien !</p>'}
      </div>`;
    const f = $('#rv', box);
    if (!f) return;
    $$('[data-star]', f).forEach((b) => (b.onclick = () => { pick = +b.dataset.star; draw(); }));
    f.onsubmit = (e) => {
      e.preventDefault();
      if (!pick) return;
      S.addReview(r.id, pick, f.text.value);
      toast('Merci pour ton avis ⭐');
      draw();
      onChange?.();
    };
    const del = $('#rvdel', f);
    if (del) del.onclick = () => { S.deleteReview(r.id); pick = 0; toast('Avis supprimé'); draw(); onChange?.(); };
  };
  draw();
}

// ---------------------------------------------------------------------------
// Liste de courses.
// ---------------------------------------------------------------------------
// Écran de bienvenue (une seule fois par appareil).
const SEEN = 'doumouni.welcome';
export function onboarding() {
  let seen = false;
  try { seen = !!localStorage.getItem(SEEN); } catch { /* navigation privée */ }
  if (seen) return;
  // Écrans courts : ce qu'est l'appli, à quoi sert chaque onglet, puis les outils
  const slides = [
    { ic: 'chef', t: 'Bienvenue sur Doumouni', p: 'Des recettes publiées par de vrais créateurs, avec les quantités exactes et des étapes claires.' },
    { ic: 'home', tab: 'Accueil', t: 'Trouve quoi cuisiner', p: 'Cherche un plat ou un ingrédient. « Avec mes ingrédients » te montre ce que tu peux faire avec ce que tu as.' },
    { ic: 'play', tab: 'Fil', t: 'Regarde et trouve où manger', p: 'Glisse vers le haut pour la vidéo suivante. Dans « Où manger » : des restaurants et de la cuisine maison, avec leurs plats, leurs prix et leurs horaires.' },
    { ic: 'plus', tab: 'Publier', t: 'Partage tes recettes', p: 'Ajoute la photo du plat, les ingrédients et les étapes. La vidéo et les photos des étapes sont en plus, si tu veux.' },
    { ic: 'heart', tab: 'Favoris', t: 'Cuisine pas à pas', p: 'Touche le cœur pour garder une recette. Le mode cuisine affiche une étape à la fois, en grand, avec un minuteur.' },
    { ic: 'cart', tab: 'Moi', t: 'Fais tes courses', p: 'Dans Moi → Courses, cherche un produit et choisis la quantité. Ta liste et tes dernières recettes enregistrées marchent même sans internet.' },
    { ic: 'cup', t: 'Tes outils de cuisine', p: 'Dans les paramètres : un convertisseur pour la température du four (°C / °F), les poids, et les volumes en grammes. Et tu peux cacher les aliments que tu ne manges pas.' },
  ];
  let i = 0;
  const done = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* */ } closeModal(); };
  const draw = () => {
    const s = slides[i];
    const last = i === slides.length - 1;
    const m = modal(`<div class="onb">
        <div class="onb-top"><span class="small muted">${i + 1} / ${slides.length}</span>${last ? '' : '<button class="onb-skip" id="skip">Passer</button>'}</div>
        <div class="onb-art"><span class="onb-ic">${icon(s.ic, { size: 46 })}</span>${s.tab ? `<span class="onb-tab">${icon(s.ic, { size: 16 })}<span>Onglet « ${s.tab} »</span></span>` : ''}</div>
        <h2>${s.t}</h2>
        <p class="onb-p">${s.p}</p>
        ${i === 0 ? (() => { const L = langChoices(); return `<div class="chips onb-lang">${L.main.map((l) => `<button class="chip ${lang() === l ? 'on' : ''}" data-lang="${l}">${LANGS[l]}</button>`).join('')}${L.others.length ? `<button class="chip onb-more" data-langmore>🌐 ${t('Autres langues')}</button>` : ''}</div><div class="chips onb-lang onb-others" hidden>${L.others.map((l) => `<button class="chip" data-lang="${l}">${LANGS[l]}</button>`).join('')}</div>`; })() : ''}
        <div class="dots">${slides.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
        ${last
          ? `<a class="btn block" href="#/compte" id="acc">Créer mon compte</a><span class="small muted onb-gift">${tok(TOKENS.welcomeBonus)} offerts à l’inscription</span><button class="btn ghost block" id="skip">Découvrir sans compte</button>`
          : `<div class="onb-nav">${i ? '<button class="btn ghost" id="pv">Retour</button>' : ''}<button class="btn" id="nx">${i ? 'Suivant' : 'C’est parti'}</button></div>`}
      </div>`);
    m.onclick = null; // on ne ferme pas en touchant à côté
    m.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => b.dataset.lang !== lang() && setLang(b.dataset.lang)));
    m.querySelector('[data-langmore]')?.addEventListener('click', (e) => { m.querySelector('.onb-others').hidden = false; e.currentTarget.remove(); });
    const go = (d) => { const n = i + d; if (n >= 0 && n < slides.length) { i = n; draw(); } };
    const nx = $('#nx', m); if (nx) nx.onclick = () => go(1);
    const pv = $('#pv', m); if (pv) pv.onclick = () => go(-1);
    m.querySelectorAll('#skip').forEach((b) => (b.onclick = done));
    const acc = $('#acc', m); if (acc) acc.onclick = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* */ } };
    // Glisser à gauche / à droite pour changer d'écran
    const sheet = m.querySelector('.onb');
    let x0 = null;
    sheet.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    sheet.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
  };
  draw();
}
