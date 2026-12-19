import { useMemo } from 'react';
import { formatXof } from '../format';
import { computePilotage } from '../pilotage';
import type { AuditEvent, Transaction } from '../types';

interface Props {
  transactions: Transaction[];
  audit: AuditEvent[];
  now?: Date;
}

const DAY_LABELS = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' });

/** Synthèse de la semaine : montants payés aux producteurs, remboursements, refus. */
export function PilotageView({ transactions, audit, now }: Props) {
  const pilotage = useMemo(
    () => computePilotage(transactions, audit, now ?? new Date()),
    [transactions, audit, now],
  );
  const peak = Math.max(1, ...pilotage.days.map((d) => d.paid));

  return (
    <>
      <section className="stats" aria-label="Indicateurs de la semaine">
        <div className="card stat">
          <span>Payé aux producteurs (7 jours)</span>
          <strong>{formatXof(pilotage.paidTotal)}</strong>
        </div>
        <div className="card stat">
          <span>Paiements effectués</span>
          <strong>{pilotage.payoutCount}</strong>
        </div>
        <div className="card stat">
          <span>Remboursés</span>
          <strong>{formatXof(pilotage.refundedTotal)}</strong>
        </div>
        <div className="card stat">
          <span>Taux de refus</span>
          <strong>{Math.round(pilotage.refusalRate * 100)} %</strong>
        </div>
      </section>

      <section className="card" aria-label="Paiements par jour">
        <div className="section-head">
          <h3>Paiements par jour</h3>
          <span className="muted small">Jours UTC · {pilotage.refusals} refus sur la période</span>
        </div>
        <ol className="bars">
          {pilotage.days.map((d) => (
            <li key={d.day} className="bar-col">
              <span className="bar-value">{d.paid > 0 ? formatXof(d.paid) : '—'}</span>
              <span
                className="bar"
                style={{ height: `${Math.round((d.paid / peak) * 100)}%` }}
                role="img"
                aria-label={`${d.day} : ${formatXof(d.paid)}, ${d.payouts} paiement(s)`}
              />
              <span className="bar-label">{DAY_LABELS.format(new Date(`${d.day}T12:00:00Z`))}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
