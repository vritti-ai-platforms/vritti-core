import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { TransportDocumentRulesDomainService } from '@domain/transport-document-rules/services/transport-document-rules.service';
import type { Order } from '@/db/schema';
import { TransportDocumentsService } from './transport-documents.service';

const order = (overrides: Partial<Order> = {}) =>
  ({
    id: 'order-1',
    orderNumber: 'ORD-00001',
    type: 'B2B',
    currencyCode: 'INR',
    transportDocumentNumber: null,
    transportDocumentDate: null,
    ...overrides,
  }) as Order;

function setup(
  current: Order,
  stock: { quantity: number; unitCost: bigint }[],
  markup: string | null = null,
  rule: { documentName: string; threshold: bigint; currencyCode: string } | null = {
    documentName: 'E-way bill',
    threshold: 5_000_000n,
    currencyCode: 'INR',
  },
) {
  const resolve = jest.fn().mockResolvedValue(rule);
  const service = new TransportDocumentsService(
    {
      findRowOrThrow: jest.fn().mockResolvedValue(current),
      findB2bTermsOrThrow: jest.fn().mockResolvedValue({
        sellerRegistrationId: 'reg-ts',
        sellerAddress: { countryCode: 'IN', line1: 'Medchal' },
        transferMarkupPercent: markup,
      }),
      findRoundStock: jest.fn().mockResolvedValue(stock),
      setTransportDocument: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as OrdersDomainService,
    { findRegistrationJurisdictionId: jest.fn().mockResolvedValue('jur-ts') } as unknown as PartiesDomainService,
    { resolve } as unknown as TransportDocumentRulesDomainService,
  );
  return { service, resolve };
}

describe('TransportDocumentsService', () => {
  it("asks for the supplying site's region rule and values the delivery at its transfer price", async () => {
    const { service, resolve } = setup(order(), [{ quantity: 100, unitCost: 50_000n }], '10.00');
    const document = await service.findForOrder('order-1');
    expect(resolve).toHaveBeenCalledWith('IN', 'jur-ts');
    expect(document).toMatchObject({ documentName: 'E-way bill', required: true, value: { value: '55000.00' } });
  });

  it('needs no document below the threshold', async () => {
    const { service } = setup(order(), [{ quantity: 10, unitCost: 50_000n }]);
    await expect(service.assertCarried(order())).resolves.toBeNull();
  });

  it('refuses letting a delivery worth the threshold leave without its document', async () => {
    const { service } = setup(order(), [{ quantity: 100, unitCost: 50_000n }]);
    await expect(service.assertCarried(order())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'E-way bill Needed' }),
    });
  });

  it('hands the recorded document to the delivery', async () => {
    const recorded = order({ transportDocumentNumber: 'EWB-1', transportDocumentDate: '2026-12-19' });
    const { service } = setup(recorded, [{ quantity: 100, unitCost: 50_000n }]);
    await expect(service.assertCarried(recorded)).resolves.toEqual({
      name: 'E-way bill',
      number: 'EWB-1',
      date: '2026-12-19',
    });
  });

  it('has nothing to say for a shop order or where no rule applies', async () => {
    await expect(setup(order({ type: 'DELIVERY' }), []).service.findForOrder('order-1')).resolves.toBeNull();
    await expect(setup(order(), [], null, null).service.findForOrder('order-1')).resolves.toBeNull();
  });
});
