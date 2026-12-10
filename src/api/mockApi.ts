import type { AmountInput, LedgerCheck, NewWallet, Transaction, TransferInput, Wallet } from '../types';
import { isE164 } from '../format';
import { ApiError, type WalletApi } from './WalletApi';

/**
 * API simulée en mémoire, avec les mêmes règles que le back-end :
 * montants entiers, solde jamais négatif, numéro unique, portefeuille gelé bloqué.
 * Sert au mode démo (aucun serveur à lancer) et aux tests.
 */
export class MockWalletApi implements WalletApi {
  private wallets = new Map<string, Wallet>();
  private transactions: Transaction[] = [];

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
    if (!Number.isInteger(amount) || amount < 1 || amount > 10_000_000) {
      throw new ApiError('Le montant doit être un entier entre 1 et 10 000 000 XOF', 400);
    }
  }

  private assertActive(w: Wallet) {
    if (w.status !== 'ACTIVE') throw new ApiError('Portefeuille gelé', 422);
  }

  private record(t: Omit<Transaction, 'id' | 'status' | 'currency' | 'createdAt'>): Transaction {
    const tx: Transaction = {
      ...t,
      id: crypto.randomUUID(),
      status: 'COMPLETED',
      currency: 'XOF',
      createdAt: new Date().toISOString(),
    };
    this.transactions.unshift(tx);
    return tx;
  }

  private touch(w: Wallet, delta: number) {
    w.balance += delta;
    w.updatedAt = new Date().toISOString();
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

  async getTransactions(id: string) {
    await this.tick();
    this.find(id);
    return this.transactions.filter((t) => t.fromWalletId === id || t.toWalletId === id);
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

  async deposit(walletId: string, input: AmountInput) {
    await this.tick();
    this.assertAmount(input);
    const w = this.find(walletId);
    this.assertActive(w);
    this.touch(w, input.amount);
    return this.record({ type: 'DEPOSIT', amount: input.amount, fromWalletId: null, toWalletId: walletId, reference: input.reference ?? null });
  }

  async withdraw(walletId: string, input: AmountInput) {
    await this.tick();
    this.assertAmount(input);
    const w = this.find(walletId);
    this.assertActive(w);
    if (w.balance < input.amount) throw new ApiError('Solde insuffisant', 422);
    this.touch(w, -input.amount);
    return this.record({ type: 'WITHDRAWAL', amount: input.amount, fromWalletId: walletId, toWalletId: null, reference: input.reference ?? null });
  }

  async transfer(input: TransferInput) {
    await this.tick();
    this.assertAmount(input);
    if (input.fromWalletId === input.toWalletId) throw new ApiError('Impossible de transférer vers le même portefeuille', 400);
    const from = this.find(input.fromWalletId);
    const to = this.find(input.toWalletId);
    this.assertActive(from);
    this.assertActive(to);
    if (from.balance < input.amount) throw new ApiError('Solde insuffisant', 422);
    this.touch(from, -input.amount);
    this.touch(to, input.amount);
    return this.record({ type: 'TRANSFER', amount: input.amount, fromWalletId: from.id, toWalletId: to.id, reference: input.reference ?? null });
  }
}
