import { useMemo, useState } from 'react';
import type { WalletApi } from './api';
import { AuditView } from './components/AuditView';
import { CreateWalletForm } from './components/CreateWalletForm';
import { PilotageView } from './components/PilotageView';
import { Sidebar, type View } from './components/Sidebar';
import { WalletDetail } from './components/WalletDetail';
import { WalletList } from './components/WalletList';
import type { Operation } from './components/OperationForm';
import { useDashboardData } from './hooks/useDashboardData';
import { formatXof } from './format';
import { loadIds } from './storage';
import type { NewWallet, RefundInput, Transaction } from './types';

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
  const [selected, setSelected] = useState<string | null>(null);

  const data = useDashboardData({ api, ids, selected, view });
  const { wallets, all, detail, audit, activity, loadError, refreshAll } = data;

  const total = useMemo(() => all.reduce((s, w) => s + w.balance, 0), [all]);
  const verifiedCount = useMemo(() => all.filter((w) => w.verifiedAt).length, [all]);
  const current = selected ? wallets.get(selected) : undefined;

  async function createWallet(input: NewWallet) {
    const w = await api.createWallet(input);
    setIds((prev) => [...prev, w.id]);
    setSelected(w.id);
    setView('wallets');
  }

  /** [idempotencyKey] : fournie par le formulaire, la même pour une relance de la même saisie */
  async function runOperation(
    op: Operation,
    amount: number,
    reference: string,
    toWalletId: string | undefined,
    idempotencyKey: string,
  ) {
    if (!current) return;
    const ref = reference || undefined;
    if (op === 'deposit') await api.deposit(current.id, { amount, reference: ref }, idempotencyKey);
    if (op === 'withdraw') await api.withdraw(current.id, { amount, reference: ref }, idempotencyKey);
    if (op === 'transfer' && toWalletId) {
      await api.transfer({ fromWalletId: current.id, toWalletId, amount, reference: ref }, idempotencyKey);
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

  async function refund(transaction: Transaction, input: RefundInput, idempotencyKey: string) {
    await api.refund(transaction.id, input, idempotencyKey);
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
                    ledger={detail?.ledger ?? null}
                    history={detail?.history ?? []}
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
          <AuditView events={audit} names={wallets} onRefresh={data.refreshAudit} />
        ) : (
          <PilotageView transactions={activity} audit={audit} />
        )}
      </div>
    </div>
  );
}
