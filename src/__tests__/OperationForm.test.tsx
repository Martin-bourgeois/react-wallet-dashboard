import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OperationForm } from '../components/OperationForm';
import type { Wallet } from '../types';

const wallet: Wallet = {
  id: 'w1',
  ownerName: 'Aïcha Dossou',
  phone: '+2290197000001',
  currency: 'XOF',
  balance: 10_000,
  status: 'ACTIVE',
  verifiedAt: '2026-12-01T00:00:00.000Z',
  dailyLimit: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('OperationForm : clé d’idempotence par saisie', () => {
  it('une relance après erreur réutilise la même clé : pas de second débit si la première réponse s’est perdue', async () => {
    const onSubmit = vi
      .fn<(...args: unknown[]) => Promise<void>>()
      .mockRejectedValueOnce(new Error('Pas de réseau'))
      .mockResolvedValueOnce(undefined);
    render(<OperationForm wallet={wallet} others={[]} onSubmit={onSubmit as never} />);

    await userEvent.type(screen.getByLabelText('Montant (F CFA)'), '5000');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le dépôt' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pas de réseau');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le dépôt' }));

    const firstKey = onSubmit.mock.calls[0][4];
    const secondKey = onSubmit.mock.calls[1][4];
    expect(firstKey).toBeTruthy();
    expect(secondKey).toBe(firstKey);
  });

  it('une saisie modifiée après une erreur reçoit une nouvelle clé', async () => {
    const onSubmit = vi
      .fn<(...args: unknown[]) => Promise<void>>()
      .mockRejectedValueOnce(new Error('Refusé'))
      .mockResolvedValueOnce(undefined);
    render(<OperationForm wallet={wallet} others={[]} onSubmit={onSubmit as never} />);

    const amount = screen.getByLabelText('Montant (F CFA)');
    await userEvent.type(amount, '5000');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le dépôt' }));
    await screen.findByRole('alert');
    await userEvent.clear(amount);
    await userEvent.type(amount, '6000');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le dépôt' }));

    expect(onSubmit.mock.calls[1][4]).not.toBe(onSubmit.mock.calls[0][4]);
  });
});
