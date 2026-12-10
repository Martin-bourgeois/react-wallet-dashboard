import { formatDate, formatXof } from '../format';
import type { Transaction, Wallet } from '../types';

interface Props {
  walletId: string;
  transactions: Transaction[];
  names: Map<string, Wallet>;
}

const TYPE: Record<Transaction['type'], string> = {
  DEPOSIT: 'Dépôt',
  WITHDRAWAL: 'Retrait',
  TRANSFER: 'Transfert',
};

export function TransactionTable({ walletId, transactions, names }: Props) {
  if (transactions.length === 0) return <p className="muted">Aucune opération pour l'instant.</p>;

  const label = (id: string | null) => (id ? (names.get(id)?.ownerName ?? id.slice(0, 8)) : '—');

  return (
    <table aria-label="Historique des opérations">
      <thead>
        <tr>
          <th>Date</th>
          <th>Type</th>
          <th>Contrepartie</th>
          <th>Référence</th>
          <th className="num">Montant</th>
        </tr>
      </thead>
      <tbody>
        {transactions.map((t) => {
          const incoming = t.toWalletId === walletId;
          const counterpart = t.type === 'TRANSFER' ? label(incoming ? t.fromWalletId : t.toWalletId) : '—';
          return (
            <tr key={t.id}>
              <td>{formatDate(t.createdAt)}</td>
              <td>{TYPE[t.type]}</td>
              <td>{counterpart}</td>
              <td>{t.reference ?? '—'}</td>
              <td className={`num ${incoming ? 'credit' : 'debit'}`}>
                {incoming ? '+' : '−'} {formatXof(t.amount)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
