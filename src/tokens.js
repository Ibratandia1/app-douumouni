// Jetons Doumouni : monnaie de l'application, achetée par les utilisateurs.
// Les prix ne sont PAS encore fixés : il suffira de remplir `pricePerToken` (en €)
// ou `price` sur chaque pack. Tant que c'est null, l'interface affiche « Prix à fixer ».
// Aucun paiement réel dans cette version : les achats sont simulés.

export const TOKENS = {
  name: 'jeton',
  icon: '🪙',
  pricePerToken: null, // ex. 0.10 (€) — à fixer
  welcomeBonus: 10, // jetons offerts à la création du compte
  unlockCost: 15, // jetons pour débloquer UNE recette « Fans uniquement »
  tips: [5, 10, 25, 50], // montants proposés pour remercier un créateur
};

/** Packs vendus. `price` (€) l'emporte sur pricePerToken s'il est rempli. */
export const PACKS = [
  { id: 'p10', tokens: 10, bonus: 0, price: null },
  { id: 'p50', tokens: 50, bonus: 5, price: null, best: true },
  { id: 'p120', tokens: 120, bonus: 20, price: null },
  { id: 'p300', tokens: 300, bonus: 60, price: null },
];

/** Prix d'un pack en texte, ou « Prix à fixer ». */
export function packPrice(p) {
  const v = p.price ?? (TOKENS.pricePerToken != null ? p.tokens * TOKENS.pricePerToken : null);
  return v == null ? 'Prix à fixer' : v.toFixed(2).replace('.', ',') + ' €';
}

export const tok = (n) => `${n} ${TOKENS.name}${Math.abs(n) > 1 ? 's' : ''}`;
