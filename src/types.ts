export type WalletStatus = 'ACTIVE' | 'FROZEN';
export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER';

export interface Wallet {
  id: string;
  ownerName: string;
  phone: string;
  currency: string;
  balance: number;
  status: WalletStatus;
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
