import { useState, type FormEvent } from 'react';
import { parseAmount } from '../format';
import type { Wallet } from '../types';

export type Operation = 'deposit' | 'withdraw' | 'transfer';

interface Props {
  wallet: Wallet;
  others: Wallet[];
  onSubmit: (op: Operation, amount: number, reference: string, toWalletId?: string) => Promise<void>;
}

const LABELS: Record<Operation, string> = {
  deposit: 'Dépôt',
  withdraw: 'Retrait',
  transfer: 'Transfert',
};

export function OperationForm({ wallet, others, onSubmit }: Props) {
  const [op, setOp] = useState<Operation>('deposit');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (value === null) return setError('Montant invalide : un entier entre 1 et 10 000 000 F CFA.');
    if (op === 'transfer' && !to) return setError('Choisissez le portefeuille destinataire.');
    setBusy(true);
    setError(null);
    try {
      await onSubmit(op, value, reference.trim(), op === 'transfer' ? to : undefined);
      setAmount('');
      setReference('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} aria-label="Nouvelle opération">
      <h3>Nouvelle opération</h3>
      <div className="segmented" role="tablist">
        {(Object.keys(LABELS) as Operation[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={op === key}
            className={op === key ? 'active' : ''}
            onClick={() => setOp(key)}
          >
            {LABELS[key]}
          </button>
        ))}
      </div>
      <label>
        Montant (F CFA)
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder="5000" />
      </label>
      {op === 'transfer' && (
        <label>
          Destinataire
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">— choisir —</option>
            {others.map((w) => (
              <option key={w.id} value={w.id}>
                {w.ownerName} ({w.phone}){w.verifiedAt ? '' : ' · non vérifié'}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Référence (facultatif)
        <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="MTN-MOMO-123456" />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" className="primary" disabled={busy || wallet.status !== 'ACTIVE'}>
        {busy ? 'Envoi…' : `Valider le ${LABELS[op].toLowerCase()}`}
      </button>
    </form>
  );
}
