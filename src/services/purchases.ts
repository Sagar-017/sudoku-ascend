// In-app purchases.
//
// TEST MODE (now): purchases are simulated so the whole flow can be tried in
// Expo Go without a store account. Nothing is charged.
//
// STORE MODE (before release): create one non-consumable product per GOD level
// in App Store Connect and Google Play Console, with these ids:
//   god_set_01 (₹100), god_set_02 ... god_set_10 (₹10 each)
// then replace `buy` and `restore` with calls to `expo-iap` (needs a development
// build, not Expo Go). See docs/RELEASE.md.

import { godPrice, godProductId } from '../state/rules';

export const PURCHASE_MODE: 'test' | 'store' = 'test';

export interface BuyResult {
  ok: boolean;
  productId: string;
  message?: string;
}

export async function buyGodLevel(set: number): Promise<BuyResult> {
  const productId = godProductId(set);
  // Simulated store latency
  await new Promise((r) => setTimeout(r, 600));
  return { ok: true, productId, message: `Test purchase of ₹${godPrice(set)}. No money was charged.` };
}

/** Returns the product ids the player owns (store mode reads them from the store). */
export async function restorePurchases(owned: Record<string, boolean>): Promise<string[]> {
  return Object.keys(owned).filter((k) => owned[k]);
}
