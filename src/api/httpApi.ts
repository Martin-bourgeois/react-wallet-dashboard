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
import { ApiError, newIdempotencyKey, type WalletApi } from './WalletApi';

type FetchLike = typeof fetch;

/** Client de l'API NestJS (voir le dépôt nestjs-wallet-api). Chaque requête porte la clé de la caisse. */
export class HttpWalletApi implements WalletApi {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly fetchFn: FetchLike = (...args) => fetch(...args),
  ) {}

  private async request<T>(path: string, init: RequestInit = {}, idempotent = false): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Api-Key': this.apiKey };
    if (idempotent) headers['Idempotency-Key'] = newIdempotencyKey();

    const res = await this.fetchFn(`${this.baseUrl}${path}`, { ...init, headers });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401) {
        throw new ApiError('Clé de caisse refusée. Reconnectez-vous.', 401);
      }
      // NestJS renvoie { message: string | string[] } en cas d'erreur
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
  verifyWallet(walletId: string, confirmedOwnerName: string) {
    return this.request<Wallet>(`/wallets/${walletId}/verification`, {
      method: 'POST',
      body: JSON.stringify({ ownerName: confirmedOwnerName }),
    });
  }
  setDailyLimit(walletId: string, limit: number | null) {
    return this.request<Wallet>(`/wallets/${walletId}/daily-limit`, { method: 'PUT', body: JSON.stringify({ limit }) });
  }
  refund(transactionId: string, input: RefundInput) {
    return this.request<Transaction>(`/transactions/${transactionId}/refunds`, { method: 'POST', body: JSON.stringify(input) }, true);
  }
  listAudit(filter: { kind?: AuditKind; limit?: number } = {}) {
    const params = new URLSearchParams();
    if (filter.kind) params.set('kind', filter.kind);
    if (filter.limit) params.set('limit', String(filter.limit));
    const query = params.toString();
    return this.request<AuditEvent[]>(`/audit${query ? `?${query}` : ''}`);
  }
}
