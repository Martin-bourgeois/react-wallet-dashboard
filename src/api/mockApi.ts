import type {
  AmountInput,
  AuditEvent,
  AuditKind,
  LedgerCheck,
  NewWallet,
  RefundInput,
  Transaction,
  TransferInput,
  Wallet,
} from '../types';
import { isE164 } from '../format';
import { ApiError, type WalletApi } from './WalletApi';

const MAX_AMOUNT = 10_000_000;

/** Nom comparé sans casse, sans accents et sans espaces multiples (comme l'API). */
export function sameName(a: string, b: string): boolean {
  const normalize = (v: string) =>
    v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  return normalize(a) === normalize(b);
}

/**
 * API simulée en mémoire, avec les mêmes règles que le back-end :
 * montants entiers, solde jamais négatif, numéro unique, portefeuille gelé bloqué,
 * destinataire vérifié, plafond journalier, remboursement plafonné et journal des contrôles.
 * Sert au mode démo (aucun serveur à lancer) et aux tests.
 */
export class MockWalletApi implements WalletApi {
  private wallets = new Map<string, Wallet>();
  private transactions: Transaction[] = [];
  private audit: AuditEvent[] = [];
  /** Sorties du jour par portefeuille (jour UTC), pour le plafond */
  private outflows = new Map<string, { day: string; amount: number }>();
  /** Opérations par clé d'idempotence, comme la contrainte UNIQUE de l'API */
  private operations = new Map<string, { signature: string; result: Promise<Transaction> }>();

  constructor(private readonly latencyMs = 0) {}

  private async tick() {
    if (this.latencyMs) await new Promise((r) => setTimeout(r, this.latencyMs));
  }

  private find(id: string): Wallet {
    const w = this.wallets.get(id);
    if (!w) throw new ApiError('Portefeuille introuvable', 404);
    return w;
  }

