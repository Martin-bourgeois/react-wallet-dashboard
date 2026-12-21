/**
 * Une clé par intention utilisateur. Si la même intention est renvoyée (double clic, relance
 * après une coupure), l'API rejoue le résultat au lieu de débiter une seconde fois.
 */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/**
 * Garde la clé d'une intention tant que sa signature ne change pas : modifier le montant,
 * la référence ou le destinataire crée une nouvelle intention, donc une nouvelle clé.
 */
export class IdempotencyKeys {
  private current: { signature: string; key: string } | null = null;

  keyFor(signature: string): string {
    if (this.current?.signature !== signature) {
      this.current = { signature, key: newIdempotencyKey() };
    }
    return this.current.key;
  }

  /** À appeler après un succès : la prochaine opération aura une nouvelle clé */
  reset(): void {
    this.current = null;
  }
}
