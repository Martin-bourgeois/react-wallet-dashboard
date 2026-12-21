import { ApiError, HttpWalletApi } from '../api';

/** Clé d'idempotence fraîche pour chaque appel de test */
let keySeq = 0;
const k = () => `cle-test-${++keySeq}`;

type Call = [string, RequestInit & { headers: Record<string, string> }];

function fakeFetch(status: number, body: unknown) {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
  return { fn, asFetch: fn as unknown as typeof fetch };
}

const callsOf = (fn: ReturnType<typeof fakeFetch>['fn']) => fn.mock.calls as unknown as Call[];

describe('HttpWalletApi', () => {
  it('envoie la clé de caisse dans X-Api-Key sur chaque requête', async () => {
    const { fn, asFetch } = fakeFetch(200, { id: 'w1' });
    await new HttpWalletApi('/api', 'cle-caisse-2026', asFetch).getWallet('w1');
    expect(callsOf(fn)[0][1].headers['X-Api-Key']).toBe('cle-caisse-2026');
  });

  it('envoie une Idempotency-Key unique sur chaque opération d’argent', async () => {
    const { fn, asFetch } = fakeFetch(201, { id: 't1' });
    const api = new HttpWalletApi('/api', 'cle-caisse-2026', asFetch);
    await api.deposit('w1', { amount: 500 }, k());
    await api.deposit('w1', { amount: 500 }, k());
    const calls = callsOf(fn);
    expect(calls[0][0]).toBe('/api/wallets/w1/deposits');
    expect(calls[0][1].headers['Idempotency-Key']).toBeTruthy();
    expect(calls[0][1].headers['Idempotency-Key']).not.toBe(calls[1][1].headers['Idempotency-Key']);
  });

  it('ne met pas de clé d’idempotence sur les lectures', async () => {
    const { fn, asFetch } = fakeFetch(200, { id: 'w1' });
    await new HttpWalletApi('/api', 'cle-caisse-2026', asFetch).getWallet('w1');
    expect(callsOf(fn)[0][1].headers['Idempotency-Key']).toBeUndefined();
  });

  it('envoie la confirmation d’identité, le plafond et le remboursement sur les bonnes routes', async () => {
    const { fn, asFetch } = fakeFetch(201, { id: 'x' });
    const api = new HttpWalletApi('/api', 'cle-caisse-2026', asFetch);
    await api.verifyWallet('w1', 'Awa Dossou');
    await api.setDailyLimit('w1', 250000);
    await api.refund('t1', { amount: 2000 }, k());
    const [verify, limit, refund] = callsOf(fn);
    expect(verify[0]).toBe('/api/wallets/w1/verification');
    expect(JSON.parse(verify[1].body as string)).toEqual({ ownerName: 'Awa Dossou' });
    expect(limit[0]).toBe('/api/wallets/w1/daily-limit');
    expect(limit[1].method).toBe('PUT');
    expect(refund[0]).toBe('/api/transactions/t1/refunds');
    expect(refund[1].headers['Idempotency-Key']).toBeTruthy();
  });

  it('transforme les erreurs de validation NestJS en message lisible', async () => {
    const api = new HttpWalletApi('/api', 'cle-caisse-2026', fakeFetch(400, { message: ['amount must be an integer', 'amount must not be less than 1'] }).asFetch);
    const err = await api.withdraw('w1', { amount: 0 }, k()).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.message).toBe('amount must be an integer · amount must not be less than 1');
  });

  it('signale une clé refusée (401) par un message de reconnexion', async () => {
    const api = new HttpWalletApi('/api', 'mauvaise-cle', fakeFetch(401, { message: 'Unauthorized' }).asFetch);
    await expect(api.listAudit()).rejects.toMatchObject({ status: 401, message: expect.stringContaining('Reconnectez-vous') });
  });

  it('transmet la clé fournie par l’appelant, telle quelle, pour une relance de la même saisie', async () => {
    const { fn, asFetch } = fakeFetch(201, { id: 't1' });
    const api = new HttpWalletApi('/api', 'cle-caisse-2026', asFetch);
    await api.transfer({ fromWalletId: 'a', toWalletId: 'b', amount: 500 }, 'cle-saisie-1');
    await api.transfer({ fromWalletId: 'a', toWalletId: 'b', amount: 500 }, 'cle-saisie-1');
    const [first, second] = callsOf(fn);
    expect(first[1].headers['Idempotency-Key']).toBe('cle-saisie-1');
    expect(second[1].headers['Idempotency-Key']).toBe('cle-saisie-1');
  });
});
