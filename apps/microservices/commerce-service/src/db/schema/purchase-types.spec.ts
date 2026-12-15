import { PurchaseTypeValues } from './enums';
import {
  allowsUnpriced,
  DIRECT_PURCHASE_TYPES,
  ORDERED_WITH_INVOICE_PURCHASE_TYPES,
  ordersFirst,
  purchaseTypeLabel,
  RECEIVED_FIRST_PURCHASE_TYPES,
  RECEIVED_WITH_INVOICE_PURCHASE_TYPES,
  receivedDirectly,
  SELF_INVOICED_PURCHASE_TYPES,
  SUPPLIER_INVOICE_PURCHASE_TYPES,
  transfersStock,
} from './purchase-types';

const {
  STANDARD,
  ANNOUNCED,
  ORDER_INVOICE_WITH_GOODS,
  DIRECT_RECEIPT,
  DIRECT_PURCHASE,
  PREPAID,
  SELF_INVOICING,
  STOCK_TRANSFER,
} = PurchaseTypeValues;

describe('purchase types', () => {
  it('orders first exactly where the flow starts with a purchase order', () => {
    expect([STANDARD, ANNOUNCED, ORDER_INVOICE_WITH_GOODS, PREPAID, SELF_INVOICING].every(ordersFirst)).toBe(true);
    expect([DIRECT_RECEIPT, DIRECT_PURCHASE].some(ordersFirst)).toBe(false);
    expect(DIRECT_PURCHASE_TYPES).toEqual([DIRECT_PURCHASE, DIRECT_RECEIPT]);
  });

  it('keeps a stock transfer out of every order, direct receipt and invoice flow, unpriced', () => {
    expect(transfersStock(STOCK_TRANSFER)).toBe(true);
    expect([STANDARD, DIRECT_RECEIPT, DIRECT_PURCHASE, SELF_INVOICING].some(transfersStock)).toBe(false);
    expect(ordersFirst(STOCK_TRANSFER)).toBe(false);
    expect(receivedDirectly(STOCK_TRANSFER)).toBe(false);
    expect(allowsUnpriced(STOCK_TRANSFER)).toBe(true);
    expect(RECEIVED_FIRST_PURCHASE_TYPES).not.toContain(STOCK_TRANSFER);
    expect(RECEIVED_WITH_INVOICE_PURCHASE_TYPES).not.toContain(STOCK_TRANSFER);
    expect(ORDERED_WITH_INVOICE_PURCHASE_TYPES).not.toContain(STOCK_TRANSFER);
    expect(SUPPLIER_INVOICE_PURCHASE_TYPES).not.toContain(STOCK_TRANSFER);
    expect(SELF_INVOICED_PURCHASE_TYPES).not.toContain(STOCK_TRANSFER);
  });

  it('leaves only the direct types unpriced until their invoice', () => {
    expect(allowsUnpriced(DIRECT_PURCHASE)).toBe(true);
    expect(allowsUnpriced(DIRECT_RECEIPT)).toBe(true);
    expect(allowsUnpriced(STANDARD)).toBe(false);
  });

  it('groups the types by the step their goods arrive with', () => {
    expect(RECEIVED_FIRST_PURCHASE_TYPES).toEqual([DIRECT_RECEIPT]);
    expect(RECEIVED_WITH_INVOICE_PURCHASE_TYPES).toEqual([DIRECT_PURCHASE]);
    expect(ORDERED_WITH_INVOICE_PURCHASE_TYPES).toEqual([ORDER_INVOICE_WITH_GOODS]);
  });

  it('invoices through a supplier invoice every type whose flow has one', () => {
    expect(SUPPLIER_INVOICE_PURCHASE_TYPES).toEqual([DIRECT_RECEIPT, STANDARD, ANNOUNCED, PREPAID]);
  });

  it('reads each type as its words, small words kept lower', () => {
    expect(purchaseTypeLabel(STANDARD)).toBe('Standard');
    expect(purchaseTypeLabel(ORDER_INVOICE_WITH_GOODS)).toBe('Order Invoice with Goods');
    expect(purchaseTypeLabel(SELF_INVOICING)).toBe('Self Invoicing');
    expect(purchaseTypeLabel(STOCK_TRANSFER)).toBe('Stock Transfer');
  });
});
