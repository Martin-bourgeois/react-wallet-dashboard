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

export { newIdempotencyKey } from './idempotency';

/** Contrat commun à l'API réelle (HTTP) et à l'API simulée (démo, tests). */
export interface WalletApi {
  createWallet(input: NewWallet): Promise<Wallet>;
  getWallet(id: string): Promise<Wallet>;
  getTransactions(id: string): Promise<Transaction[]>;
  checkLedger(id: string): Promise<LedgerCheck>;
  /** Toutes les opérations d'argent exigent une clé d'idempotence, fournie par l'appelant */
  deposit(walletId: string, input: AmountInput, idempotencyKey: string): Promise<Transaction>;
  withdraw(walletId: string, input: AmountInput, idempotencyKey: string): Promise<Transaction>;
  transfer(input: TransferInput, idempotencyKey: string): Promise<Transaction>;
  /** Confirme le titulaire : le nom doit correspondre au nom enregistré */
  verifyWallet(walletId: string, confirmedOwnerName: string): Promise<Wallet>;
  /** Plafond journalier de sorties ; null supprime le plafond */
  setDailyLimit(walletId: string, limit: number | null): Promise<Wallet>;
  refund(transactionId: string, input: RefundInput, idempotencyKey: string): Promise<Transaction>;
  listAudit(filter?: { kind?: AuditKind; limit?: number }): Promise<AuditEvent[]>;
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