  private assertAmount({ amount }: AmountInput) {
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT) {
      throw new ApiError(`Le montant doit être un entier entre 1 et ${MAX_AMOUNT.toLocaleString('fr-FR')} XOF`, 400);
    }
  }

  private assertActive(w: Wallet) {
    if (w.status !== 'ACTIVE') throw new ApiError('Portefeuille gelé', 422);
  }

  private assertCanReceive(w: Wallet) {
    this.assertActive(w);
    if (!w.verifiedAt) {
      this.log('RECIPIENT_NOT_VERIFIED', w.id, 'Destinataire non vérifié');
      throw new ApiError('Le destinataire n’a pas d’identité vérifiée : paiement refusé', 422);
    }
  }

  private todayOutflow(w: Wallet): number {
    const day = new Date().toISOString().slice(0, 10);
    const entry = this.outflows.get(w.id);
    return entry && entry.day === day ? entry.amount : 0;
  }

  /** Vérifie le plafond journalier avant toute sortie. */
  private assertWithinLimit(w: Wallet, amount: number) {
    if (w.dailyLimit === null) return;
    const spent = this.todayOutflow(w);
    if (spent + amount > w.dailyLimit) {
      const message = `Plafond journalier dépassé : ${w.dailyLimit} XOF par jour, ${spent} XOF déjà sortis aujourd’hui`;
      this.log('DAILY_LIMIT_REFUSED', w.id, message);
      throw new ApiError(message, 422);
    }
  }

  private recordOutflow(w: Wallet, amount: number) {
    const day = new Date().toISOString().slice(0, 10);
    this.outflows.set(w.id, { day, amount: this.todayOutflow(w) + amount });
  }

  private log(kind: AuditKind, walletId: string | null, detail: string) {
    this.audit.unshift({ id: crypto.randomUUID(), kind, walletId, detail, createdAt: new Date().toISOString() });
  }

  private record(t: Omit<Transaction, 'id' | 'status' | 'currency' | 'createdAt' | 'refundedAmount' | 'refundOfId'> & {
    refundOfId?: string | null;
  }): Transaction {
    const tx: Transaction = {
      ...t,
      id: crypto.randomUUID(),
      status: 'COMPLETED',
      currency: 'XOF',
      refundOfId: t.refundOfId ?? null,
      refundedAmount: 0,
      createdAt: new Date().toISOString(),
    };
    this.transactions.unshift(tx);
    return tx;
  }

  private touch(w: Wallet, delta: number) {
    w.balance += delta;
    w.updatedAt = new Date().toISOString();
  }

  /**
   * Même règle que l'API : une clé déjà utilisée rejoue le résultat initial, une clé utilisée
   * pour une autre opération est refusée (409), et une opération qui échoue libère sa clé.
   */
  private once(key: string, signature: string, run: () => Promise<Transaction>): Promise<Transaction> {
    const known = this.operations.get(key);
    if (known) {
      if (known.signature !== signature) {
        return Promise.reject(new ApiError('Cette clé d’idempotence a déjà été utilisée pour une autre opération', 409));
      }
      return known.result.then((tx) => ({ ...tx }));
    }
    const result = run();
    const entry = { signature, result };
    this.operations.set(key, entry);
    result.catch(() => {
      if (this.operations.get(key) === entry) this.operations.delete(key);
    });
    return result.then((tx) => ({ ...tx }));
  }

  /** Utilitaire de démo/test : geler un portefeuille. */
  freeze(id: string) {
    this.find(id).status = 'FROZEN';
  }

  async createWallet({ ownerName, phone }: NewWallet): Promise<Wallet> {
    await this.tick();
    if (!ownerName.trim()) throw new ApiError('Le nom du titulaire est obligatoire', 400);
    if (!isE164(phone)) throw new ApiError('phone doit être au format international, ex. +2290197000000', 400);
    if ([...this.wallets.values()].some((w) => w.phone === phone)) {
      throw new ApiError('Un portefeuille existe déjà pour ce numéro', 409);
    }
    const now = new Date().toISOString();
    const w: Wallet = {
      id: crypto.randomUUID(),
      ownerName: ownerName.trim(),
      phone,
      currency: 'XOF',
      balance: 0,
      status: 'ACTIVE',
      verifiedAt: null,
      dailyLimit: null,
      createdAt: now,
      updatedAt: now,
    };
    this.wallets.set(w.id, w);
    return { ...w };
  }

  async getWallet(id: string) {
    await this.tick();
    return { ...this.find(id) };
  }

  async verifyWallet(id: string, confirmedOwnerName: string): Promise<Wallet> {
    await this.tick();
    const w = this.find(id);
    if (!sameName(w.ownerName, confirmedOwnerName)) {
      this.log('VERIFICATION_REJECTED', id, 'Nom confirmé différent du titulaire enregistré');
      throw new ApiError('Le nom confirmé ne correspond pas au titulaire du portefeuille', 422);
    }
    w.verifiedAt = new Date().toISOString();
    this.log('VERIFICATION_CONFIRMED', id, 'Identité du titulaire confirmée');
    return { ...w };
  }

  async setDailyLimit(id: string, limit: number | null): Promise<Wallet> {
    await this.tick();
    const w = this.find(id);
    if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 100_000_000)) {
      throw new ApiError('Le plafond doit être un entier positif', 400);
    }
    w.dailyLimit = limit;
    return { ...w };
  }

  async getTransactions(id: string) {
    await this.tick();
    this.find(id);
    return this.transactions
      .filter((t) => t.fromWalletId === id || t.toWalletId === id)
      .map((t) => ({ ...t }));
  }

  async checkLedger(id: string): Promise<LedgerCheck> {
    await this.tick();
    const w = this.find(id);
    const ledger = this.transactions.reduce((sum, t) => {
      if (t.toWalletId === id) sum += t.amount;
      if (t.fromWalletId === id) sum -= t.amount;
      return sum;
    }, 0);
    return { walletId: id, cachedBalance: w.balance, ledgerBalance: ledger, consistent: ledger === w.balance };
  }

  deposit(walletId: string, input: AmountInput, idempotencyKey: string) {
    return this.once(idempotencyKey, `deposit|${walletId}|${input.amount}|${input.reference ?? ''}`, () =>
      this.runDeposit(walletId, input),
    );
  }

  private async runDeposit(walletId: string, input: AmountInput) {
    await this.tick();
    this.assertAmount(input);
    const w = this.find(walletId);
    this.assertActive(w);
    this.touch(w, input.amount);
    return { ...this.record({ type: 'DEPOSIT', amount: input.amount, fromWalletId: null, toWalletId: walletId, reference: input.reference ?? null }) };
  }

  withdraw(walletId: string, input: AmountInput, idempotencyKey: string) {
    return this.once(idempotencyKey, `withdraw|${walletId}|${input.amount}|${input.reference ?? ''}`, () =>
      this.runWithdraw(walletId, input),
    );
  }

  private async runWithdraw(walletId: string, input: AmountInput) {
    await this.tick();
    this.assertAmount(input);
    const w = this.find(walletId);
    this.assertActive(w);
    if (w.balance < input.amount) throw new ApiError('Solde insuffisant', 422);
    this.assertWithinLimit(w, input.amount);
    this.touch(w, -input.amount);
    this.recordOutflow(w, input.amount);
    return { ...this.record({ type: 'WITHDRAWAL', amount: input.amount, fromWalletId: walletId, toWalletId: null, reference: input.reference ?? null }) };
  }

  transfer(input: TransferInput, idempotencyKey: string) {
    const signature = `transfer|${input.fromWalletId}|${input.toWalletId}|${input.amount}|${input.reference ?? ''}`;
    return this.once(idempotencyKey, signature, () => this.runTransfer(input));
  }

  private async runTransfer(input: TransferInput) {
    await this.tick();
    this.assertAmount(input);
    if (input.fromWalletId === input.toWalletId) throw new ApiError('Impossible de transférer vers le même portefeuille', 400);
    const from = this.find(input.fromWalletId);
    const to = this.find(input.toWalletId);
    this.assertActive(from);
    this.assertCanReceive(to);
    if (from.balance < input.amount) throw new ApiError('Solde insuffisant', 422);
    this.assertWithinLimit(from, input.amount);
    this.touch(from, -input.amount);
    this.touch(to, input.amount);
    this.recordOutflow(from, input.amount);
    return { ...this.record({ type: 'TRANSFER', amount: input.amount, fromWalletId: from.id, toWalletId: to.id, reference: input.reference ?? null }) };
  }

  refund(transactionId: string, input: RefundInput, idempotencyKey: string): Promise<Transaction> {
    const signature = `refund|${transactionId}|${input.amount ?? 'reste'}|${input.reference ?? ''}`;
    return this.once(idempotencyKey, signature, () => this.runRefund(transactionId, input));
  }

  private async runRefund(transactionId: string, input: RefundInput): Promise<Transaction> {
    await this.tick();
    const original = this.transactions.find((t) => t.id === transactionId);
    if (!original) throw new ApiError('Opération introuvable', 404);
    if (original.type !== 'TRANSFER') throw new ApiError('Seul un transfert peut être remboursé', 422);
    const remaining = original.amount - original.refundedAmount;
    if (remaining <= 0) throw new ApiError('Ce transfert est déjà entièrement remboursé', 422);
    const amount = input.amount ?? remaining;
    if (!Number.isInteger(amount) || amount < 1) throw new ApiError('Le montant doit être un entier positif', 400);
    if (amount > remaining) {
      throw new ApiError(`Remboursement de ${amount} XOF impossible : il reste ${remaining} XOF remboursable`, 422);
    }
    const payee = this.find(original.toWalletId!);
    const payer = this.find(original.fromWalletId!);
    if (payee.balance < amount) throw new ApiError('Solde insuffisant chez le bénéficiaire', 422);
    this.assertCanReceive(payer);
    this.assertWithinLimit(payee, amount);

    this.touch(payee, -amount);
    this.touch(payer, amount);
    this.recordOutflow(payee, amount);
    original.refundedAmount += amount;
    return {
      ...this.record({
        type: 'REFUND',
        amount,
        fromWalletId: payee.id,
        toWalletId: payer.id,
        reference: input.reference ?? null,
        refundOfId: original.id,
      }),
    };
  }

  async listAudit(filter: { kind?: AuditKind; limit?: number } = {}): Promise<AuditEvent[]> {
    await this.tick();
    return this.audit
      .filter((e) => !filter.kind || e.kind === filter.kind)
      .slice(0, filter.limit ?? 100)
      .map((e) => ({ ...e }));
  }
}
