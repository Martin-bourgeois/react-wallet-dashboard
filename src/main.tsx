import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { HttpWalletApi, createApi, type WalletApi } from './api';
import { SignIn } from './components/SignIn';
import './styles.css';

const SESSION_KEY = 'wallet-dashboard:api-key';

function Root() {
  // Une seule instance : la démo garde ses données tant que la page vit
  const [config] = useState(() => createApi());
  const [apiKey, setApiKey] = useState<string | null>(() => sessionStorage.getItem(SESSION_KEY));

  if (config.demo) {
    return <App api={config.api} demo />;
  }

  const baseUrl = config.baseUrl;
  if (!apiKey) {
    return (
      <SignIn
        onSubmit={async (key) => {
          try {
            await new HttpWalletApi(baseUrl, key).listAudit({ limit: 1 });
          } catch (err) {
            const status = (err as { status?: number }).status;
            if (status === 401 || status === 403) return 'Clé refusée par le serveur.';
            return 'Impossible de joindre l’API. Vérifiez la connexion.';
          }
          sessionStorage.setItem(SESSION_KEY, key);
          setApiKey(key);
          return null;
        }}
      />
    );
  }

  const api: WalletApi = new HttpWalletApi(baseUrl, apiKey);
  return (
    <App
      api={api}
      onSignOut={() => {
        sessionStorage.removeItem(SESSION_KEY);
        setApiKey(null);
      }}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
