import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { PropertyTypeValues } from '@/db/schema';
import type { PropertySource, PropertyValueSource } from '../dto/entity/property.dto';
import type { PropertiesDomainRepository } from '../repositories/properties.repository';
import type { PropertyValuesDomainRepository } from '../repositories/property-values.repository';
import { PropertiesDomainService } from './properties.service';

function property(overrides: Partial<PropertySource>): PropertySource {
  return {
    id: 'p1',
    organizationId: 'org',
    code: 'weight',
    name: 'Weight',
    description: null,
    type: PropertyTypeValues.NUMBER,
    uomDimensionId: 'weight-group',
    decimalPlaces: 2,
    isMultiValued: false,
    isActive: true,
    sortOrder: 0,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    unitGroupName: 'Weight',
    valueCount: 0,
    categoryCount: 0,
    offeringCount: 0,
    valueUseCount: 0,
    ...overrides,
  };
}

function listValue(overrides: Partial<PropertyValueSource>): PropertyValueSource {
  return {
    id: 'v1',
    organizationId: 'org',
    propertyId: 'p1',
    code: 'red',
    value: 'Red',
    numberValue: null,
    uomId: null,
    baseNumberValue: null,
    booleanValue: null,
    dateValue: null,
    sortOrder: 0,
    createdAt: new Date(0),
    uomSymbol: null,
    useCount: 0,
    ...overrides,
  };
}

function setup(found: PropertySource, values: PropertyValueSource[] = []) {
  const createValues = jest.fn((rows: { code: string }[]) =>
    Promise.resolve(rows.map((row) => ({ ...row, id: `new-${row.code}` }))),
  );
  const updateValue = jest.fn();
  const deleteValues = jest.fn();
  const remove = jest.fn();
  const repository = {
    findDetail: jest.fn().mockResolvedValue(found),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
    delete: remove,
  } as unknown as PropertiesDomainRepository;
  const valuesRepository = {
    findValues: jest.fn().mockResolvedValue(values),
    findValuesByCodes: jest.fn().mockResolvedValue([]),
    createValues,
    updateValue,
    deleteValues,
  } as unknown as PropertyValuesDomainRepository;
  return {
    service: new PropertiesDomainService(repository, valuesRepository),
    createValues,
    updateValue,
    deleteValues,
    remove,
  };
}

beforeAll(() => Logger.overrideLogger(false));

describe('PropertiesDomainService resolveTypedValues', () => {
  it('adds a number with its unit, keeping the figure as typed and its size in the base unit', async () => {
    const { service, createValues } = setup(property({}));
    await service.resolveTypedValues('p1', [
      { type: PropertyTypeValues.NUMBER, number: '1.50', unit: { id: 'kg', symbol: 'kg', baseNumber: '1500' } },
    ]);
    expect(createValues).toHaveBeenCalledWith([
      { propertyId: 'p1', code: '1-5-kg', value: '1.5 kg', numberValue: '1.5', uomId: 'kg', baseNumberValue: '1500' },
    ]);
  });

  it('refuses more decimals than the property takes', async () => {
    const { service } = setup(property({}));
    await expect(
      service.resolveTypedValues('p1', [
        { type: PropertyTypeValues.NUMBER, number: '1.555', unit: { id: 'kg', symbol: 'kg', baseNumber: '1555' } },
      ]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Too Many Decimals' }) });
  });

  it('refuses a number without a unit on a property that measures in a unit group', async () => {
    const { service } = setup(property({}));
    await expect(
      service.resolveTypedValues('p1', [{ type: PropertyTypeValues.NUMBER, number: '2', unit: null }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Unit Required' }) });
  });

  it('refuses a date on a number property', async () => {
    const { service } = setup(property({}));
    await expect(
      service.resolveTypedValues('p1', [{ type: PropertyTypeValues.DATE, date: '2026-03-12' }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Wrong Kind Of Value' }) });
  });

  it('refuses a date that does not exist', async () => {
    const { service } = setup(property({ type: PropertyTypeValues.DATE, uomDimensionId: null, decimalPlaces: null }));
    await expect(
      service.resolveTypedValues('p1', [{ type: PropertyTypeValues.DATE, date: '2026-02-30' }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Invalid Date' }) });
  });
});

describe('PropertiesDomainService upsertValues', () => {
  const list = property({ type: PropertyTypeValues.VALUE_LIST, uomDimensionId: null, decimalPlaces: null });

  it('renames, adds and removes values, reporting each', async () => {
    const { service, createValues, updateValue, deleteValues } = setup(list, [
      listValue({ id: 'v1', code: 'red', value: 'Red' }),
      listValue({ id: 'v2', code: 'blue', value: 'Blue' }),
    ]);
    const change = await service.upsertValues({
      propertyId: 'p1',
      values: [
        { id: 'v1', code: 'red', value: 'Crimson' },
        { code: 'green', value: 'Green' },
      ],
    });
    expect(deleteValues).toHaveBeenCalledWith(['v2']);
    expect(updateValue).toHaveBeenCalledWith('v1', { code: 'red', value: 'Crimson', sortOrder: 0 });
    expect(createValues).toHaveBeenCalledWith([{ propertyId: 'p1', code: 'green', value: 'Green', sortOrder: 1 }]);
    expect(change).toMatchObject({
      added: ['Green'],
      removed: ['Blue'],
      renamed: [{ code: 'red', from: 'Red', to: 'Crimson' }],
    });
  });

  it('refuses removing a value an offering holds', async () => {
    const { service, deleteValues } = setup(list, [listValue({ id: 'v1', useCount: 3 })]);
    await expect(service.upsertValues({ propertyId: 'p1', values: [] })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Value In Use' }),
    });
    expect(deleteValues).not.toHaveBeenCalled();
  });

  it('refuses changing the code of a value an offering holds', async () => {
    const { service } = setup(list, [listValue({ id: 'v1', useCount: 1 })]);
    await expect(
      service.upsertValues({ propertyId: 'p1', values: [{ id: 'v1', code: 'crimson', value: 'Red' }] }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Code In Use' }) });
  });
});

describe('PropertiesDomainService delete', () => {
  it('refuses while a category, an offering or a value on an offering uses the property', async () => {
    const { service, remove } = setup(property({ categoryCount: 1, offeringCount: 2, valueUseCount: 5 }));
    await expect(service.delete('p1')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Property In Use',
        detail:
          '"Weight" is used by 1 category, 2 offerings, 5 values on offerings. Take it off those first, or deactivate it.',
      }),
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes a property nothing uses', async () => {
    const { service, remove } = setup(property({}));
    await expect(service.delete('p1')).resolves.toEqual({ success: true, message: 'Property "Weight" deleted.' });
    expect(remove).toHaveBeenCalledWith('p1');
  });
});
