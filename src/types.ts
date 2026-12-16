export type WalletStatus = 'ACTIVE' | 'FROZEN';
export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'REFUND';
export type AuditKind =
  | 'VERIFICATION_CONFIRMED'
  | 'VERIFICATION_REJECTED'
  | 'DAILY_LIMIT_REFUSED'
  | 'RECIPIENT_NOT_VERIFIED';

export interface Wallet {
  id: string;
  ownerName: string;
  phone: string;
  currency: string;
  balance: number;
  status: WalletStatus;
  /** Identité confirmée par la caisse ; null tant que ce n'est pas fait */
  verifiedAt: string | null;
  /** Plafond journalier de sorties en XOF ; null = sans plafond */
  dailyLimit: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  status: 'COMPLETED';
  amount: number;
  currency: string;
  fromWalletId: string | null;
  toWalletId: string | null;
  reference: string | null;
  /** Pour un remboursement : le transfert d'origine */
  refundOfId: string | null;
  /** Pour un transfert : montant déjà remboursé */
  refundedAmount: number;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  kind: AuditKind;
  walletId: string | null;
  detail: string;
  createdAt: string;
}

export interface LedgerCheck {
  walletId: string;
  cachedBalance: number;
  ledgerBalance: number;
  consistent: boolean;
}

export interface NewWallet {
  ownerName: string;
  phone: string;
}

export interface AmountInput {
  amount: number;
  reference?: string;
}

export interface TransferInput extends AmountInput {
  fromWalletId: string;
  toWalletId: string;
}

export interface RefundInput {
  /** Absent : rembourse le reste non remboursé */
  amount?: number;
  reference?: string;
}
