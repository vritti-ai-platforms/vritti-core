import { type PurchaseType, PurchaseTypeValues } from './enums';

export const DIRECT_PURCHASE_TYPES: PurchaseType[] = [
  PurchaseTypeValues.DIRECT_PURCHASE,
  PurchaseTypeValues.DIRECT_RECEIPT,
];

export const UNPRICED_PURCHASE_TYPES: PurchaseType[] = DIRECT_PURCHASE_TYPES;

export const ORDERING_PURCHASE_TYPES: PurchaseType[] = [
  PurchaseTypeValues.ORDER_INVOICE_WITH_GOODS,
  PurchaseTypeValues.STANDARD,
  PurchaseTypeValues.ANNOUNCED,
];

export const RECEIVE_WITH_INVOICE_PURCHASE_TYPES: PurchaseType[] = [
  PurchaseTypeValues.DIRECT_PURCHASE,
  PurchaseTypeValues.ORDER_INVOICE_WITH_GOODS,
];

export const SUPPLIER_INVOICE_PURCHASE_TYPES: PurchaseType[] = [
  PurchaseTypeValues.DIRECT_RECEIPT,
  PurchaseTypeValues.STANDARD,
  PurchaseTypeValues.ANNOUNCED,
];
