import { useCallback, useEffect, useMemo, useState } from 'react';
import type { WalletApi } from './api';
import { CreateWalletForm } from './components/CreateWalletForm';
import { OperationForm, type Operation } from './components/OperationForm';
import { TransactionTable } from './components/TransactionTable';
import { formatXof } from './format';
import { loadIds, saveIds } from './storage';
import type { LedgerCheck, NewWallet, Transaction, Wallet } from './types';

interface Props {
  api: WalletApi;
  demo?: boolean;
  /** Identifiants déjà suivis (par défaut : ceux enregistrés dans le navigateur). */
  initialIds?: string[];
}

export default function App({ api, demo = false, initialIds }: Props) {
  const [ids, setIds] = useState<string[]>(() => initialIds ?? loadIds());
  const [wallets, setWallets] = useState<Map<string, Wallet>>(new Map());
  const [selected, setSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [ledger, setLedger] = useState<LedgerCheck | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshWallets = useCallback(async () => {
    const results = await Promise.allSettled(ids.map((id) => api.getWallet(id)));
    const map = new Map<string, Wallet>();
    results.forEach((r) => r.status === 'fulfilled' && map.set(r.value.id, r.value));
    setWallets(map);
    if (results.some((r) => r.status === 'rejected')) {
      setLoadError("Certains portefeuilles enregistrés sont introuvables sur l'API.");
    }
  }, [api, ids]);

  const refreshSelected = useCallback(async () => {
    if (!selected) return;
    const [tx, check] = await Promise.all([api.getTransactions(selected), api.checkLedger(selected)]);
    setHistory(tx);
    setLedger(check);
  }, [api, selected]);

  useEffect(() => {
    saveIds(ids);
    void refreshWallets();
  }, [ids, refreshWallets]);

  useEffect(() => {
    void refreshSelected();
  }, [refreshSelected]);

  const total = useMemo(() => [...wallets.values()].reduce((s, w) => s + w.balance, 0), [wallets]);
  const current = selected ? wallets.get(selected) : undefined;

  async function createWallet(input: NewWallet) {
    const w = await api.createWallet(input);
    setIds((prev) => [...prev, w.id]);
    setSelected(w.id);
  }

  async function runOperation(op: Operation, amount: number, reference: string, toWalletId?: string) {
    if (!current) return;
    const ref = reference || undefined;
    if (op === 'deposit') await api.deposit(current.id, { amount, reference: ref });
    if (op === 'withdraw') await api.withdraw(current.id, { amount, reference: ref });
    if (op === 'transfer' && toWalletId) {
      await api.transfer({ fromWalletId: current.id, toWalletId, amount, reference: ref });
    }
    await Promise.all([refreshWallets(), refreshSelected()]);
  }

  return (
    <div className="layout">
      <header>
        <h1>Wallet Dashboard</h1>
        {demo && (
          <span className="badge" title="Aucun serveur : les données sont simulées en mémoire">
            Mode démo
          </span>
        )}
      </header>

      <section className="stats" aria-label="Synthèse">
        <div className="card stat">
          <span>Portefeuilles</span>
          <strong>{wallets.size}</strong>
        </div>
        <div className="card stat">
          <span>Encours total</span>
          <strong data-testid="total">{formatXof(total)}</strong>
        </div>
      </section>

      <main className="grid">
        <aside>
          <CreateWalletForm onCreate={createWallet} />
          {loadError && <p className="error">{loadError}</p>}
          <ul className="wallet-list" aria-label="Portefeuilles">
            {[...wallets.values()].map((w) => (
              <li key={w.id}>
                <button className={w.id === selected ? 'active' : ''} onClick={() => setSelected(w.id)}>
                  <span>{w.ownerName}</span>
                  <small>{w.phone}</small>
                  <strong>{formatXof(w.balance)}</strong>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section>
          {!current ? (
            <p className="muted">Créez ou sélectionnez un portefeuille pour voir son détail.</p>
          ) : (
            <>
              <div className="card">
                <h2>{current.ownerName}</h2>
                <p className="muted">
                  {current.phone} · {current.status === 'ACTIVE' ? 'Actif' : 'Gelé'}
                </p>
                <p className="balance" data-testid="balance">
                  {formatXof(current.balance)}
                </p>
                {ledger && (
                  <p className={ledger.consistent ? 'ok' : 'error'} data-testid="ledger">
                    {ledger.consistent
                      ? '✓ Solde conforme au grand livre'
                      : `⚠ Écart avec le grand livre : ${formatXof(ledger.ledgerBalance)}`}
                  </p>
                )}
              </div>
              <OperationForm
                wallet={current}
                others={[...wallets.values()].filter((w) => w.id !== current.id)}
                onSubmit={runOperation}
              />
              <div className="card">
                <h3>Historique</h3>
                <TransactionTable walletId={current.id} transactions={history} names={wallets} />
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
