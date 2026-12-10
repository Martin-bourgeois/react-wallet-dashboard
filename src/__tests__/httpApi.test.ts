import { ApiError, HttpWalletApi } from '../api';

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
}

describe('HttpWalletApi', () => {
  it('envoie une Idempotency-Key unique sur chaque opération d’argent', async () => {
    const fetchFn = fakeFetch(201, { id: 't1' });
    const api = new HttpWalletApi('/api', fetchFn);
    await api.deposit('w1', { amount: 500 });
    await api.deposit('w1', { amount: 500 });
    const calls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls;
    const keys = calls.map(([, init]) => (init as RequestInit & { headers: Record<string, string> }).headers['Idempotency-Key']);
    expect(calls[0][0]).toBe('/api/wallets/w1/deposits');
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).not.toBe(keys[1]);
  });

  it('ne met pas de clé d’idempotence sur les lectures', async () => {
    const fetchFn = fakeFetch(200, { id: 'w1' });
    await new HttpWalletApi('/api', fetchFn).getWallet('w1');
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect((init as { headers: Record<string, string> }).headers['Idempotency-Key']).toBeUndefined();
  });

  it('transforme les erreurs de validation NestJS en message lisible', async () => {
    const api = new HttpWalletApi('/api', fakeFetch(400, { message: ['amount must be an integer', 'amount must not be less than 1'] }));
    const err = await api.withdraw('w1', { amount: 0 }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.message).toBe('amount must be an integer · amount must not be less than 1');
  });
});
