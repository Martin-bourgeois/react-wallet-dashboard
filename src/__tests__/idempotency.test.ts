import { IdempotencyKeys, newIdempotencyKey } from '../api/idempotency';

describe('IdempotencyKeys', () => {
  it('garde la même clé tant que la saisie ne change pas (relance après erreur)', () => {
    const keys = new IdempotencyKeys();
    const first = keys.keyFor('deposit|w1|500|');
    expect(keys.keyFor('deposit|w1|500|')).toBe(first);
  });

  it('change de clé dès que la saisie change (montant, référence, destinataire)', () => {
    const keys = new IdempotencyKeys();
    const first = keys.keyFor('deposit|w1|500|');
    expect(keys.keyFor('deposit|w1|600|')).not.toBe(first);
  });

  it('après un succès, la saisie suivante identique reçoit une nouvelle clé', () => {
    const keys = new IdempotencyKeys();
    const first = keys.keyFor('deposit|w1|500|');
    keys.reset();
    expect(keys.keyFor('deposit|w1|500|')).not.toBe(first);
  });

  it('produit des clés uniques', () => {
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
  });
});
