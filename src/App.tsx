import { useCallback, useEffect, useMemo, useState } from 'react';
import type { WalletApi } from './api';
import { AuditView } from './components/AuditView';
import { CreateWalletForm } from './components/CreateWalletForm';
import { PilotageView } from './components/PilotageView';
import { Sidebar, type View } from './components/Sidebar';
import { WalletDetail } from './components/WalletDetail';
import { WalletList } from './components/WalletList';
import { formatXof } from './format';
import { loadIds, saveIds } from './storage';
import type { AuditEvent, LedgerCheck, NewWallet, RefundInput, Transaction, Wallet } from './types';
import type { Operation } from './components/OperationForm';

interface Props {
  api: WalletApi;
  demo?: boolean;
  /** Identifiants déjà suivis (par défaut : ceux enregistrés dans le navigateur). */
  initialIds?: string[];
  onSignOut?: () => void;
}

const VIEW_TITLES: Record<View, string> = {
  wallets: 'Portefeuilles',
  controls: 'Journal des contrôles',
  pilotage: 'Pilotage',
};

export default function App({ api, demo = false, initialIds, onSignOut }: Props) {
  const [view, setView] = useState<View>('wallets');
  const [ids, setIds] = useState<string[]>(() => initialIds ?? loadIds());
  const [wallets, setWallets] = useState<Map<string, Wallet>>(new Map());
  const [selected, setSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [ledger, setLedger] = useState<LedgerCheck | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [activity, setActivity] = useState<Transaction[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshWallets = useCallback(async () => {
    const results = await Promise.allSettled(ids.map((id) => api.getWallet(id)));
    const map = new Map<string, Wallet>();
    results.forEach((r) => r.status === 'fulfilled' && map.set(r.value.id, r.value));
    setWallets(map);
    setLoadError(
      results.some((r) => r.status === 'rejected') ? "Certains portefeuilles enregistrés sont introuvables sur l'API." : null,
    );
  }, [api, ids]);

  const refreshSelected = useCallback(async () => {
    if (!selected) return;
    const [tx, check] = await Promise.all([api.getTransactions(selected), api.checkLedger(selected)]);
    setHistory(tx);
    setLedger(check);
  }, [api, selected]);

  const refreshAudit = useCallback(async () => {
    setAudit(await api.listAudit({ limit: 200 }));
  }, [api]);

  /** Opérations de tous les portefeuilles, pour le pilotage. Un portefeuille en erreur n'arrête pas les autres. */
  const refreshActivity = useCallback(async () => {
    const results = await Promise.allSettled(ids.map((id) => api.getTransactions(id)));
    setActivity(results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])));
  }, [api, ids]);

  useEffect(() => {
    saveIds(ids);
    void refreshWallets();
  }, [ids, refreshWallets]);

  useEffect(() => {
    void refreshSelected();
  }, [refreshSelected]);

  useEffect(() => {
    if (view === 'controls' || view === 'pilotage') void refreshAudit();
    if (view === 'pilotage') void refreshActivity();
  }, [view, refreshAudit, refreshActivity]);

  const all = useMemo(() => [...wallets.values()], [wallets]);
  const total = useMemo(() => all.reduce((s, w) => s + w.balance, 0), [all]);
  const verifiedCount = useMemo(() => all.filter((w) => w.verifiedAt).length, [all]);
  const current = selected ? wallets.get(selected) : undefined;

  async function createWallet(input: NewWallet) {
    const w = await api.createWallet(input);
    setIds((prev) => [...prev, w.id]);
    setSelected(w.id);
    setView('wallets');
  }

  /** Après chaque action, tout l'écran est relu depuis l'API : pas d'état qui diverge. */
  async function refreshAll() {
    await Promise.all([refreshWallets(), refreshSelected()]);
  }

  async function runOperation(op: Operation, amount: number, reference: string, toWalletId?: string) {
    if (!current) return;
    const ref = reference || undefined;
    if (op === 'deposit') await api.deposit(current.id, { amount, reference: ref });
    if (op === 'withdraw') await api.withdraw(current.id, { amount, reference: ref });
    if (op === 'transfer' && toWalletId) {
      await api.transfer({ fromWalletId: current.id, toWalletId, amount, reference: ref });
    }
    await refreshAll();
  }

  async function verify(name: string) {
    if (!current) return;
    await api.verifyWallet(current.id, name);
    await refreshAll();
  }

  async function setLimit(limit: number | null) {
    if (!current) return;
    await api.setDailyLimit(current.id, limit);
    await refreshAll();
  }

  async function refund(transaction: Transaction, input: RefundInput) {
    await api.refund(transaction.id, input);
    await refreshAll();
  }

  return (
    <div className="app">
      <Sidebar view={view} onChange={setView} demo={demo} onSignOut={onSignOut} />

      <div className="content">
        <header className="page-header">
          <div>
            <h1>{VIEW_TITLES[view]}</h1>
            <p className="muted">Caisse de la coopérative · montants en francs CFA</p>
          </div>
          {demo && (
            <span className="badge" title="Aucun serveur : les données sont simulées en mémoire">
              Mode démo
            </span>
          )}
        </header>

        {view === 'wallets' ? (
          <>
            <section className="stats" aria-label="Synthèse">
              <div className="card stat">
                <span>Portefeuilles</span>
                <strong>{wallets.size}</strong>
              </div>
              <div className="card stat">
                <span>Identités vérifiées</span>
                <strong>
                  {verifiedCount} / {wallets.size}
                </strong>
              </div>
              <div className="card stat">
                <span>Encours total</span>
                <strong data-testid="total">{formatXof(total)}</strong>
              </div>
            </section>

            <div className="workspace">
              <aside className="column">
                <CreateWalletForm onCreate={createWallet} />
                {loadError && <p className="notice" role="status">{loadError}</p>}
                <WalletList wallets={all} selectedId={selected} onSelect={setSelected} />
              </aside>

              <section className="column">
                {current ? (
                  <WalletDetail
                    wallet={current}
                    ledger={ledger}
                    history={history}
                    others={all.filter((w) => w.id !== current.id)}
                    names={wallets}
                    onOperation={runOperation}
                    onVerify={verify}
                    onSetLimit={setLimit}
                    onRefund={refund}
                  />
                ) : (
                  <div className="card empty">
                    <p>Créez ou sélectionnez un portefeuille pour voir son détail.</p>
                  </div>
                )}
              </section>
            </div>
          </>
        ) : view === 'controls' ? (
          <AuditView events={audit} names={wallets} onRefresh={refreshAudit} />
        ) : (
          <PilotageView transactions={activity} audit={audit} />
        )}
      </div>
    </div>
  );
}
