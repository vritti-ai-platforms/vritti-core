import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { PurchaseRef } from '@/schemas/purchases';

// Why a control of a document on purchase lines is locked: its purchases own it; nothing for a manual document
export function purchaseLockTip(purchases: PurchaseRef[]): string | undefined {
  if (purchases.length === 0) return undefined;
  const numbers = purchases.map((purchase) => purchase.purchaseNumber).join(', ');
  return `Belongs to ${pluralize('purchase', purchases.length)} ${numbers} — change it from the ${pluralize('purchase', purchases.length)}.`;
}
