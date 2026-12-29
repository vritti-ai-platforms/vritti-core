import Decimal from '@vritti/api-sdk/decimal';
import { type ReceiptDeliveryCompletion, ReceiptDeliveryCompletionValues } from './enums';

// How far a delivery may stray from what is due of an order line, in percent
export interface DeliveryTolerances {
  underDeliveryTolerancePct: number;
  overDeliveryTolerancePct: number;
  unlimitedOverDelivery: boolean;
}

// What an order line has due and accepted, in any one unit
export interface DeliveredQuantity {
  due: Decimal.Value;
  accepted: Decimal.Value;
}

// The most that may be received of an order line; null when any quantity is accepted
export function mostAccepted(due: Decimal.Value, tolerances: DeliveryTolerances): Decimal | null {
  if (tolerances.unlimitedOverDelivery) return null;
  return new Decimal(due).times(new Decimal(100).plus(tolerances.overDeliveryTolerancePct)).div(100);
}

// Whether more was accepted of an order line than it allows
export function isOverDelivered({ due, accepted }: DeliveredQuantity, tolerances: DeliveryTolerances): boolean {
  const most = mostAccepted(due, tolerances);
  return most !== null && new Decimal(accepted).gt(most);
}

// Whether what was accepted reaches what is due less the short delivery tolerance
export function reachesDue({ due, accepted }: DeliveredQuantity, underDeliveryTolerancePct: number): boolean {
  return new Decimal(accepted).gte(new Decimal(due).times(new Decimal(100).minus(underDeliveryTolerancePct)).div(100));
}

// Whether a receipt completes its order line's delivery: as chosen on it, else once the line reaches what is due within
// its short delivery tolerance
export function completesDelivery(
  choice: ReceiptDeliveryCompletion,
  delivered: DeliveredQuantity,
  underDeliveryTolerancePct: number,
): boolean {
  if (choice === ReceiptDeliveryCompletionValues.COMPLETED) return true;
  if (choice === ReceiptDeliveryCompletionValues.MORE_EXPECTED) return false;
  return reachesDue(delivered, underDeliveryTolerancePct);
}
