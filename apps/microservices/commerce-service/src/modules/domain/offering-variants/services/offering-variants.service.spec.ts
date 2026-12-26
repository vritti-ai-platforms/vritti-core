import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { PropertyTypeValues } from '@/db/schema';
import type { OfferingVariantsDomainRepository } from '../repositories/offering-variants.repository';
import { OfferingVariantsDomainService } from './offering-variants.service';

function setup(openCheckouts: number) {
  const remove = jest.fn();
  const repository = {
    findById: jest.fn().mockResolvedValue({ id: 'variant-1', offeringId: 'offering-1', code: 'tea-500g' }),
    findOffering: jest.fn().mockResolvedValue({ id: 'offering-1', name: 'Tea' }),
    countOpenCheckouts: jest.fn().mockResolvedValue(openCheckouts),
    transaction: jest.fn((fn: () => Promise<void>) => fn()),
    delete: remove,
  } as unknown as OfferingVariantsDomainRepository;
  return { service: new OfferingVariantsDomainService(repository), remove };
}

beforeAll(() => Logger.overrideLogger(false));

describe('OfferingVariantsDomainService delete', () => {
  it('deletes a variant that has been ordered, since order lines keep their own copy', async () => {
    const { service, remove } = setup(0);
    await expect(service.delete('variant-1')).resolves.toEqual({ success: true, message: '"tea-500g" deleted.' });
    expect(remove).toHaveBeenCalledWith('variant-1');
  });

  it('refuses while a checkout still to become an order holds the variant', async () => {
    const { service, remove } = setup(2);
    await expect(service.delete('variant-1')).rejects.toBeInstanceOf(ConflictException);
    expect(remove).not.toHaveBeenCalled();
  });
});

function setupBulk(rows: { id: string; code: string; openCheckouts: number }[]) {
  const bulkDelete = jest.fn();
  const repository = {
    findOffering: jest.fn().mockResolvedValue({ id: 'offering-1', code: 'tea', name: 'Tea' }),
    findManyForDelete: jest.fn().mockResolvedValue(rows),
    transaction: jest.fn((fn: () => Promise<void>) => fn()),
    bulkDelete,
  } as unknown as OfferingVariantsDomainRepository;
  return { service: new OfferingVariantsDomainService(repository), bulkDelete };
}

describe('OfferingVariantsDomainService bulkDelete', () => {
  it('deletes every selected variant when none is held', async () => {
    const { service, bulkDelete } = setupBulk([
      { id: 'variant-1', code: 'tea-250g', openCheckouts: 0 },
      { id: 'variant-2', code: 'tea-500g', openCheckouts: 0 },
    ]);
    await expect(service.bulkDelete({ offeringId: 'offering-1', ids: ['variant-1', 'variant-2'] })).resolves.toEqual({
      success: true,
      message: '2 variants removed.',
    });
    expect(bulkDelete).toHaveBeenCalledWith(['variant-1', 'variant-2']);
  });

  it('deletes none and names each variant a checkout holds or the offering no longer has', async () => {
    const { service, bulkDelete } = setupBulk([
      { id: 'variant-1', code: 'tea-250g', openCheckouts: 0 },
      { id: 'variant-2', code: 'tea-500g', openCheckouts: 2 },
    ]);
    const error = await service
      .bulkDelete({ offeringId: 'offering-1', ids: ['variant-1', 'variant-2', 'variant-3'] })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      errors: [
        { field: 'ids.variant-3', message: 'No longer a variant of "Tea"' },
        { field: 'ids.variant-2', message: '"tea-500g" is in 2 checkouts still waiting to become an order.' },
      ],
    });
    expect(bulkDelete).not.toHaveBeenCalled();
  });
});

function setupGenerate(existingKeys: string[] = []) {
  const insertVariants = jest.fn((rows: { code: string }[]) =>
    Promise.resolve(rows.map((row, index) => ({ id: `new-${index}`, code: row.code }))),
  );
  const insertVariantValues = jest.fn();
  const refreshFacets = jest.fn();
  const none = {
    valueId: null,
    textValue: null,
    numberValue: null,
    uomId: null,
    baseNumberValue: null,
    booleanValue: null,
    dateValue: null,
    code: null,
    uomSymbol: null,
  };
  const number = (id: string, figure: string, base: string) => ({
    ...none,
    id,
    value: `${figure} g`,
    numberValue: figure,
    uomId: 'g',
    baseNumberValue: base,
    uomSymbol: 'g',
  });
  const size = { propertyId: 'size', propertyCode: 'size', propertyName: 'Size', optionSortOrder: 0 };
  const colour = { propertyId: 'colour', propertyCode: 'colour', propertyName: 'Colour', optionSortOrder: 1 };
  const repository = {
    findOffering: jest.fn().mockResolvedValue({
      id: 'offering-1',
      code: 'tea',
      name: 'Tea',
      taxClassId: 'tax-1',
      fulfilmentType: 'STOCK',
    }),
    countVariantOptions: jest.fn().mockResolvedValue(2),
    findVariantOptionValues: jest.fn().mockResolvedValue([
      { ...size, ...number('h-250g', '250', '0.25') },
      { ...size, ...number('h-500g', '500', '0.5') },
      { ...colour, ...none, id: 'h-red', valueId: 'v-red', value: 'Red', code: 'red' },
    ]),
    findCombinationKeys: jest.fn().mockResolvedValue(existingKeys),
    findTakenCodes: jest.fn().mockResolvedValue([]),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
    insertVariants,
    insertVariantValues,
    refreshFacets,
  } as unknown as OfferingVariantsDomainRepository;
  return { service: new OfferingVariantsDomainService(repository), insertVariants, insertVariantValues, refreshFacets };
}

