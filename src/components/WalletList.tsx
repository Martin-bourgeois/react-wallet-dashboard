import { formatXof } from '../format';
import type { Wallet } from '../types';
import { IdentityBadge } from './IdentityBadge';

interface Props {
  wallets: Wallet[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function WalletList({ wallets, selectedId, onSelect }: Props) {
  if (wallets.length === 0) {
    return <p className="muted">Aucun portefeuille suivi pour le moment.</p>;
  }
  return (
    <ul className="wallet-list" aria-label="Portefeuilles">
      {wallets.map((w) => (
        <li key={w.id}>
          <button
            type="button"
            className={w.id === selectedId ? 'wallet-row active' : 'wallet-row'}
            aria-pressed={w.id === selectedId}
            onClick={() => onSelect(w.id)}
          >
            <span className="wallet-main">
              <span className="wallet-name">{w.ownerName}</span>
              <small className="muted">{w.phone}</small>
            </span>
            <span className="wallet-side">
              <strong>{formatXof(w.balance)}</strong>
              <IdentityBadge verified={w.verifiedAt !== null} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
