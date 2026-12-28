import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import type { SalesCreditNotesDomainService } from '@domain/customer-billing/services/sales-credit-notes.service';
import type { GoodsReceiptItemRow } from '@domain/goods-receipts/repositories/goods-receipt-items.repository';
import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import type { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import type { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Logger } from '@nestjs/common';
import { TransitLossesService } from './transit-losses.service';

beforeAll(() => Logger.overrideLogger(false));

const receipt = (overrides: Partial<GoodsReceiptRow> = {}) =>
  ({
    id: 'gr-1',
    grNumber: 'GR-00001',
    legalEntityId: 'le-retail',
    inboundDeliveryId: 'del-1',
    receivedDate: '2026-12-19T06:00:00Z',
    writeOffReason: 'Crushed in the van',
    transitLossBorneBy: null,
    suppliedByOtherCompany: true,
    ...overrides,
  }) as GoodsReceiptRow;

const item = (overrides: Partial<GoodsReceiptItemRow> = {}) =>
  ({
    id: 'gri-1',
    purchaseOrderItemId: 'poi-1',
    inventoryItemName: 'Paracetamol 500',
    writtenOffPrimaryQty: 2,
    ...overrides,
  }) as GoodsReceiptItemRow;

function setup(supplyingLegalEntityId: string) {
  const applyReturn = jest.fn();
  const applyInvoicing = jest.fn();
  const createCreditNote = jest.fn().mockResolvedValue({
    id: 'cn-1',
    invoiceNumber: 'CN/2026-27/00001',
    subtotal: 2000n,
    taxAmount: 240n,
    totalAmount: 2240n,
    lines: [
      {
        correctsLineId: 'line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-tab',
        stockQty: '2',
        unitPrice: 1000n,
        taxableValue: 2000n,
        taxAmount: 240n,
      },
    ],
  });
  const createIntercompanyCreditNote = jest.fn().mockResolvedValue({ id: 'sb-cn-1' });
  const runAtSite = jest.fn((_site: unknown, work: () => Promise<unknown>) => work());
  const service = new TransitLossesService(
    {
      findIdsOfLines: jest.fn().mockResolvedValue(['po-1']),
      findDetailOrThrow: jest.fn().mockResolvedValue({ poNumber: 'PO-00001', supplyingLegalEntityId }),
      syncProgressOfItems: jest.fn(),
    } as unknown as PurchaseOrdersDomainService,
    { applyReturn, applyInvoicing } as unknown as PurchaseOrderItemsDomainService,
    {
      findDetailOrThrow: jest.fn().mockResolvedValue({ deliveryNumber: 'IND-1', outboundDeliveryId: 'od-1' }),
    } as unknown as InboundDeliveriesDomainService,
    {
      requireInvoiceOfDelivery: jest.fn().mockResolvedValue({
        id: 'inv-1',
        invoiceNumber: 'IN/2026-27/00001',
        siteId: 'site-medchal',
        legalEntityId: 'le-healthcare',
        outboundDeliveryId: 'delivery-1',
      }),
      findLines: jest
        .fn()
        .mockResolvedValue([
          { id: 'line-1', outboundDeliveryItemId: 'di-1', stockQty: '10.000', taxableValue: 10000n },
        ]),
    } as unknown as CustomerBillingDomainService,
    { create: createCreditNote } as unknown as SalesCreditNotesDomainService,
    {
      findItemRows: jest.fn().mockResolvedValue([{ id: 'di-1', purchaseOrderItemId: 'poi-1', packUomId: null }]),
    } as unknown as OutboundDeliveriesDomainService,
    { findLegalEntityFiscalYearStart: jest.fn().mockResolvedValue(4) } as unknown as PartiesDomainService,
    { runAtSite } as unknown as SiteWorkspacesDomainService,
    {
      findIntercompanyByCustomerBilling: jest.fn().mockResolvedValue({ id: 'sb-1', currencyCode: 'INR' }),
      createIntercompanyCreditNote,
      findInvoicingMoves: jest.fn().mockResolvedValue([{ purchaseOrderItemId: 'poi-1', invoicedPrimaryQty: 2 }]),
    } as unknown as SupplierBillingDomainService,
    { sync: jest.fn() } as unknown as SupplierBillingHoldsDomainService,
    { refreshPaymentStatus: jest.fn() } as unknown as SupplierBillingPaymentsDomainService,
  );
  return { service, applyReturn, applyInvoicing, createCreditNote, createIntercompanyCreditNote, runAtSite };
}

describe('TransitLossesService', () => {
  it('refuses a write-off without a reason', async () => {
    const { service } = setup('le-healthcare');
    expect(() => service.assertWriteOff(receipt({ writeOffReason: null }), [item()])).toThrow(
      expect.objectContaining({ response: expect.objectContaining({ label: 'Reason Required' }) }),
    );
  });

  it('asks whose loss it is when the stock came from another of our companies', async () => {
    const { service } = setup('le-healthcare');
    expect(() => service.assertWriteOff(receipt(), [item()])).toThrow(
      expect.objectContaining({ response: expect.objectContaining({ label: 'Whose Loss' }) }),
    );
  });

  it('refuses naming whose loss it is within one company', async () => {
    const { service } = setup('le-retail');
    expect(() =>
      service.assertWriteOff(receipt({ transitLossBorneBy: 'RECEIVING', suppliedByOtherCompany: false }), [item()]),
    ).toThrow(expect.objectContaining({ response: expect.objectContaining({ label: 'Loss Within One Company' }) }));
  });

  it('leaves the PO and invoices alone when the loss is the receiving company’s', async () => {
    const { service, applyReturn, createCreditNote } = setup('le-healthcare');
    await service.settle(receipt({ transitLossBorneBy: 'RECEIVING' }), [item()], 'user-1');
    expect(applyReturn).not.toHaveBeenCalled();
    expect(createCreditNote).not.toHaveBeenCalled();
  });

  it("returns the loss on the PO and credits both invoices when it is the supplying company's", async () => {
    const { service, applyReturn, applyInvoicing, createCreditNote, createIntercompanyCreditNote, runAtSite } =
      setup('le-healthcare');
    await service.settle(receipt({ transitLossBorneBy: 'SUPPLYING' }), [item()], 'user-1');

    expect(applyReturn).toHaveBeenCalledWith([{ purchaseOrderItemId: 'poi-1', returnedPrimaryQty: 2 }], 'apply');
    expect(runAtSite).toHaveBeenCalledWith(
      { siteId: 'site-medchal', legalEntityId: 'le-healthcare' },
      expect.any(Function),
    );
    expect(createCreditNote).toHaveBeenCalledWith({
      correctsInvoiceId: 'inv-1',
      creditDate: '2026-12-19',
      fiscalYearStartMonth: 4,
      lines: [{ correctsLineId: 'line-1', stockQty: '2', taxableValue: 2000n }],
      createdBy: 'user-1',
    });
    expect(createIntercompanyCreditNote).toHaveBeenCalledWith(
      expect.objectContaining({
        correctsBillingId: 'sb-1',
        customerBillingId: 'cn-1',
        documentNumber: 'CN/2026-27/00001',
        lines: [expect.objectContaining({ purchaseOrderItemId: 'poi-1', primaryQty: '2', lineTotal: 2240n })],
      }),
    );
    expect(applyInvoicing).toHaveBeenCalledWith([{ purchaseOrderItemId: 'poi-1', invoicedPrimaryQty: 2 }], 'reverse');
  });
});
