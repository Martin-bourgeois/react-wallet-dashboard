import type { AmountInput, LedgerCheck, NewWallet, Transaction, TransferInput, Wallet } from '../types';
import { ApiError, newIdempotencyKey, type WalletApi } from './WalletApi';

type FetchLike = typeof fetch;

/** Client de l'API NestJS (voir le dépôt nestjs-wallet-api). */
export class HttpWalletApi implements WalletApi {
  constructor(
    private readonly baseUrl: string,
    private readonly fetchFn: FetchLike = (...args) => fetch(...args),
  ) {}

  private async request<T>(path: string, init: RequestInit = {}, idempotent = false): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (idempotent) headers['Idempotency-Key'] = newIdempotencyKey();

    const res = await this.fetchFn(`${this.baseUrl}${path}`, { ...init, headers });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      // NestJS renvoie { message: string | string[] } en cas d'erreur de validation
      const raw = body?.message ?? `Erreur ${res.status}`;
      throw new ApiError(Array.isArray(raw) ? raw.join(' · ') : String(raw), res.status);
    }
    return body as T;
  }

  createWallet(input: NewWallet) {
    return this.request<Wallet>('/wallets', { method: 'POST', body: JSON.stringify(input) });
  }
  getWallet(id: string) {
    return this.request<Wallet>(`/wallets/${id}`);
  }
  getTransactions(id: string) {
    return this.request<Transaction[]>(`/wallets/${id}/transactions`);
  }
  checkLedger(id: string) {
    return this.request<LedgerCheck>(`/wallets/${id}/ledger-balance`);
  }
  deposit(walletId: string, input: AmountInput) {
    return this.request<Transaction>(`/wallets/${walletId}/deposits`, { method: 'POST', body: JSON.stringify(input) }, true);
  }
  withdraw(walletId: string, input: AmountInput) {
    return this.request<Transaction>(`/wallets/${walletId}/withdrawals`, { method: 'POST', body: JSON.stringify(input) }, true);
  }
  transfer(input: TransferInput) {
    return this.request<Transaction>('/transfers', { method: 'POST', body: JSON.stringify(input) }, true);
  }
}
