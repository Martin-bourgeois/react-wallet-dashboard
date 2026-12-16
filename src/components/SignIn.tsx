import { useState, type FormEvent } from 'react';

interface Props {
  /** Vérifie la clé auprès de l'API ; renvoie un message d'erreur ou null. */
  onSubmit: (apiKey: string) => Promise<string | null>;
}

export function SignIn({ onSubmit }: Props) {
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (key.trim().length < 8) return setError('La clé de caisse est trop courte.');
    setBusy(true);
    const message = await onSubmit(key.trim());
    setError(message);
    setBusy(false);
  }

  return (
    <main className="signin">
      <form className="card signin-card" onSubmit={submit} aria-label="Connexion à la caisse">
        <div className="brand brand-large">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Coop Caisse</span>
        </div>
        <p className="muted">Saisissez la clé de caisse remise par l’administrateur. Elle reste dans cette session du navigateur.</p>
        <label>
          Clé de caisse
          <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Vérification…' : 'Se connecter'}
        </button>
      </form>
    </main>
  );
}
