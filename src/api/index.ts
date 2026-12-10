import { HttpWalletApi } from './httpApi';
import { MockWalletApi } from './mockApi';
import type { WalletApi } from './WalletApi';

export * from './WalletApi';
export { HttpWalletApi, MockWalletApi };

/** API réelle si VITE_API_URL est défini, sinon mode démo en mémoire. */
export function createApi(baseUrl: string | undefined = import.meta.env.VITE_API_URL): {
  api: WalletApi;
  demo: boolean;
} {
  if (baseUrl) return { api: new HttpWalletApi(baseUrl.replace(/\/$/, '')), demo: false };
  return { api: new MockWalletApi(150), demo: true };
}
