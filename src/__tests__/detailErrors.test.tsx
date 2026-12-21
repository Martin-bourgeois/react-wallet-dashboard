import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { ApiError, MockWalletApi } from '../api';

describe('chargement du détail d’un portefeuille', () => {
  it('affiche l’erreur quand le relevé ne se charge pas, au lieu de la passer sous silence', async () => {
    const api = new MockWalletApi();
    const wallet = await api.createWallet({ ownerName: 'Awa Dossou', phone: '+2290197000009' });
    api.checkLedger = async () => {
      throw new ApiError('Serveur indisponible', 503);
    };

    render(<App api={api} demo initialIds={[wallet.id]} />);
    await userEvent.click(await screen.findByText('Awa Dossou'));

    expect(await screen.findByRole('status')).toHaveTextContent('Serveur indisponible');
  });
});
