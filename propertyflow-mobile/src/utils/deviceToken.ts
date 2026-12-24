import { registerDevice } from '../api/client';

/**
 * Push registration seam. Obtaining a native push token needs a provider (e.g. FCM via
 * expo-notifications) and credentials that are not configured yet; once a token is available
 * pass it here and the API stores it against the signed-in user/tenant.
 */
export async function registerPushToken(token: string | null, platform: 'ios' | 'android'): Promise<void> {
  if (!token) return;
  await registerDevice(token, platform);
}
