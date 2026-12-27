import {
  allowsUnpriced,
  invoicedWithGoods,
  ordersFirst,
  type PurchaseWay,
  purchaseControlsErrors,
  purchaseFlowSteps,
  receivedDirectly,
  receivedFirst,
  receivedWithInvoice,
  selfInvoiced,
  supplierInvoiced,
} from './purchase-controls';

const standard: PurchaseWay = {
  confirmation: 'NONE',
  invoicing: 'SUPPLIER_INVOICE',
  ordering: 'ORDER_REQUIRED',
  fromOwnSite: false,
};
const withInvoice: PurchaseWay = { ...standard, invoicing: 'INVOICE_WITH_GOODS' };
const selfInvoicing: PurchaseWay = { ...standard, invoicing: 'SELF_INVOICING' };
const noOrder: PurchaseWay = { ...standard, ordering: 'RECEIPT_WITHOUT_ORDER_ALLOWED' };
const noOrderWithInvoice: PurchaseWay = { ...noOrder, invoicing: 'INVOICE_WITH_GOODS' };
const ownSite: PurchaseWay = { ...standard, fromOwnSite: true };

describe('purchase controls', () => {
  it('walks the documents each combination goes through', () => {
    expect(purchaseFlowSteps(standard)).toEqual(['PURCHASE_ORDER', 'GOODS_RECEIPT', 'SUPPLIER_INVOICE']);
    expect(purchaseFlowSteps({ ...selfInvoicing, confirmation: 'INBOUND_DELIVERY' })).toEqual([
      'PURCHASE_ORDER',
      'INBOUND_DELIVERY',
      'GOODS_RECEIPT',
      'SELF_INVOICE',
    ]);
    expect(purchaseFlowSteps({ ...withInvoice, confirmation: 'ORDER_CONFIRMATION' })).toEqual([
      'PURCHASE_ORDER',
      'ORDER_CONFIRMATION',
      'RECEIVE_WITH_INVOICE',
    ]);
    expect(purchaseFlowSteps(noOrder)).toEqual(['GOODS_RECEIPT', 'SUPPLIER_INVOICE']);
    expect(purchaseFlowSteps(noOrderWithInvoice)).toEqual(['RECEIVE_WITH_INVOICE']);
    expect(purchaseFlowSteps(ownSite)).toEqual(['PURCHASE_ORDER', 'INBOUND_DELIVERY', 'GOODS_RECEIPT']);
  });

  it('sorts each combination into the one screen that receives it', () => {
    expect([standard, withInvoice, selfInvoicing, ownSite].every(ordersFirst)).toBe(true);
    expect([noOrder, noOrderWithInvoice].every(receivedDirectly)).toBe(true);
    expect([standard, withInvoice, noOrder, noOrderWithInvoice, ownSite].filter(receivedFirst)).toEqual([noOrder]);
    expect([standard, withInvoice, noOrder, noOrderWithInvoice].filter(receivedWithInvoice)).toEqual([
      noOrderWithInvoice,
    ]);
  });

  it('leaves one of our own sites out of every supplier invoice, whatever its controls hold', () => {
    const line = { invoicing: 'SELF_INVOICING', fromOwnSite: true, isEstimatedPrice: false } as const;
    expect(selfInvoiced(line)).toBe(false);
    expect(supplierInvoiced(line)).toBe(false);
    expect(invoicedWithGoods({ ...withInvoice, fromOwnSite: true })).toBe(false);
    expect(ordersFirst({ ...noOrder, fromOwnSite: true })).toBe(true);
  });

  it('leaves a self-invoiced line at an estimated price to the supplier invoice', () => {
    const line = { invoicing: 'SELF_INVOICING', fromOwnSite: false, isEstimatedPrice: false } as const;
    expect([selfInvoiced(line), supplierInvoiced(line)]).toEqual([true, false]);
    const estimated = { ...line, isEstimatedPrice: true };
    expect([selfInvoiced(estimated), supplierInvoiced(estimated)]).toEqual([false, true]);
  });

  it('leaves unpriced only what an invoice prices later or one of our own sites supplies', () => {
    expect([standard, withInvoice, selfInvoicing, noOrder, noOrderWithInvoice, ownSite].filter(allowsUnpriced)).toEqual(
      [noOrder, noOrderWithInvoice, ownSite],
    );
  });

  it('refuses confirming or announcing goods that have no order', () => {
    expect(purchaseControlsErrors({ ...noOrder, confirmation: 'INBOUND_DELIVERY' })).toEqual([
      expect.objectContaining({ field: 'confirmation' }),
    ]);
    expect(purchaseControlsErrors(noOrder)).toEqual([]);
  });
});
