import { HttpWalletApi } from './httpApi';
import { MockWalletApi } from './mockApi';

export * from './WalletApi';
export { HttpWalletApi, MockWalletApi };

/**
 * API réelle si une adresse est fournie (VITE_API_URL), sinon mode démo en mémoire.
 * La clé de caisse n'est jamais figée dans le build : elle est saisie à la connexion.
 */
export function createApi(
  baseUrl: string | undefined = import.meta.env.VITE_API_URL,
): { demo: true; api: MockWalletApi } | { demo: false; baseUrl: string } {
  if (baseUrl) return { demo: false, baseUrl: baseUrl.replace(/\/$/, '') };
  return { demo: true, api: new MockWalletApi(150) };
}
