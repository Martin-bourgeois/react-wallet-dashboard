import { useRef, useState } from 'react';
import { IdempotencyKeys } from '../api/idempotency';
import { formatDate, formatXof } from '../format';
import type { RefundInput, Transaction, Wallet } from '../types';

interface Props {
  walletId: string;
  transactions: Transaction[];
  names: Map<string, Wallet>;
  onRefund?: (transaction: Transaction, input: RefundInput, idempotencyKey: string) => Promise<void>;
}

const TYPE: Record<Transaction['type'], string> = {
  DEPOSIT: 'Dépôt',
  WITHDRAWAL: 'Retrait',
  TRANSFER: 'Transfert',
  REFUND: 'Remboursement',
};

export function TransactionTable({ walletId, transactions, names, onRefund }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const keys = useRef(new IdempotencyKeys());

  if (transactions.length === 0) return <p className="muted">Aucune opération pour l'instant.</p>;

  const label = (id: string | null) => (id ? (names.get(id)?.ownerName ?? id.slice(0, 8)) : '—');

  async function refund(t: Transaction) {
    if (!onRefund) return;
    setBusyId(t.id);
    setError(null);
    const idempotencyKey = keys.current.keyFor(`${t.id}|${t.amount - t.refundedAmount}`);
    try {
      await onRefund(t, {}, idempotencyKey);
      keys.current.reset();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="table-wrap">
        <table aria-label="Historique des opérations">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Contrepartie</th>
              <th>Référence</th>
              <th className="num">Montant</th>
              {onRefund && <th aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => {
              const incoming = t.toWalletId === walletId;
              const counterpart = t.type === 'DEPOSIT' || t.type === 'WITHDRAWAL'
                ? '—'
                : label(incoming ? t.fromWalletId : t.toWalletId);
              const remaining = t.amount - t.refundedAmount;
              // Seul l'émetteur d'un transfert peut le rembourser
              const refundable = Boolean(onRefund) && t.type === 'TRANSFER' && !incoming && remaining > 0;
              return (
                <tr key={t.id}>
                  <td>{formatDate(t.createdAt)}</td>
                  <td>
                    {TYPE[t.type]}
                    {t.type === 'TRANSFER' && t.refundedAmount > 0 && (
                      <span className="muted small"> · remboursé {formatXof(t.refundedAmount)}</span>
                    )}
                  </td>
                  <td>{counterpart}</td>
                  <td>{t.reference ?? '—'}</td>
                  <td className={`num ${incoming ? 'credit' : 'debit'}`}>
                    {incoming ? '+' : '−'} {formatXof(t.amount)}
                  </td>
                  {onRefund && (
                    <td className="num">
                      {refundable && (
                        <button
                          type="button"
                          className="ghost small-button"
                          disabled={busyId !== null}
                          onClick={() => refund(t)}
                        >
                          {busyId === t.id ? '…' : `Rembourser ${formatXof(remaining)}`}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
