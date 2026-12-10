const KEY = 'wallet-dashboard:ids';

/** Liste des portefeuilles suivis dans ce navigateur (l'API n'expose pas de liste globale). */
export function loadIds(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const ids = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveIds(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* navigation privée : on garde la liste en mémoire uniquement */
  }
}
