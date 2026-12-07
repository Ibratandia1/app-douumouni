// « Avec mes ingrédients » : on dit ce qu'on a, Doumouni montre les recettes publiées les plus proches.
// Il n'invente jamais de recette : s'il n'y a rien de proche, il le dit.
import * as S from './store.js';
import { matchRecipes, DIETS } from './diet.js';
import { esc, $, toast, back, fmtTime } from './ui.js';
import { t } from './i18n.js';
import { icon } from './icons.js';

const QUICK = ['Œufs', 'Lait', 'Farine', 'Beurre', 'Tomates', 'Oignon', 'Ail', 'Riz', 'Pâtes', 'Poulet', 'Fromage', 'Citron', 'Pommes', 'Chocolat', 'Pois chiches', 'Carottes'];

export function fridgeView(v) {
  let list = S.pantry();
  let basics = S.pantryBasics();
  // Les noms des ingrédients en français ET dans la langue choisie (« eggs » trouve « Œufs »)
  const both = (r) => ({ ...r, ingredients: r.ingredients.map((i) => ({ ...i, name: `${i.name} ${t(i.name)}` })) });

  const draw = () => {
    const diets = S.diet();
    const pool = S.visibleRecipes().filter(S.suits);
    const res = list.length ? matchRecipes(pool.map(both), list, { basics }) : [];
    const byId = Object.fromEntries(S.recipes().map((r) => [r.id, r]));
    const lower = list.map((x) => x.toLowerCase());
    v.innerHTML = `
      <div class="top">${back('#/')}<h1>Avec mes ingrédients</h1></div>
      <p class="muted small" style="margin-top:-6px">Écris ce que tu as : Doumouni te montre les vraies recettes les plus proches.</p>
      <form class="row" id="add">
        <input class="in grow" name="x" placeholder="Ex. : œufs, tomates, riz…" aria-label="Ajouter un ingrédient" enterkeyhint="done" autocomplete="off">
        <button class="btn">Ajouter</button>
      </form>
      ${list.length ? `<div class="chips wrap" style="margin-top:10px">${list.map((x, i) => `<button class="chip on" data-rm="${i}" aria-label="Retirer ${esc(x)}"><span>${esc(x)}</span> ✕</button>`).join('')}</div>` : ''}
      <div class="small muted" style="margin:12px 0 6px">Ajout rapide</div>
      <div class="chips">${QUICK.filter((q) => !lower.includes(q.toLowerCase())).map((q) => `<button class="chip" data-quick="${esc(q)}">＋ ${esc(q)}</button>`).join('')}</div>
      <label class="row" style="margin-top:10px;cursor:pointer">
        <input type="checkbox" id="basics" ${basics ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent)">
        <span class="grow small">J'ai les basiques : sel, poivre, huile, eau</span>
      </label>
      <div class="small muted" style="margin:12px 0 6px">Mon régime</div>
      <div class="chips">${DIETS.map((d) => `<button class="chip ${diets.includes(d.id) ? 'on' : ''}" data-diet="${d.id}">${d.icon} ${d.label}</button>`).join('')}</div>

      <div class="section"><h2>Recettes proches</h2>${res.length ? `<span class="small muted">${res.length} recette${res.length > 1 ? 's' : ''}</span>` : ''}</div>
      ${!list.length
        ? `<div class="empty"><div class="big">${icon('basket', { size: 38 })}</div><p>Ajoute au moins un ingrédient pour voir les recettes proches.</p></div>`
        : !res.length
          ? `<div class="empty"><div class="big">${icon('search', { size: 38 })}</div><p><b>Aucune recette proche avec ces ingrédients.</b></p>
              <p class="small">Aucune vraie recette ne correspond encore. Ajoute un ou deux ingrédients, ou cherche un plat.</p>
              <a class="btn soft" href="#/recherche">${icon('search', { size: 18 })}<span>Chercher un plat</span></a></div>`
          : `<div class="stack">${res.map(({ r: m, have, missing }) => {
              const r = byId[m.id];
              return `<div class="card match">
                <a class="row" href="#/r/${esc(r.id)}">
                  <img src="${S.src(r.photo)}" alt="" loading="lazy">
                  <div class="grow">
                    <b>${esc(r.title)}</b>
                    <div class="small muted">⏱ ${fmtTime(r.time)} · ${have.length} / ${r.ingredients.length} ingrédients</div>
                    ${missing.length
                      ? `<div class="small miss">Il te manque : ${missing.map((i) => `<span class="tag">${esc(r.ingredients[i].name)}</span>`).join(' ')}</div>`
                      : '<div class="small have">✓ Tu as tout ce qu’il faut !</div>'}
                  </div>
                </a>
                ${missing.length ? `<button class="btn ghost sm" data-shop="${esc(r.id)}" style="margin-top:8px">${icon('cart', { size: 18 })}<span>Ajouter ce qui manque à ma liste</span></button>` : ''}
              </div>`;
            }).join('')}</div>`}`;
    const input = $('[name="x"]', v);
    $('#add', v).onsubmit = (e) => {
      e.preventDefault();
      const parts = input.value.split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
      if (!parts.length) return;
      list = [...list, ...parts];
      S.setPantry(list);
      list = S.pantry();
      draw();
      $('[name="x"]', v).focus();
    };
    $('#basics', v).onchange = (e) => { basics = e.target.checked; S.setPantry(list, basics); draw(); };
    v.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.rm !== undefined) { list.splice(+b.dataset.rm, 1); S.setPantry(list); draw(); }
      else if (b.dataset.quick) { list = [...list, b.dataset.quick]; S.setPantry(list); list = S.pantry(); draw(); }
      else if (b.dataset.diet) { S.toggleDiet(b.dataset.diet); draw(); }
      else if (b.dataset.shop) {
        const r = byId[b.dataset.shop];
        const m = res.find((x) => x.r.id === r.id);
        const n = S.addToShopping(r, r.servings, m.missing);
        toast(`${n} ingrédients ajoutés à ta liste (${r.servings} pers.)`);
      }
    };
  };
  draw();
}
