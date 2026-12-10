import { ApiError, MockWalletApi } from '../api';

async function setup() {
  const api = new MockWalletApi();
  const a = await api.createWallet({ ownerName: 'Aïcha', phone: '+2290197000001' });
  const b = await api.createWallet({ ownerName: 'Koffi', phone: '+2290197000002' });
  return { api, a, b };
}

describe('MockWalletApi', () => {
  it('crée un portefeuille à 0 F CFA et refuse un numéro déjà utilisé', async () => {
    const { api, a } = await setup();
    expect(a.balance).toBe(0);
    await expect(api.createWallet({ ownerName: 'X', phone: a.phone })).rejects.toMatchObject({ status: 409 });
  });

  it('crédite, débite et garde le grand livre cohérent', async () => {
    const { api, a } = await setup();
    await api.deposit(a.id, { amount: 10_000 });
    await api.withdraw(a.id, { amount: 2_500 });
    expect((await api.getWallet(a.id)).balance).toBe(7_500);
    expect(await api.checkLedger(a.id)).toMatchObject({ consistent: true, ledgerBalance: 7_500 });
  });

  it('refuse un retrait supérieur au solde (pas de solde négatif)', async () => {
    const { api, a } = await setup();
    await api.deposit(a.id, { amount: 1_000 });
    await expect(api.withdraw(a.id, { amount: 1_001 })).rejects.toBeInstanceOf(ApiError);
    expect((await api.getWallet(a.id)).balance).toBe(1_000);
  });

  it('transfère entre deux portefeuilles sans créer ni perdre d’argent', async () => {
    const { api, a, b } = await setup();
    await api.deposit(a.id, { amount: 5_000 });
    await api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 3_000 });
    const [wa, wb] = await Promise.all([api.getWallet(a.id), api.getWallet(b.id)]);
    expect(wa.balance + wb.balance).toBe(5_000);
    expect(wb.balance).toBe(3_000);
    expect(await api.getTransactions(b.id)).toHaveLength(1);
  });

  it('bloque les opérations sur un portefeuille gelé', async () => {
    const { api, a } = await setup();
    api.freeze(a.id);
    await expect(api.deposit(a.id, { amount: 100 })).rejects.toMatchObject({ status: 422 });
  });

  it('refuse les montants non entiers', async () => {
    const { api, a } = await setup();
    await expect(api.deposit(a.id, { amount: 10.5 })).rejects.toMatchObject({ status: 400 });
  });
});
