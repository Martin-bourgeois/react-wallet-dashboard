/** Formate un montant entier en francs CFA, ex. 12500 → « 12 500 F CFA ». */
export function formatXof(amount: number): string {
  // Intl insère une espace insécable fine : on la remplace par une espace simple
  // pour un rendu identique partout (et des tests lisibles).
  const n = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
    .format(amount)
    .replace(/[  ]/g, ' ');
  return `${n} F CFA`;
}

/** Valide un numéro au format international E.164, comme le fait l'API. */
export function isE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

/** Lit une saisie utilisateur et renvoie un montant entier positif, ou null. */
export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[\s  ]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n >= 1 && n <= 10_000_000 ? n : null;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
