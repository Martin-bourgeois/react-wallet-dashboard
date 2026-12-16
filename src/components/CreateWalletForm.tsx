import { useState, type FormEvent } from 'react';
import { isE164 } from '../format';
import type { NewWallet } from '../types';

interface Props {
  onCreate: (input: NewWallet) => Promise<void>;
}

export function CreateWalletForm({ onCreate }: Props) {
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('+229');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ownerName.trim()) return setError('Indiquez le nom du titulaire.');
    if (!isE164(phone)) return setError('Numéro au format international attendu, ex. +2290197000000.');
    setBusy(true);
    setError(null);
    try {
      await onCreate({ ownerName, phone });
      setOwnerName('');
      setPhone('+229');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} aria-label="Nouveau portefeuille">
      <h2>Nouveau portefeuille</h2>
      <label>
        Titulaire
        <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Aïcha Dossou" />
      </label>
      <label>
        Téléphone mobile money
        <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? 'Création…' : 'Créer le portefeuille'}
      </button>
    </form>
  );
}
