import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { PropertyTypeValues } from '@/db/schema';
import type { PropertyAllowedNumberSource, PropertySource, PropertyValueSource } from '../dto/entity/property.dto';
import type { PropertiesDomainRepository } from '../repositories/properties.repository';
import type { PropertyAllowedNumbersDomainRepository } from '../repositories/property-allowed-numbers.repository';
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
    measureId: 'weight-group',
    decimalPlaces: 2,
    isMultiValued: false,
    allowsOtherValues: true,
    trueLabel: null,
    falseLabel: null,
    isActive: true,
    sortOrder: 0,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    measureName: 'Weight',
    valueCount: 0,
    allowedNumberCount: 0,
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
    sortOrder: 0,
    createdAt: new Date(0),
    useCount: 0,
    ...overrides,
  };
}

const kg = { id: 'kg', measureId: 'weight-group', baseUnits: new Decimal(1), baseOffset: null };
const g = { id: 'g', measureId: 'weight-group', baseUnits: new Decimal('0.001'), baseOffset: null };

function setup(
  found: PropertySource,
  values: PropertyValueSource[] = [],
  allowedNumbers: PropertyAllowedNumberSource[] = [],
) {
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
    findIdsOfProperty: jest.fn().mockResolvedValue(values.map((value) => value.id)),
    createValues,
    updateValue,
    deleteValues,
  } as unknown as PropertyValuesDomainRepository;
  const replaceOfProperty = jest.fn();
  const update = jest.fn();
  Object.assign(repository, { update });
  const allowedNumbersRepository = {
    findOfProperty: jest.fn().mockResolvedValue(allowedNumbers),
    replaceOfProperty,
  } as unknown as PropertyAllowedNumbersDomainRepository;
  return {
    service: new PropertiesDomainService(repository, valuesRepository, allowedNumbersRepository),
    replaceOfProperty,
    update,
    createValues,
    updateValue,
    deleteValues,
    remove,
  };
}

beforeAll(() => Logger.overrideLogger(false));

describe('PropertiesDomainService holdValues', () => {
  it('returns a number with its unit, the figure as typed and its size in the base unit', async () => {
    const { service } = setup(property({}));
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.NUMBER, number: '250.0', unit: g }]),
    ).resolves.toEqual([{ type: PropertyTypeValues.NUMBER, number: '250', uomId: 'g', baseNumber: '0.25' }]);
  });

  it('refuses more decimals than the property takes', async () => {
    const { service } = setup(property({}));
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.NUMBER, number: '1.555', unit: kg }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Too Many Decimals' }) });
  });

  it('refuses a number without a unit on a property that measures in a unit group', async () => {
    const { service } = setup(property({}));
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.NUMBER, number: '2', unit: null }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Unit Required' }) });
  });

  it('refuses a unit of another unit group', async () => {
    const { service } = setup(property({}));
    await expect(
      service.holdValues('p1', [
        { type: PropertyTypeValues.NUMBER, number: '2', unit: { ...kg, measureId: 'length-group' } },
      ]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Wrong Unit' }) });
  });

  it('takes only the numbers the property offers when it takes no others', async () => {
    const offered = [{ id: 'a1', uomId: 'g', numberValue: '250', baseNumberValue: '0.25', uomSymbol: 'g' }];
    const { service } = setup(property({ allowsOtherValues: false }), [], offered);
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.NUMBER, number: '250', unit: g }]),
    ).resolves.toHaveLength(1);
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.NUMBER, number: '205', unit: g }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Not Offered' }) });
  });

  it('refuses a date on a number property', async () => {
    const { service } = setup(property({}));
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.DATE, date: '2026-03-12' }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Wrong Kind Of Value' }) });
  });

  it('refuses a date that does not exist', async () => {
    const { service } = setup(property({ type: PropertyTypeValues.DATE, measureId: null, decimalPlaces: null }));
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.DATE, date: '2026-02-30' }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Invalid Date' }) });
  });

  it('refuses a list entry of another property', async () => {
    const list = property({ type: PropertyTypeValues.VALUE_LIST, measureId: null, decimalPlaces: null });
    const { service } = setup(list, [listValue({ id: 'v1' })]);
    await expect(
      service.holdValues('p1', [{ type: PropertyTypeValues.VALUE_LIST, valueId: 'other' }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Unknown Value' }) });
  });
});

describe('PropertiesDomainService setAllowedNumbers', () => {
  it('replaces the numbers the property offers, each with its size in the base unit', async () => {
    const { service, replaceOfProperty, update } = setup(property({}));
    await service.setAllowedNumbers('p1', {
      allowsOtherValues: false,
      numbers: [
        { number: '250', unit: g },
        { number: '1', unit: kg },
      ],
    });
    expect(replaceOfProperty).toHaveBeenCalledWith('p1', [
      { propertyId: 'p1', numberValue: '250', uomId: 'g', baseNumberValue: '0.25' },
      { propertyId: 'p1', numberValue: '1', uomId: 'kg', baseNumberValue: '1' },
    ]);
    expect(update).toHaveBeenCalledWith('p1', { allowsOtherValues: false });
  });

  it('refuses taking only the numbers offered while none is offered', async () => {
    const { service } = setup(property({}));
    await expect(service.setAllowedNumbers('p1', { allowsOtherValues: false, numbers: [] })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'No Numbers' }),
    });
  });

  it('refuses the same number twice', async () => {
    const { service } = setup(property({}));
    await expect(
      service.setAllowedNumbers('p1', {
        allowsOtherValues: true,
        numbers: [
          { number: '250', unit: g },
          { number: '250.0', unit: g },
        ],
      }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Duplicate Number' }) });
  });
});

describe('PropertiesDomainService upsertValues', () => {
  const list = property({ type: PropertyTypeValues.VALUE_LIST, measureId: null, decimalPlaces: null });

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
