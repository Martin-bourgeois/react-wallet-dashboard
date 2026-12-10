import type { AmountInput, LedgerCheck, NewWallet, Transaction, TransferInput, Wallet } from '../types';

/** Contrat commun à l'API réelle (HTTP) et à l'API simulée (démo, tests). */
export interface WalletApi {
  createWallet(input: NewWallet): Promise<Wallet>;
  getWallet(id: string): Promise<Wallet>;
  getTransactions(id: string): Promise<Transaction[]>;
  checkLedger(id: string): Promise<LedgerCheck>;
  deposit(walletId: string, input: AmountInput): Promise<Transaction>;
  withdraw(walletId: string, input: AmountInput): Promise<Transaction>;
  transfer(input: TransferInput): Promise<Transaction>;
}

/** Erreur métier renvoyée par l'API (message prêt à afficher). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Une clé par intention utilisateur : si la requête est rejouée (double clic,
 * réseau instable), l'API ne débite pas deux fois.
 */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
