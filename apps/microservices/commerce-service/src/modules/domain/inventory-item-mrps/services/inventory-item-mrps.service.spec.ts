import 'reflect-metadata';
import { InventoryItemMrpSelectModeValues } from '../dto/request/inventory-item-mrps-select-query.dto';
import type { InventoryItemMrpsDomainRepository } from '../repositories/inventory-item-mrps.repository';
import { InventoryItemMrpsDomainService } from './inventory-item-mrps.service';

const page = {
  options: [
    {
      value: 'mrp-1',
      label: '12550',
      description: 'Currently printed',
      additionals: { amount: '12550', currencyCode: 'INR', uomSymbol: 'strip' },
    },
  ],
  hasMore: false,
};

function setup() {
  const repository = {
    findForItemSelectOptions: jest.fn().mockResolvedValue(page),
    findForVariantSelectOptions: jest.fn().mockResolvedValue(page),
  };
  return {
    repository,
    service: new InventoryItemMrpsDomainService(repository as unknown as InventoryItemMrpsDomainRepository),
  };
}

const ALL_KEYS = 'amount,currencyCode,uomSymbol,amountLabel';

describe('InventoryItemMrpsDomainService.findForSelect', () => {
  it('lists an item’s MRPs in item mode and a variant’s in variant mode', async () => {
    const { repository, service } = setup();
    await service.findForSelect({ mode: InventoryItemMrpSelectModeValues.ITEM, inventoryItemId: 'item-1' });
    await service.findForSelect({ mode: InventoryItemMrpSelectModeValues.VARIANT, variantId: 'var-1' });
    expect(repository.findForItemSelectOptions).toHaveBeenCalledWith(expect.anything(), {
      inventoryItemId: 'item-1',
      uomId: undefined,
      currencyCode: undefined,
    });
    expect(repository.findForVariantSelectOptions).toHaveBeenCalledWith(expect.anything(), {
      variantId: 'var-1',
      currencyCode: undefined,
      catalogId: undefined,
    });
  });

  it('reads amountLabel in its currency per its unit, the currency left out when the picker names it', async () => {
    const { service } = setup();
    const plain = await service.findForSelect({
      mode: InventoryItemMrpSelectModeValues.ITEM,
      inventoryItemId: 'item-1',
      additionalKeys: ALL_KEYS,
    });
    const priced = await service.findForSelect({
      mode: InventoryItemMrpSelectModeValues.ITEM,
      inventoryItemId: 'item-1',
      currencyCode: 'INR',
      additionalKeys: ALL_KEYS,
    });
    expect(plain.options[0].additionals).toMatchObject({ amountLabel: 'INR 125.50 / strip' });
    expect(priced.options[0].additionals).toMatchObject({ amountLabel: '125.50 / strip' });
  });

  it('leaves amountLabel out when not asked for', async () => {
    const { service } = setup();
    const result = await service.findForSelect({ mode: InventoryItemMrpSelectModeValues.ITEM, inventoryItemId: 'i' });
    expect(result.options[0].additionals).not.toHaveProperty('amountLabel');
  });
});
