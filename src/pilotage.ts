import type { AuditEvent, AuditKind, Transaction } from './types';

/** Refus comptés dans le pilotage : un paiement n'a pas pu partir pour ces raisons */
const REFUSAL_KINDS: ReadonlySet<AuditKind> = new Set<AuditKind>([
  'DAILY_LIMIT_REFUSED',
  'RECIPIENT_NOT_VERIFIED',
]);

export interface DayFlow {
  /** Jour civil UTC, AAAA-MM-JJ */
  day: string;
  paid: number;
  payouts: number;
}

export interface Pilotage {
  /** Un point par jour de la fenêtre, du plus ancien au plus récent */
  days: DayFlow[];
  paidTotal: number;
  payoutCount: number;
  refundedTotal: number;
  refusals: number;
  /** Part des tentatives de paiement refusées, entre 0 et 1 */
  refusalRate: number;
}

const DAY_MS = 86_400_000;

/** Jour civil UTC d'une date */
export const utcDay = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * Indicateurs de pilotage calculés à partir des opérations et du journal, sans appel réseau.
 * Un transfert apparaît dans l'historique de l'expéditeur et du destinataire : il est compté une seule fois.
 */
export function computePilotage(
  transactions: readonly Transaction[],
  audit: readonly AuditEvent[],
  now: Date,
  windowDays = 7,
): Pilotage {
  const days: DayFlow[] = [];
  for (let offset = windowDays - 1; offset >= 0; offset--) {
    days.push({ day: utcDay(new Date(now.getTime() - offset * DAY_MS)), paid: 0, payouts: 0 });
  }
  const byDay = new Map(days.map((d) => [d.day, d]));
  const since = new Date(`${days[0].day}T00:00:00Z`).getTime();

  const unique = new Map(transactions.map((t) => [t.id, t]));
  let paidTotal = 0;
  let payoutCount = 0;
  let refundedTotal = 0;

  for (const tx of unique.values()) {
    const at = new Date(tx.createdAt).getTime();
    if (at < since) continue;
    if (tx.type === 'TRANSFER') {
      paidTotal += tx.amount;
      payoutCount += 1;
      const bucket = byDay.get(utcDay(new Date(tx.createdAt)));
      if (bucket) {
        bucket.paid += tx.amount;
        bucket.payouts += 1;
      }
    } else if (tx.type === 'REFUND') {
      refundedTotal += tx.amount;
    }
  }

  const refusals = audit.filter(
    (e) => REFUSAL_KINDS.has(e.kind) && new Date(e.createdAt).getTime() >= since,
  ).length;
  const attempts = payoutCount + refusals;

  return {
    days,
    paidTotal,
    payoutCount,
    refundedTotal,
    refusals,
    refusalRate: attempts === 0 ? 0 : refusals / attempts,
  };
}
