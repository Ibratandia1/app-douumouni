// Écrans « Soutenir un créateur » et « Espace marques » (maquettes : aucun paiement réel).
import { loc } from './i18n.js';
import * as S from './store.js';
import { SPONSORS, SPONSOR_CATEGORIES, BRAND_PLANS } from './data.js';
import { esc, $, toast, modal, closeModal, euro, back } from './ui.js';
import { tipSheet } from './wallet.js';
const SIM = '<div class="sim">🧪 Simulation : les prix ne sont pas encore fixés et aucun paiement n’est encaissé.</div>';

// L'abonnement fan est retiré au lancement (on pourra le remettre plus tard) :
// « Soutenir » = offrir des jetons au créateur, depuis sa page.
export function supportView(v, id) {
  const c = S.creator(id);
  location.hash = c ? '#/c/' + id : '#/';
  if (c && id !== S.meId()) setTimeout(() => tipSheet(id), 120);
}

export function brandsView(v) {
  const all = S.recipes();
  const usedIn = (id) => all.filter((r) => S.sponsorsOf(r).some((x) => x.id === id));
  v.innerHTML = `
    <div class="top">${back('#/moi')}<h1>Espace marques</h1></div>
    <p class="muted">Les marques d'ingrédients (sel, épices, condiments, conserves, huiles, farines, crèmerie…) peuvent être présentées dans les recettes. <b>Une marque n'apparaît que si elle paie une campagne.</b> C'est une source de revenus pour les créateurs.</p>
    ${SIM}

    <div class="section"><h2>Formules pour les marques</h2></div>
    <div class="plans">${BRAND_PLANS.map((p) => `
      <div class="plan"><div class="grow"><b>${esc(p.name)}</b><div class="small muted">${esc(p.desc)}</div></div>
        <div class="center"><div class="price">${p.price} €</div><div class="small muted">/ ${p.per}</div></div></div>`).join('')}</div>

    <div class="section"><h2>Les règles du sponsoring</h2></div>
    <div class="card small stack">
      <div>💶 <b>Payé = visible.</b> Campagne terminée ou non payée : la marque disparaît automatiquement des recettes et de l'accueil.</div>
      <div>🏷️ Toujours signalé par le badge <span class="badge sponsor">Sponsorisé</span>, à côté de l'ingrédient.</div>
      <div>✋ Le créateur choisit les marques qu'il accepte, ${S.MAX_SPONSORS} ingrédients sponsorisés au plus par recette, une marque par ingrédient.</div>
      <div>⚖️ La marque ne change ni les quantités ni les étapes : la recette reste celle du créateur.</div>
    </div>

    <div class="section"><h2>Marques par catégorie</h2></div>
    <div class="stack">${SPONSOR_CATEGORIES.map((cat) => {
      const brands = SPONSORS.filter((s) => s.cat === cat.id);
      if (!brands.length) return '';
      return `<div class="card stack"><b>${cat.icon} ${esc(cat.label)}</b>
        ${brands.map((s) => {
          const c = S.campaign(s.id);
          const used = usedIn(s.id);
          return `<div class="row" style="align-items:flex-start;opacity:${c ? 1 : 0.55}">
            <div class="brand-dot" style="background:${s.color};width:34px;height:34px">${esc(s.brand[0])}</div>
            <div class="grow small"><b>${esc(s.brand)}</b> · ${esc(s.product)}
              <div class="muted">Ingrédients : ${s.matches.map(esc).join(', ')}</div>
              ${c ? `<div><span class="badge mine">Campagne payée · jusqu'au ${new Date(c.paidUntil).toLocaleDateString(loc())}</span> ${c.plan === 'une' ? '<span class="badge sponsor">À la une</span>' : ''}</div>`
                  : '<div><span class="badge" style="background:var(--line);color:var(--muted)">Pas de campagne · invisible</span></div>'}
              ${c && used.length ? `<div>${used.map((r) => `<a href="#/r/${r.id}" style="text-decoration:underline">${esc(r.title)}</a>`).join(', ')}</div>` : ''}
            </div></div>`;
        }).join('')}</div>`;
    }).join('')}</div>

    <div class="section"><h2>Aperçu d'un emplacement</h2></div>
    <div class="card" style="padding:4px 16px">
      <ul class="ings"><li><span class="q">1 pincée(s)</span><span class="grow">Sel fin<span class="sp"><span class="badge sponsor">Votre marque · Sponsorisé ⓘ</span></span></span></li></ul>
    </div>
    <button class="btn block" style="margin-top:16px" id="contact">Devenir marque partenaire</button>`;
  $('#contact', v).onclick = () => toast('Bientôt disponible : le paiement des campagnes arrive dans une prochaine version.');
}
