import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { MockWalletApi } from '../api';

function renderApp() {
  const api = new MockWalletApi();
  render(<App api={api} demo initialIds={[]} />);
  return { api, user: userEvent.setup() };
}

async function createWallet(user: ReturnType<typeof userEvent.setup>, name: string, phone: string) {
  const form = screen.getByRole('form', { name: 'Nouveau portefeuille' });
  await user.type(within(form).getByLabelText('Titulaire'), name);
  const tel = within(form).getByLabelText('Téléphone mobile money');
  await user.clear(tel);
  await user.type(tel, phone);
  await user.click(within(form).getByRole('button', { name: 'Créer le portefeuille' }));
  await screen.findByRole('heading', { level: 2, name });
}

describe('App', () => {
  it('affiche le mode démo', async () => {
    renderApp();
    expect(await screen.findByText('Mode démo')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('total')).toHaveTextContent('0 F CFA'));
  });

  it('crée un portefeuille, fait un dépôt et met à jour le solde et l’historique', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Aïcha Dossou', '+2290197000001');

    const op = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.type(within(op).getByLabelText('Montant (F CFA)'), '15000');
    await user.click(within(op).getByRole('button', { name: 'Valider le dépôt' }));

    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('15 000 F CFA'));
    expect(screen.getByTestId('total')).toHaveTextContent('15 000 F CFA');
    expect(screen.getByTestId('ledger')).toHaveTextContent('Solde conforme au grand livre');
    expect(within(screen.getByRole('table')).getByText('Dépôt')).toBeInTheDocument();
  });

  it('affiche l’erreur « Solde insuffisant » sans modifier le solde', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Koffi', '+2290197000002');

    const op = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.click(within(op).getByRole('tab', { name: 'Retrait' }));
    await user.type(within(op).getByLabelText('Montant (F CFA)'), '500');
    await user.click(within(op).getByRole('button', { name: 'Valider le retrait' }));

    expect(await within(op).findByRole('alert')).toHaveTextContent('Solde insuffisant');
    expect(screen.getByTestId('balance')).toHaveTextContent('0 F CFA');
  });

  it('refuse un numéro qui n’est pas au format international', async () => {
    const { user } = renderApp();
    const form = screen.getByRole('form', { name: 'Nouveau portefeuille' });
    await user.type(within(form).getByLabelText('Titulaire'), 'Test');
    const tel = within(form).getByLabelText('Téléphone mobile money');
    await user.clear(tel);
    await user.type(tel, '0197000000');
    await user.click(within(form).getByRole('button', { name: 'Créer le portefeuille' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('format international');
  });
});
