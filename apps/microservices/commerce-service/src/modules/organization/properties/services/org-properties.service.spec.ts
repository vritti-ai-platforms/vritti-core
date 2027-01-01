import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import type { PropertiesDomainService } from '@domain/properties/services/properties.service';
import type { UomDomainRepository } from '@domain/uom/repositories/uom.repository';
import type { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { propertyActivitySubject } from '@vritti/commerce-activities';
import { OrgPropertiesService } from './org-properties.service';

function setup() {
  const record = jest.fn();
  const refreshFacetsShowing = jest.fn();
  const update = jest.fn().mockResolvedValue({ success: true, message: 'Property "Pack size" updated.' });
  const upsertValues = jest.fn();
  const service = new OrgPropertiesService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    {
      findById: jest.fn().mockResolvedValue({
        id: 'p1',
        code: 'size',
        name: 'Size',
        description: null,
        decimalPlaces: null,
        isMultiValued: false,
        trueLabel: null,
        falseLabel: null,
        values: [],
      }),
      update,
      upsertValues,
    } as unknown as PropertiesDomainService,
    { refreshFacetsShowing } as unknown as OfferingVariantsDomainService,
    {} as unknown as UomConversionsDomainService,
    {} as unknown as UomDomainRepository,
    {} as unknown as UomMeasuresDomainRepository,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, refreshFacetsShowing, update, upsertValues };
}

describe('OrgPropertiesService', () => {
  it('rebuilds the cached facets of every variant showing a renamed property, in one call', async () => {
    const { service, record, refreshFacetsShowing, update } = setup();
    await service.update({ id: 'p1', name: 'Pack size' });
    expect(update).toHaveBeenCalledWith('p1', { name: 'Pack size' });
    expect(refreshFacetsShowing).toHaveBeenCalledTimes(1);
    expect(refreshFacetsShowing).toHaveBeenCalledWith('size');
    expect(record).toHaveBeenCalledWith(propertyActivitySubject('p1'), {
      action: 'property.changed',
      params: {},
      changes: [{ field: 'name', from: 'Size', to: 'Pack size' }],
    });
  });

  it('rebuilds the cached facets when a value is renamed and records what changed', async () => {
    const { service, record, refreshFacetsShowing, upsertValues } = setup();
    upsertValues.mockResolvedValue({
      propertyId: 'p1',
      propertyCode: 'size',
      propertyName: 'Size',
      valueCount: 1,
      added: [],
      removed: [],
      renamed: [{ code: '100g', from: '100G', to: '100g' }],
    });
    await expect(
      service.upsertValues({ propertyId: 'p1', values: [{ id: 'v1', code: '100g', value: '100g' }] }),
    ).resolves.toEqual({ success: true, message: '"Size" now has 1 value.' });
    expect(refreshFacetsShowing).toHaveBeenCalledWith('size');
    expect(record).toHaveBeenCalledWith(propertyActivitySubject('p1'), {
      action: 'property.values_changed',
      params: { added: [], removed: [], renamed: [{ code: '100g', from: '100G', to: '100g' }] },
    });
  });

  it('rebuilds the cached facets when values are added, since each carries its place in the list', async () => {
    const { service, refreshFacetsShowing, upsertValues } = setup();
    upsertValues.mockResolvedValue({
      propertyId: 'p1',
      propertyCode: 'size',
      propertyName: 'Size',
      valueCount: 2,
      added: ['1kg'],
      removed: [],
      renamed: [],
    });
    await service.upsertValues({ propertyId: 'p1', values: [] });
    expect(refreshFacetsShowing).toHaveBeenCalledWith('size');
  });
});
