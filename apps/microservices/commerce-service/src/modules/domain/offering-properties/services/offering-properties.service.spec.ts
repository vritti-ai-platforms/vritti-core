import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { type HeldPropertyValue, PropertyTypeValues } from '@/db/schema';
import type { LinkedPropertyRow, OfferingPropertyValueRow } from '../dto/entity/offering-property.dto';
import type { OfferingPropertiesDomainRepository } from '../repositories/offering-properties.repository';
import { OfferingPropertiesDomainService } from './offering-properties.service';

const size = {
  propertyId: 'size',
  code: 'size',
  name: 'Size',
  type: PropertyTypeValues.VALUE_LIST,
  uomDimensionId: null,
  decimalPlaces: null,
  isMultiValued: false,
  allowsOtherValues: true,
  allowedNumberCount: 0,
  trueLabel: null,
  falseLabel: null,
  isPropertyActive: true,
};

function held(valueId: string, value: string, variantCount: number): OfferingPropertyValueRow {
  return {
    id: `row-${valueId}`,
    propertyId: 'size',
    valueId,
    code: valueId,
    value,
    textValue: null,
    numberValue: null,
    uomId: null,
    baseNumberValue: null,
    uomSymbol: null,
    allowedNumberId: null,
    booleanValue: null,
    dateValue: null,
    variantCount,
  };
}

function setup(options: {
  linked?: LinkedPropertyRow[];
  fromCategory?: (typeof size & { categoryName: string })[];
  values?: OfferingPropertyValueRow[];
  variantsHolding?: number;
}) {
  const insertValues = jest.fn();
  const deleteValues = jest.fn();
  const create = jest.fn().mockResolvedValue({ id: 'link-new' });
  const update = jest.fn();
  const remove = jest.fn();
  const repository = {
    findOffering: jest.fn().mockResolvedValue({ id: 'o1', code: 'tea', name: 'Tea', categoryId: 'c1' }),
    findCategoryApplied: jest.fn().mockResolvedValue(options.fromCategory ?? []),
    findLinked: jest.fn().mockResolvedValue(options.linked ?? []),
    findValues: jest.fn().mockResolvedValue(options.values ?? []),
    countVariantsHolding: jest.fn().mockResolvedValue(options.variantsHolding ?? 0),
    nextSortOrder: jest.fn().mockResolvedValue(3),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
    insertValues,
    deleteValues,
    create,
    update,
    delete: remove,
  } as unknown as OfferingPropertiesDomainRepository;
  return {
    service: new OfferingPropertiesDomainService(repository),
    insertValues,
    deleteValues,
    create,
    update,
    remove,
  };
}

function listValues(...valueIds: string[]): HeldPropertyValue[] {
  return valueIds.map((valueId) => ({ type: PropertyTypeValues.VALUE_LIST, valueId }));
}

const variantLink: LinkedPropertyRow = { ...size, linkId: 'link-1', isVariant: true, sortOrder: 0 };
const detailLink: LinkedPropertyRow = { ...size, linkId: 'link-1', isVariant: false, sortOrder: 0 };

beforeAll(() => Logger.overrideLogger(false));

describe('OfferingPropertiesDomainService setValues', () => {
  it('holds the values, adding the new and dropping the unticked', async () => {
    const { service, insertValues, deleteValues } = setup({
      linked: [variantLink],
      values: [held('v-250g', '250 g', 0), held('v-500g', '500 g', 2)],
    });
    await service.setValues('o1', 'size', listValues('v-500g', 'v-1kg'));
    expect(deleteValues).toHaveBeenCalledWith(['row-v-250g']);
    expect(insertValues).toHaveBeenCalledWith([{ offeringId: 'o1', propertyId: 'size', valueId: 'v-1kg' }]);
  });

  it('keeps a number on the offering itself, with its unit and its size in the base unit', async () => {
    const { service, insertValues } = setup({ linked: [variantLink] });
    await service.setValues('o1', 'size', [
      { type: PropertyTypeValues.NUMBER, number: '250', uomId: 'g', baseNumber: '0.25' },
    ]);
    expect(insertValues).toHaveBeenCalledWith([
      { offeringId: 'o1', propertyId: 'size', numberValue: '250', uomId: 'g', baseNumberValue: '0.25' },
    ]);
  });

  it('refuses dropping a value existing variants are made from', async () => {
    const { service, deleteValues } = setup({ linked: [variantLink], values: [held('v-500g', '500 g', 2)] });
    await expect(service.setValues('o1', 'size', listValues())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Value In Use' }),
    });
    expect(deleteValues).not.toHaveBeenCalled();
  });

  it('refuses a second value on a property that holds one and does not make variants', async () => {
    const { service } = setup({ linked: [detailLink] });
    await expect(service.setValues('o1', 'size', listValues('v-250g', 'v-500g'))).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'One Value Only' }),
    });
  });

  it('refuses a property the offering does not have', async () => {
    const { service } = setup({});
    await expect(service.setValues('o1', 'size', listValues())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not On Offering' }),
    });
  });
});

describe('OfferingPropertiesDomainService setVariant', () => {
  it('marks a property that comes from the category by adding the offering its own link', async () => {
    const { service, create } = setup({ fromCategory: [{ ...size, categoryName: 'Tea' }] });
    await service.setVariant({ offeringId: 'o1', propertyId: 'size', isVariant: true });
    expect(create).toHaveBeenCalledWith({ offeringId: 'o1', propertyId: 'size', isVariant: true, sortOrder: 3 });
  });

  it('refuses taking the mark off while variants are made from the property', async () => {
    const { service, update } = setup({ linked: [variantLink], variantsHolding: 4 });
    await expect(service.setVariant({ offeringId: 'o1', propertyId: 'size', isVariant: false })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Variants Use It' }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses free text as a variant option', async () => {
    const { service } = setup({ linked: [{ ...detailLink, type: PropertyTypeValues.TEXT }] });
    await expect(service.setVariant({ offeringId: 'o1', propertyId: 'size', isVariant: true })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Make Variants' }),
    });
  });
});

describe('OfferingPropertiesDomainService remove', () => {
  it('refuses a property that comes from the category', async () => {
    const { service, remove } = setup({ fromCategory: [{ ...size, categoryName: 'Tea' }] });
    await expect(service.remove('o1', 'size')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'From The Category' }),
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('removes a property chosen on the offering, leaving what it holds stored', async () => {
    const { service, remove, deleteValues } = setup({ linked: [detailLink], values: [held('v-250g', '250 g', 0)] });
    await expect(service.remove('o1', 'size')).resolves.toEqual({ success: true, message: '"Size" removed.' });
    expect(remove).toHaveBeenCalledWith('link-1');
    expect(deleteValues).not.toHaveBeenCalled();
  });
});