describe('OfferingVariantsDomainService generate', () => {
  it("makes variants from the values the offering's variant options come in, each holding its own copy of a number", async () => {
    const { service, insertVariants, insertVariantValues, refreshFacets } = setupGenerate();
    await expect(
      service.generate({
        offeringId: 'offering-1',
        salesUomId: 'uom-1',
        combinations: [{ valueIds: ['h-red', 'h-250g'] }, { valueIds: ['h-500g'] }],
      }),
    ).resolves.toEqual({ success: true, message: '2 variants created.' });
    expect(insertVariants.mock.calls[0][0].map((row: { code: string }) => row.code)).toEqual([
      'tea-250g-red',
      'tea-500g',
    ]);
    expect(insertVariantValues).toHaveBeenCalledWith([
      { variantId: 'new-0', propertyId: 'size', numberValue: '250', uomId: 'g', baseNumberValue: '0.25' },
      { variantId: 'new-0', propertyId: 'colour', valueId: 'v-red' },
      { variantId: 'new-1', propertyId: 'size', numberValue: '500', uomId: 'g', baseNumberValue: '0.5' },
    ]);
    expect(refreshFacets).toHaveBeenCalledWith(['new-0', 'new-1']);
  });

  it('refuses a value the offering does not come in', async () => {
    const { service, insertVariants } = setupGenerate();
    await expect(
      service.generate({ offeringId: 'offering-1', salesUomId: 'uom-1', combinations: [{ valueIds: ['h-1kg'] }] }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Unknown Value' }) });
    expect(insertVariants).not.toHaveBeenCalled();
  });

  it('refuses two values of one variant option in a combination', async () => {
    const { service } = setupGenerate();
    await expect(
      service.generate({
        offeringId: 'offering-1',
        salesUomId: 'uom-1',
        combinations: [{ valueIds: ['h-250g', 'h-500g'] }],
      }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Duplicate Option' }) });
  });

  it('skips a combination that already exists', async () => {
    const { service, insertVariants } = setupGenerate(['size:n:250:g']);
    await expect(
      service.generate({ offeringId: 'offering-1', salesUomId: 'uom-1', combinations: [{ valueIds: ['h-250g'] }] }),
    ).resolves.toEqual({
      success: true,
      message: 'Nothing to create — every selected combination already exists.',
    });
    expect(insertVariants).not.toHaveBeenCalled();
  });
});

describe('OfferingVariantsDomainService setPropertyValues', () => {
  it('replaces what the variant holds for the property and rebuilds its cached facets', async () => {
    const deleteVariantValuesOfProperty = jest.fn();
    const insertVariantValues = jest.fn();
    const refreshFacets = jest.fn();
    const repository = {
      findById: jest.fn().mockResolvedValue({ id: 'variant-1', offeringId: 'offering-1', code: 'tea-500g' }),
      findOffering: jest.fn().mockResolvedValue({ id: 'offering-1', name: 'Tea' }),
      transaction: jest.fn((fn: () => Promise<void>) => fn()),
      deleteVariantValuesOfProperty,
      insertVariantValues,
      refreshFacets,
    } as unknown as OfferingVariantsDomainRepository;
    const service = new OfferingVariantsDomainService(repository);
    await expect(
      service.setPropertyValues('variant-1', { id: 'brand', name: 'Brand' }, [
        { type: PropertyTypeValues.VALUE_LIST, valueId: 'v-pedigree' },
      ]),
    ).resolves.toEqual({ success: true, message: '"Brand" saved on "tea-500g".' });
    expect(deleteVariantValuesOfProperty).toHaveBeenCalledWith(['variant-1'], 'brand');
    expect(insertVariantValues).toHaveBeenCalledWith([
      { variantId: 'variant-1', propertyId: 'brand', valueId: 'v-pedigree' },
    ]);
    expect(refreshFacets).toHaveBeenCalledWith(['variant-1']);
  });
});
