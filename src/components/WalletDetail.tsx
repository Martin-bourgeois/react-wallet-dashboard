import { formatXof } from '../format';
import type { LedgerCheck, RefundInput, Transaction, Wallet } from '../types';
import { ControlsCard } from './ControlsCard';
import { IdentityBadge } from './IdentityBadge';
import { OperationForm, type Operation } from './OperationForm';
import { TransactionTable } from './TransactionTable';

interface Props {
  wallet: Wallet;
  ledger: LedgerCheck | null;
  history: Transaction[];
  others: Wallet[];
  names: Map<string, Wallet>;
  onOperation: (
    op: Operation,
    amount: number,
    reference: string,
    toWalletId: string | undefined,
    idempotencyKey: string,
  ) => Promise<void>;
  onVerify: (ownerName: string) => Promise<void>;
  onSetLimit: (limit: number | null) => Promise<void>;
  onRefund: (transaction: Transaction, input: RefundInput, idempotencyKey: string) => Promise<void>;
}

export function WalletDetail({ wallet, ledger, history, others, names, onOperation, onVerify, onSetLimit, onRefund }: Props) {
  const frozen = wallet.status !== 'ACTIVE';
  return (
    <div className="detail">
      <article className="card balance-card">
        <div className="balance-head">
          <div>
            <h2>{wallet.ownerName}</h2>
            <p className="muted">
              {wallet.phone} · {frozen ? 'Gelé' : 'Actif'}
            </p>
          </div>
          <IdentityBadge verified={wallet.verifiedAt !== null} />
        </div>
        <p className="balance" data-testid="balance">
          {formatXof(wallet.balance)}
        </p>
        {ledger && (
          <p className={ledger.consistent ? 'ledger ok' : 'ledger error'} data-testid="ledger">
            {ledger.consistent
              ? 'Solde conforme au grand livre'
              : `Écart avec le grand livre : ${formatXof(ledger.ledgerBalance)}`}
          </p>
        )}
      </article>

      <div className="detail-grid">
        <OperationForm wallet={wallet} others={others} onSubmit={onOperation} />
        <ControlsCard key={wallet.id} wallet={wallet} onVerify={onVerify} onSetLimit={onSetLimit} />
      </div>

      <article className="card">
        <div className="section-head">
          <h3>Historique</h3>
          <span className="muted small">Les remboursements apparaissent avec leur transfert d’origine</span>
        </div>
        <TransactionTable
          walletId={wallet.id}
          transactions={history}
          names={names}
          onRefund={onRefund}
        />
      </article>
    </div>
  );
}
