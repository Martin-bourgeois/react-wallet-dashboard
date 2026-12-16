import { formatDate } from '../format';
import type { AuditEvent, AuditKind, Wallet } from '../types';

interface Props {
  events: AuditEvent[];
  names: Map<string, Wallet>;
  onRefresh: () => Promise<void>;
}

const KIND: Record<AuditKind, { label: string; tone: 'ok' | 'warn' | 'bad' }> = {
  VERIFICATION_CONFIRMED: { label: 'Identité confirmée', tone: 'ok' },
  VERIFICATION_REJECTED: { label: 'Identité refusée', tone: 'bad' },
  DAILY_LIMIT_REFUSED: { label: 'Plafond dépassé', tone: 'warn' },
  RECIPIENT_NOT_VERIFIED: { label: 'Paiement bloqué (non vérifié)', tone: 'warn' },
};

/** Journal des contrôles automatiques et des confirmations d'identité, du plus récent au plus ancien. */
export function AuditView({ events, names, onRefresh }: Props) {
  return (
    <section className="card">
      <div className="section-head">
        <h3>Événements</h3>
        <button type="button" className="ghost" onClick={() => void onRefresh()}>
          Actualiser
        </button>
      </div>
      {events.length === 0 ? (
        <p className="muted">Aucun contrôle enregistré pour l’instant.</p>
      ) : (
        <div className="table-wrap">
          <table aria-label="Journal des contrôles">
            <thead>
              <tr>
                <th>Date</th>
                <th>Événement</th>
                <th>Portefeuille</th>
                <th>Détail</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td>{formatDate(e.createdAt)}</td>
                  <td>
                    <span className={`status status-${KIND[e.kind].tone}`}>{KIND[e.kind].label}</span>
                  </td>
                  <td>{e.walletId ? (names.get(e.walletId)?.ownerName ?? e.walletId.slice(0, 8)) : '—'}</td>
                  <td>{e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
