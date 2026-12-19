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

async function selectWallet(user: ReturnType<typeof userEvent.setup>, name: string) {
  const list = screen.getByRole('list', { name: 'Portefeuilles' });
  await user.click(within(list).getByRole('button', { name: new RegExp(name) }));
  await screen.findByRole('heading', { level: 2, name });
}

describe('App', () => {
  it('affiche le mode démo et un encours nul au départ', async () => {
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
    const history = screen.getByRole('table', { name: 'Historique des opérations' });
    expect(within(history).getByText('Dépôt')).toBeInTheDocument();
  });

  it('affiche l’erreur « Solde insuffisant » sans modifier le solde', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Koffi Mensah', '+2290197000002');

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

  it('bloque le paiement vers un destinataire non vérifié, sans toucher au solde', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Aïcha Dossou', '+2290197000003');
    const depot = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.type(within(depot).getByLabelText('Montant (F CFA)'), '20000');
    await user.click(within(depot).getByRole('button', { name: 'Valider le dépôt' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('20 000 F CFA'));

    await createWallet(user, 'Koffi Mensah', '+2290197000008');
    await selectWallet(user, 'Aïcha Dossou');
    const op = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.click(within(op).getByRole('tab', { name: 'Transfert' }));
    await user.type(within(op).getByLabelText('Montant (F CFA)'), '5000');
    await user.selectOptions(within(op).getByLabelText('Destinataire'), screen.getByRole('option', { name: /Koffi Mensah/ }));
    await user.click(within(op).getByRole('button', { name: 'Valider le transfert' }));

    expect(await within(op).findByRole('alert')).toHaveTextContent('pas d’identité vérifiée');
    expect(screen.getByTestId('balance')).toHaveTextContent('20 000 F CFA');
  });

  it('confirme l’identité avant un paiement, et journalise les contrôles', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Aïcha Dossou', '+2290197000004');
    const depot = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.type(within(depot).getByLabelText('Montant (F CFA)'), '20000');
    await user.click(within(depot).getByRole('button', { name: 'Valider le dépôt' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('20 000 F CFA'));

    await createWallet(user, 'Koffi Mensah', '+2290197000005');
    const controls = screen.getByRole('region', { name: 'Contrôles du portefeuille' });
    await user.type(within(controls).getByLabelText('Nom sur la pièce d’identité'), 'Koffi Dossou');
    await user.click(within(controls).getByRole('button', { name: 'Confirmer l’identité' }));
    expect(await within(controls).findByRole('alert')).toHaveTextContent('ne correspond pas');

    await user.clear(within(controls).getByLabelText('Nom sur la pièce d’identité'));
    await user.type(within(controls).getByLabelText('Nom sur la pièce d’identité'), 'koffi mensah');
    await user.click(within(controls).getByRole('button', { name: 'Confirmer l’identité' }));
    expect(await within(controls).findByRole('status')).toHaveTextContent('Identité confirmée');

    await selectWallet(user, 'Aïcha Dossou');
    const op = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.click(within(op).getByRole('tab', { name: 'Transfert' }));
    await user.type(within(op).getByLabelText('Montant (F CFA)'), '5000');
    await user.selectOptions(within(op).getByLabelText('Destinataire'), screen.getByRole('option', { name: /Koffi Mensah/ }));
    await user.click(within(op).getByRole('button', { name: 'Valider le transfert' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('15 000 F CFA'));

    await user.click(screen.getByRole('button', { name: 'Journal des contrôles' }));
    const journal = await screen.findByRole('table', { name: 'Journal des contrôles' });
    expect(within(journal).getByText('Identité confirmée')).toBeInTheDocument();
    expect(within(journal).getByText('Identité refusée')).toBeInTheDocument();
  });

  it('affiche le pilotage : montant payé, nombre de paiements et taux de refus', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Aïcha Dossou', '+2290197000010');
    const controls = screen.getByRole('region', { name: 'Contrôles du portefeuille' });
    await user.type(within(controls).getByLabelText('Nom sur la pièce d’identité'), 'Aïcha Dossou');
    await user.click(within(controls).getByRole('button', { name: 'Confirmer l’identité' }));
    await within(controls).findByRole('status');
    const op = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.type(within(op).getByLabelText('Montant (F CFA)'), '20000');
    await user.click(within(op).getByRole('button', { name: 'Valider le dépôt' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('20 000 F CFA'));

    await createWallet(user, 'Koffi Mensah', '+2290197000011');
    const koffiControls = screen.getByRole('region', { name: 'Contrôles du portefeuille' });
    await user.type(within(koffiControls).getByLabelText('Nom sur la pièce d’identité'), 'Koffi Mensah');
    await user.click(within(koffiControls).getByRole('button', { name: 'Confirmer l’identité' }));
    await within(koffiControls).findByRole('status');

    await selectWallet(user, 'Aïcha Dossou');
    const transferForm = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.click(within(transferForm).getByRole('tab', { name: 'Transfert' }));
    await user.type(within(transferForm).getByLabelText('Montant (F CFA)'), '2500');
    await user.selectOptions(
      within(transferForm).getByLabelText('Destinataire'),
      screen.getByRole('option', { name: /Koffi Mensah/ }),
    );
    await user.click(within(transferForm).getByRole('button', { name: 'Valider le transfert' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('17 500 F CFA'));

    await user.click(screen.getByRole('button', { name: 'Pilotage' }));
    const stats = await screen.findByRole('region', { name: 'Indicateurs de la semaine' });
    await waitFor(() => expect(within(stats).getByText('2 500 F CFA')).toBeInTheDocument());
    expect(within(stats).getByText('Taux de refus')).toBeInTheDocument();
    expect(within(stats).getByText('0 %')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Paiements par jour' })).toBeInTheDocument();
  });

  it('rembourse un transfert depuis l’historique et met à jour les soldes', async () => {
    const { user } = renderApp();
    await createWallet(user, 'Aïcha Dossou', '+2290197000006');
    const controls = screen.getByRole('region', { name: 'Contrôles du portefeuille' });
    await user.type(within(controls).getByLabelText('Nom sur la pièce d’identité'), 'Aïcha Dossou');
    await user.click(within(controls).getByRole('button', { name: 'Confirmer l’identité' }));
    await within(controls).findByRole('status');
    const depot = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.type(within(depot).getByLabelText('Montant (F CFA)'), '20000');
    await user.click(within(depot).getByRole('button', { name: 'Valider le dépôt' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('20 000 F CFA'));

    await createWallet(user, 'Awa Dossou', '+2290197000007');
    const awaControls = screen.getByRole('region', { name: 'Contrôles du portefeuille' });
    await user.type(within(awaControls).getByLabelText('Nom sur la pièce d’identité'), 'Awa Dossou');
    await user.click(within(awaControls).getByRole('button', { name: 'Confirmer l’identité' }));
    await within(awaControls).findByRole('status');

    await selectWallet(user, 'Aïcha Dossou');
    const op = screen.getByRole('form', { name: 'Nouvelle opération' });
    await user.click(within(op).getByRole('tab', { name: 'Transfert' }));
    await user.type(within(op).getByLabelText('Montant (F CFA)'), '6000');
    await user.selectOptions(within(op).getByLabelText('Destinataire'), screen.getByRole('option', { name: /Awa Dossou/ }));
    await user.click(within(op).getByRole('button', { name: 'Valider le transfert' }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('14 000 F CFA'));

    await user.click(screen.getByRole('button', { name: /Rembourser 6 000 F CFA/ }));
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('20 000 F CFA'));
    const history = screen.getByRole('table', { name: 'Historique des opérations' });
    expect(within(history).getByText('Remboursement')).toBeInTheDocument();
  });
});
