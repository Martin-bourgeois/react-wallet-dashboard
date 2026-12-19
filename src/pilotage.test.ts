import { describe, expect, it } from 'vitest';
import { computePilotage } from './pilotage';
import type { AuditEvent, Transaction } from './types';

const NOW = new Date('2026-12-19T10:00:00Z');

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'tx',
  type: 'TRANSFER',
  status: 'COMPLETED',
  amount: 1000,
  currency: 'XOF',
  fromWalletId: 'coop',
  toWalletId: 'producteur',
  reference: null,
  refundOfId: null,
  refundedAmount: 0,
  createdAt: '2026-12-19T08:00:00Z',
  ...over,
});

const audit = (kind: AuditEvent['kind'], createdAt: string): AuditEvent => ({
  id: createdAt,
  kind,
  walletId: 'producteur',
  detail: '',
  createdAt,
});

describe('computePilotage', () => {
  it('compte un transfert une seule fois même vu depuis deux portefeuilles', () => {
    const shared = tx({ id: 'a', amount: 2500 });
    const result = computePilotage([shared, { ...shared }], [], NOW);
    expect(result.payoutCount).toBe(1);
    expect(result.paidTotal).toBe(2500);
  });

  it('répartit les paiements par jour sur la fenêtre, du plus ancien au plus récent', () => {
    const result = computePilotage(
      [
        tx({ id: '1', amount: 1000, createdAt: '2026-12-19T01:00:00Z' }),
        tx({ id: '2', amount: 400, createdAt: '2026-12-17T23:59:00Z' }),
      ],
      [],
      NOW,
    );
    expect(result.days).toHaveLength(7);
    expect(result.days[0].day).toBe('2026-12-13');
    expect(result.days.at(-1)).toMatchObject({ day: '2026-12-19', paid: 1000, payouts: 1 });
    expect(result.days.find((d) => d.day === '2026-12-17')).toMatchObject({ paid: 400, payouts: 1 });
  });

  it('ignore ce qui est plus ancien que la fenêtre', () => {
    const result = computePilotage([tx({ id: 'old', createdAt: '2026-12-01T10:00:00Z' })], [], NOW);
    expect(result.payoutCount).toBe(0);
    expect(result.paidTotal).toBe(0);
  });

  it('additionne les remboursements séparément des paiements', () => {
    const result = computePilotage(
      [tx({ id: 'r', type: 'REFUND', amount: 300, fromWalletId: 'producteur', toWalletId: 'coop' })],
      [],
      NOW,
    );
    expect(result.refundedTotal).toBe(300);
    expect(result.paidTotal).toBe(0);
  });

  it('calcule le taux de refus sur les tentatives de paiement, sans diviser par zéro', () => {
    expect(computePilotage([], [], NOW).refusalRate).toBe(0);

    const result = computePilotage(
      [tx({ id: '1' }), tx({ id: '2' }), tx({ id: '3' })],
      [
        audit('DAILY_LIMIT_REFUSED', '2026-12-19T09:00:00Z'),
        audit('RECIPIENT_NOT_VERIFIED', '2026-12-18T09:00:00Z'),
        audit('VERIFICATION_CONFIRMED', '2026-12-18T09:00:00Z'),
        audit('DAILY_LIMIT_REFUSED', '2026-11-01T09:00:00Z'),
      ],
      NOW,
    );
    expect(result.refusals).toBe(2);
    expect(result.refusalRate).toBeCloseTo(2 / 5);
  });
});
