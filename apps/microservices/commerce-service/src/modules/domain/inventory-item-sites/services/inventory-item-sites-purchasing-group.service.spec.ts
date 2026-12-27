import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { InventoryItemSitesDomainRepository } from '../repositories/inventory-item-sites.repository';
import { InventoryItemSitesDomainService } from './inventory-item-sites.service';

beforeAll(() => Logger.overrideLogger(false));

const GROUP = { id: 'group-ph', name: 'Pharma desk' };

function serviceWith(repository: Record<string, jest.Mock>) {
  return new InventoryItemSitesDomainService(repository as unknown as InventoryItemSitesDomainRepository);
}

const legalEntity = { defaultPriceControl: 'MOVING_AVERAGE', currencyCode: 'INR' } as const;

describe('InventoryItemSitesDomainService.setPurchasingGroupMany', () => {
  it('sets the group on the carried items once each and reports the skipped ones', async () => {
    const setPurchasingGroupMany = jest.fn().mockResolvedValue(2);
    const service = serviceWith({ setPurchasingGroupMany });
    await expect(service.setPurchasingGroupMany(['a', 'b', 'b', 'c'], GROUP)).resolves.toEqual({
      success: true,
      message: 'Purchasing group "Pharma desk" set on 2 items. Skipped 1 item not carried here.',
    });
    expect(setPurchasingGroupMany).toHaveBeenCalledWith(['a', 'b', 'c'], 'group-ph', undefined);
  });

  it('sets the group at the named site', async () => {
    const setPurchasingGroupMany = jest.fn().mockResolvedValue(1);
    const service = serviceWith({ setPurchasingGroupMany });
    await expect(
      service.setPurchasingGroupMany(['a'], { id: 'group-fm', name: 'FMCG desk' }, 'site-1'),
    ).resolves.toEqual({ success: true, message: 'Purchasing group "FMCG desk" set on 1 item.' });
    expect(setPurchasingGroupMany).toHaveBeenCalledWith(['a'], 'group-fm', 'site-1');
  });

  it('refuses an empty selection without writing', async () => {
    const setPurchasingGroupMany = jest.fn();
    const service = serviceWith({ setPurchasingGroupMany });
    await expect(service.setPurchasingGroupMany([], GROUP)).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ label: 'Nothing Selected' }),
    });
    expect(setPurchasingGroupMany).not.toHaveBeenCalled();
  });

  it('refuses when the site carries none of the items', async () => {
    const service = serviceWith({ setPurchasingGroupMany: jest.fn().mockResolvedValue(0) });
    await expect(service.setPurchasingGroupMany(['a', 'b'], GROUP)).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Nothing to Set' }),
    });
  });
});

describe('InventoryItemSitesDomainService.setPurchasingGroupOnAllSites', () => {
  it('sets the group at every site carrying the item', async () => {
    const setPurchasingGroupOfItem = jest.fn().mockResolvedValue(4);
    const service = serviceWith({ setPurchasingGroupOfItem });
    await expect(service.setPurchasingGroupOnAllSites('item-1', GROUP)).resolves.toEqual({
      success: true,
      message: 'Purchasing group "Pharma desk" set at 4 sites.',
    });
    expect(setPurchasingGroupOfItem).toHaveBeenCalledWith('item-1', 'group-ph');
  });

  it('refuses an item no site carries', async () => {
    const service = serviceWith({ setPurchasingGroupOfItem: jest.fn().mockResolvedValue(0) });
    await expect(
      service.setPurchasingGroupOnAllSites('item-1', { id: 'group-ph', name: 'Pharma desk' }),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Not Carried at Any Site' }),
    });
  });
});

describe('InventoryItemSitesDomainService.create with a reference site', () => {
  const dto = { inventoryItemId: 'item-1', siteId: 'site-2', replenishment: 'MANUAL' as const };

  it("copies the reference site's purchasing group", async () => {
    const create = jest.fn().mockResolvedValue({ id: 'row', siteId: 'site-2' });
    const findByCompositeKey = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ purchasingGroupId: 'group-ph' });
    const service = serviceWith({
      create,
      findByCompositeKey,
      findUnitAllowsDecimal: jest.fn().mockResolvedValue(true),
      findTracking: jest.fn().mockResolvedValue('LOT'),
    });
    await service.create({ ...dto, referenceSiteId: 'site-1' }, 'group-default', legalEntity);
    expect(findByCompositeKey).toHaveBeenLastCalledWith('item-1', 'site-1');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ purchasingGroupId: 'group-ph' }));
  });

  it('keeps an explicit group over the reference', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'row', siteId: 'site-2' });
    const findByCompositeKey = jest.fn().mockResolvedValue(undefined);
    const service = serviceWith({
      create,
      findByCompositeKey,
      findUnitAllowsDecimal: jest.fn().mockResolvedValue(true),
      findTracking: jest.fn().mockResolvedValue('LOT'),
    });
    await service.create(
      { ...dto, purchasingGroupId: 'group-fm', referenceSiteId: 'site-1' },
      'group-default',
      legalEntity,
    );
    expect(findByCompositeKey).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ purchasingGroupId: 'group-fm' }));
  });

  it("falls back to the organization's default group", async () => {
    const create = jest.fn().mockResolvedValue({ id: 'row', siteId: 'site-2' });
    const service = serviceWith({
      create,
      findByCompositeKey: jest.fn().mockResolvedValue(undefined),
      findUnitAllowsDecimal: jest.fn().mockResolvedValue(true),
      findTracking: jest.fn().mockResolvedValue('LOT'),
    });
    await service.create(dto, 'group-default', legalEntity);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ purchasingGroupId: 'group-default' }));
  });

  it('refuses a reference site that does not carry the item', async () => {
    const service = serviceWith({ findByCompositeKey: jest.fn().mockResolvedValue(undefined) });
    await expect(
      service.create({ ...dto, referenceSiteId: 'site-1' }, 'group-default', legalEntity),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({
        errors: [{ field: 'referenceSiteId', message: 'Does not carry this item' }],
      }),
    });
  });
});
