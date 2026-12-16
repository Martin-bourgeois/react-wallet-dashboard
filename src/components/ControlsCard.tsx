import { useState, type FormEvent } from 'react';
import { formatXof, parseAmount } from '../format';
import type { Wallet } from '../types';
import { IdentityBadge } from './IdentityBadge';

interface Props {
  wallet: Wallet;
  onVerify: (ownerName: string) => Promise<void>;
  onSetLimit: (limit: number | null) => Promise<void>;
}

/** Contrôles de la caisse : identité du titulaire et plafond journalier. */
export function ControlsCard({ wallet, onVerify, onSetLimit }: Props) {
  const [confirmedName, setConfirmedName] = useState('');
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function verify(e: FormEvent) {
    e.preventDefault();
    if (!confirmedName.trim()) return setError('Saisissez le nom figurant sur la pièce d’identité.');
    void run(async () => {
      await onVerify(confirmedName.trim());
      setConfirmedName('');
    }, 'Identité confirmée.');
  }

  function saveLimit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(limit);
    if (value === null) return setError('Plafond invalide : un entier entre 1 et 10 000 000 F CFA.');
    void run(async () => {
      await onSetLimit(value);
      setLimit('');
    }, 'Plafond enregistré.');
  }

  const verified = wallet.verifiedAt !== null;

  return (
    <section className="card controls" aria-label="Contrôles du portefeuille">
      <div className="section-head">
        <h3>Contrôles</h3>
        <IdentityBadge verified={verified} />
      </div>

      {!verified && (
        <form onSubmit={verify} aria-label="Confirmer l’identité">
          <label>
            Nom sur la pièce d’identité
            <input
              value={confirmedName}
              onChange={(e) => setConfirmedName(e.target.value)}
              placeholder={wallet.ownerName}
            />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            Confirmer l’identité
          </button>
          <p className="muted small">Sans cette confirmation, le portefeuille ne peut recevoir aucun paiement.</p>
        </form>
      )}

      <form onSubmit={saveLimit} aria-label="Plafond journalier">
        <label>
          Plafond journalier de sorties (F CFA)
          <input
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            inputMode="numeric"
            placeholder={wallet.dailyLimit ? String(wallet.dailyLimit) : 'Aucun plafond'}
          />
        </label>
        <div className="actions">
          <button type="submit" className="primary" disabled={busy}>
            Enregistrer le plafond
          </button>
          {wallet.dailyLimit !== null && (
            <button type="button" className="ghost" disabled={busy} onClick={() => run(() => onSetLimit(null), 'Plafond retiré.')}>
              Retirer le plafond ({formatXof(wallet.dailyLimit)})
            </button>
          )}
        </div>
      </form>

      {error && <p role="alert" className="error">{error}</p>}
      {notice && !error && <p role="status" className="ok">{notice}</p>}
    </section>
  );
}
