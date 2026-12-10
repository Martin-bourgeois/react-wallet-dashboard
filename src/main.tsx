import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { createApi } from './api';
import './styles.css';

const { api, demo } = createApi();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App api={api} demo={demo} />
  </StrictMode>,
);
