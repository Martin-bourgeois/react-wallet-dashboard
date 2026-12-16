import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SignIn } from '../components/SignIn';

describe('SignIn', () => {
  it('refuse une clé trop courte sans appeler l’API', async () => {
    const onSubmit = vi.fn(async () => null);
    render(<SignIn onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Clé de caisse'), 'court');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('trop courte');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('affiche le message renvoyé par la vérification de la clé', async () => {
    render(<SignIn onSubmit={async () => 'Clé refusée par le serveur.'} />);
    await userEvent.type(screen.getByLabelText('Clé de caisse'), 'cle-inconnue-2026');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Clé refusée par le serveur.');
  });
});
