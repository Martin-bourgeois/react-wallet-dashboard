import { ApiError, MockWalletApi } from '../api';

/** Clé d'idempotence fraîche pour chaque appel de test */
let keySeq = 0;
const k = () => `cle-test-${++keySeq}`;

async function setup() {
  const api = new MockWalletApi();
  const a = await api.createWallet({ ownerName: 'Aïcha Dossou', phone: '+2290197000001' });
  const b = await api.createWallet({ ownerName: 'Koffi Mensah', phone: '+2290197000002' });
  return { api, a, b };
}

/** Portefeuille dont l'identité a été confirmée par la caisse */
async function verified(api: MockWalletApi, phone: string, name: string) {
  const w = await api.createWallet({ ownerName: name, phone });
  return api.verifyWallet(w.id, name);
}

describe('MockWalletApi', () => {
  it('crée un portefeuille à 0 F CFA, non vérifié, et refuse un numéro déjà utilisé', async () => {
    const { api, a } = await setup();
    expect(a).toMatchObject({ balance: 0, verifiedAt: null, dailyLimit: null });
    await expect(api.createWallet({ ownerName: 'X', phone: a.phone })).rejects.toMatchObject({ status: 409 });
  });

  it('crédite, débite et garde le grand livre cohérent', async () => {
    const { api, a } = await setup();
    await api.deposit(a.id, { amount: 10_000 }, k());
    await api.withdraw(a.id, { amount: 2_500 }, k());
    expect((await api.getWallet(a.id)).balance).toBe(7_500);
    expect(await api.checkLedger(a.id)).toMatchObject({ consistent: true, ledgerBalance: 7_500 });
  });

  it('refuse un retrait supérieur au solde (pas de solde négatif)', async () => {
    const { api, a } = await setup();
    await api.deposit(a.id, { amount: 1_000 }, k());
    await expect(api.withdraw(a.id, { amount: 1_001 }, k())).rejects.toBeInstanceOf(ApiError);
    expect((await api.getWallet(a.id)).balance).toBe(1_000);
  });

  it('refuse de payer un destinataire non vérifié, sans débiter la caisse', async () => {
    const { api, a, b } = await setup();
    await api.deposit(a.id, { amount: 5_000 }, k());
    await expect(api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 1_000 }, k())).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining('pas d’identité vérifiée'),
    });
    expect((await api.getWallet(a.id)).balance).toBe(5_000);
    expect((await api.listAudit()).map((e) => e.kind)).toContain('RECIPIENT_NOT_VERIFIED');
  });

  it('confirme l’identité malgré la casse et les accents, mais refuse un autre nom', async () => {
    const { api, b } = await setup();
    await expect(api.verifyWallet(b.id, 'Koffi Dossou')).rejects.toMatchObject({ status: 422 });
    const ok = await api.verifyWallet(b.id, '  koffi   MENSAH ');
    expect(ok.verifiedAt).not.toBeNull();
  });

  it('transfère entre deux portefeuilles vérifiés sans créer ni perdre d’argent', async () => {
    const { api, a } = await setup();
    const b = await verified(api, '+2290197000003', 'Awa');
    await api.deposit(a.id, { amount: 5_000 }, k());
    await api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 3_000 }, k());
    const [wa, wb] = await Promise.all([api.getWallet(a.id), api.getWallet(b.id)]);
    expect(wa.balance + wb.balance).toBe(5_000);
    expect(wb.balance).toBe(3_000);
  });

  it('applique le plafond journalier : un dépassement est refusé et journalisé', async () => {
    const { api, a } = await setup();
    const b = await verified(api, '+2290197000004', 'Awa');
    await api.deposit(a.id, { amount: 100_000 }, k());
    await api.setDailyLimit(a.id, 30_000);
    await api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 20_000 }, k());
    await expect(api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 15_000 }, k())).rejects.toMatchObject({
      message: expect.stringContaining('Plafond journalier dépassé'),
    });
    expect((await api.getWallet(a.id)).balance).toBe(80_000);
    expect((await api.listAudit({ kind: 'DAILY_LIMIT_REFUSED' }))).toHaveLength(1);
  });

  it('rembourse un transfert par une écriture inverse, sans effacer l’original', async () => {
    const { api, a } = await setup();
    await api.verifyWallet(a.id, 'Aïcha Dossou'); // la caisse elle-même doit être vérifiée pour recevoir un remboursement
    const b = await verified(api, '+2290197000005', 'Awa');
    await api.deposit(a.id, { amount: 10_000 }, k());
    const payment = await api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 6_000 }, k());

    const refund = await api.refund(payment.id, { amount: 2_000, reference: 'Pesée erronée' }, k());
    expect(refund).toMatchObject({ type: 'REFUND', amount: 2_000, refundOfId: payment.id, fromWalletId: b.id, toWalletId: a.id });
    const original = (await api.getTransactions(a.id)).find((t) => t.id === payment.id);
    expect(original).toMatchObject({ amount: 6_000, refundedAmount: 2_000 });
    expect((await api.getWallet(a.id)).balance).toBe(6_000);
  });

  it('ne rembourse jamais plus que le reste, et refuse un transfert déjà remboursé', async () => {
    const { api, a } = await setup();
    await api.verifyWallet(a.id, 'Aïcha Dossou');
    const b = await verified(api, '+2290197000006', 'Awa');
    await api.deposit(a.id, { amount: 10_000 }, k());
    const payment = await api.transfer({ fromWalletId: a.id, toWalletId: b.id, amount: 4_000 }, k());
    await expect(api.refund(payment.id, { amount: 4_001 }, k())).rejects.toMatchObject({ status: 422 });
    await api.refund(payment.id, {}, k());
    await expect(api.refund(payment.id, {}, k())).rejects.toMatchObject({ message: expect.stringContaining('entièrement remboursé') });
  });

  it('bloque les opérations sur un portefeuille gelé', async () => {
    const { api, a } = await setup();
    api.freeze(a.id);
    await expect(api.deposit(a.id, { amount: 100 }, k())).rejects.toMatchObject({ status: 422 });
  });

  it('refuse les montants non entiers', async () => {
    const { api, a } = await setup();
    await expect(api.deposit(a.id, { amount: 10.5 }, k())).rejects.toMatchObject({ status: 400 });
  });

  it('une même clé d’idempotence rejoue le résultat sans débiter deux fois', async () => {
    const { api, a } = await setup();
    const first = await api.deposit(a.id, { amount: 1_000 }, 'cle-rejeu');
    const again = await api.deposit(a.id, { amount: 1_000 }, 'cle-rejeu');
    expect(again.id).toBe(first.id);
    expect((await api.getWallet(a.id)).balance).toBe(1_000);
  });

  it('refuse une clé déjà utilisée pour une autre opération (409)', async () => {
    const { api, a } = await setup();
    await api.deposit(a.id, { amount: 1_000 }, 'cle-partagee');
    await expect(api.deposit(a.id, { amount: 2_000 }, 'cle-partagee')).rejects.toMatchObject({ status: 409 });
    expect((await api.getWallet(a.id)).balance).toBe(1_000);
  });

  it('une opération échouée libère sa clé : la reprise avec la même clé réussit', async () => {
    const { api, a } = await setup();
    await expect(api.withdraw(a.id, { amount: 500 }, 'cle-reprise')).rejects.toMatchObject({ status: 422 });
    await api.deposit(a.id, { amount: 2_000 }, k());
    const retried = await api.withdraw(a.id, { amount: 500 }, 'cle-reprise');
    expect(retried.type).toBe('WITHDRAWAL');
    expect((await api.getWallet(a.id)).balance).toBe(1_500);
  });

  it('deux envois simultanés de la même clé ne produisent qu’un seul mouvement', async () => {
    const { api, a } = await setup();
    const [x, y] = await Promise.all([
      api.deposit(a.id, { amount: 700 }, 'cle-simultanee'),
      api.deposit(a.id, { amount: 700 }, 'cle-simultanee'),
    ]);
    expect(x.id).toBe(y.id);
    expect((await api.getWallet(a.id)).balance).toBe(700);
  });
});
