import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WalletApi } from '../api';
import type { View } from '../components/Sidebar';
import type { AuditEvent, LedgerCheck, Transaction, Wallet } from '../types';
import { saveIds } from '../storage';

/** Détail d'un portefeuille, étiqueté avec son identifiant pour ne jamais afficher celui d'un autre */
export interface WalletDetailData {
  walletId: string;
  history: Transaction[];
  ledger: LedgerCheck;
}

interface Options {
  api: WalletApi;
  ids: string[];
  selected: string | null;
  view: View;
}

/**
 * Lit tout ce qui s'affiche depuis l'API. Chaque chargement porte un numéro : une réponse
 * arrivée après une plus récente (autre portefeuille, autre vue) est ignorée, pour que l'écran
 * ne montre jamais des données périmées.
 */
export function useDashboardData({ api, ids, selected, view }: Options) {
  const [wallets, setWallets] = useState<Map<string, Wallet>>(new Map());
  const [detail, setDetail] = useState<WalletDetailData | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [activity, setActivity] = useState<Transaction[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const runs = useRef({ wallets: 0, detail: 0, audit: 0, activity: 0 });

  const refreshWallets = useCallback(async () => {
    const run = ++runs.current.wallets;
    const results = await Promise.allSettled(ids.map((id) => api.getWallet(id)));
    if (run !== runs.current.wallets) return;
    const map = new Map<string, Wallet>();
    results.forEach((r) => {
      if (r.status === 'fulfilled') map.set(r.value.id, r.value);
    });
    setWallets(map);
    setLoadError(
      results.some((r) => r.status === 'rejected') ? "Certains portefeuilles enregistrés sont introuvables sur l'API." : null,
    );
  }, [api, ids]);

  const refreshDetail = useCallback(async () => {
    if (!selected) return;
    const run = ++runs.current.detail;
    try {
      const [history, ledger] = await Promise.all([api.getTransactions(selected), api.checkLedger(selected)]);
      if (run !== runs.current.detail) return;
      setDetail({ walletId: selected, history, ledger });
    } catch (err) {
      if (run === runs.current.detail) setLoadError((err as Error).message);
    }
  }, [api, selected]);

  const refreshAudit = useCallback(async () => {
    const run = ++runs.current.audit;
    const events = await api.listAudit({ limit: 200 });
    if (run === runs.current.audit) setAudit(events);
  }, [api]);

  /** Opérations de tous les portefeuilles, pour le pilotage. Un portefeuille en erreur n'arrête pas les autres. */
  const refreshActivity = useCallback(async () => {
    const run = ++runs.current.activity;
    const results = await Promise.allSettled(ids.map((id) => api.getTransactions(id)));
    if (run !== runs.current.activity) return;
    setActivity(results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])));
  }, [api, ids]);

  /** Après chaque action, tout l'écran est relu depuis l'API : pas d'état qui diverge. */
  const refreshAll = useCallback(async () => {
    await Promise.all([refreshWallets(), refreshDetail()]);
  }, [refreshWallets, refreshDetail]);

  useEffect(() => {
    saveIds(ids);
    void refreshWallets();
  }, [ids, refreshWallets]);

  useEffect(() => {
    void refreshDetail();
  }, [refreshDetail]);

  useEffect(() => {
    if (view === 'controls' || view === 'pilotage') void refreshAudit();
    if (view === 'pilotage') void refreshActivity();
  }, [view, refreshAudit, refreshActivity]);

  const all = useMemo(() => [...wallets.values()], [wallets]);

  return {
    wallets,
    all,
    /** Détail du portefeuille sélectionné, uniquement s'il correspond à la sélection */
    detail: detail && detail.walletId === selected ? detail : null,
    audit,
    activity,
    loadError,
    refreshWallets,
    refreshAll,
    refreshAudit,
  };
}
