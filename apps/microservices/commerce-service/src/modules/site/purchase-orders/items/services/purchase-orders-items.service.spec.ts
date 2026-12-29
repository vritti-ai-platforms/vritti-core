import 'reflect-metadata';
import type { AddPurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/add-purchase-order-item.dto';
import { PurchaseOrdersItemsService } from './purchase-orders-items.service';

const po = {
  id: 'po-1',
  siteId: 'site-1',
  supplierId: 'sup-1',
  purchasingOrganizationId: 'porg-1',
  currencyCode: 'INR',
};
const dto = {
  purchaseOrderId: 'po-1',
  inventoryItemId: 'item-1',
  uomId: 'uom-strip',
  uomQty: 10,
  unitPrice: { currency: 'INR', value: '33.00' },
} as AddPurchaseOrderItemDto;

function setup(purchaseOrdersAddMrps: boolean) {
  const findOrRecord = jest.fn().mockRejectedValue(new Error('recorded'));
  const service = new PurchaseOrdersItemsService(
    {} as never,
    { findWritableDetailOrThrow: jest.fn().mockResolvedValue(po) } as never,
    {} as never,
    {} as never,
    { findByItemAndUnit: jest.fn().mockResolvedValue(undefined) } as never,
    {} as never,
    { assertQuantitiesFit: jest.fn() } as never,
    { canPurchaseAtSite: jest.fn() } as never,
    { assertSourced: jest.fn() } as never,
    { findOrRecord } as never,
    { purchaseOrdersAddMrps: jest.fn().mockResolvedValue(purchaseOrdersAddMrps) } as never,
    {} as never,
    {} as never,
  );
  return { service, findOrRecord };
}

describe('PurchaseOrdersItemsService.addItem MRP', () => {
  it('records a new MRP entered on the line while the purchasing org may', async () => {
    const { service, findOrRecord } = setup(true);
    await expect(
      service.addItem({ ...dto, mrp: { currency: 'INR', value: '50.00' } }, { purchasingOrgId: 'porg-1' }),
    ).rejects.toThrow('recorded');
    expect(findOrRecord).toHaveBeenCalledWith('item-1', 'uom-strip', 'INR', 5000n);
  });

  it("refuses a new MRP when the organization doesn't let the purchasing org record them", async () => {
    const { service, findOrRecord } = setup(false);
    await expect(
      service.addItem({ ...dto, mrp: { currency: 'INR', value: '50.00' } }, { purchasingOrgId: 'porg-1' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'MRP Entry Not Allowed' }),
    });
    expect(findOrRecord).not.toHaveBeenCalled();
  });

  it('refuses an MRP picked and entered at once, and one in another currency than the order', async () => {
    const { service } = setup(true);
    await expect(
      service.addItem(
        { ...dto, mrpId: 'mrp-1', mrp: { currency: 'INR', value: '50.00' } },
        { purchasingOrgId: 'porg-1' },
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Two MRPs' }) });
    await expect(
      service.addItem({ ...dto, mrp: { currency: 'USD', value: '1.00' } }, { purchasingOrgId: 'porg-1' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Wrong Currency' }),
    });
  });
});
