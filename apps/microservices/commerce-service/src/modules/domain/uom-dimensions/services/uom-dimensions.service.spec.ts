import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { UomDimensionsDomainRepository } from '../repositories/uom-dimensions.repository';
import { UomDimensionsDomainService } from './uom-dimensions.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(
  isPhysical: boolean,
  measured: { measure: 'WEIGHT' | 'VOLUME' | null; measureBaseSize: string | null } = {
    measure: null,
    measureBaseSize: null,
  },
  others: { hasPriceRecords?: boolean; sameMeasure?: { id: string; name: string } } = {},
) {
  const update = jest.fn((id: string, data: object) =>
    Promise.resolve({ id, name: 'Weight', code: 'weight', ...data }),
  );
  const repository = {
    findById: jest.fn().mockResolvedValue({ id: 'weight', name: 'Weight', code: 'weight', isPhysical, ...measured }),
    findByMeasure: jest.fn().mockResolvedValue(others.sameMeasure),
    hasPriceRecords: jest.fn().mockResolvedValue(others.hasPriceRecords === true),
    update,
  } as unknown as UomDimensionsDomainRepository;
  return { service: new UomDimensionsDomainService({} as PrimaryDatabaseService, repository), update };
}

describe('UomDimensionsDomainService.update', () => {
  it('refuses turning a physical measure back', async () => {
    const { service, update } = setup(true);
    await expect(service.update('weight', { isPhysical: false })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Stays Physical',
        errors: [{ field: 'isPhysical', message: 'Stays physical' }],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('marks a measure physical', async () => {
    const { service, update } = setup(false);
    await service.update('weight', { isPhysical: true });
    expect(update).toHaveBeenCalledWith('weight', { isPhysical: true, measure: null, measureBaseSize: null });
  });

  it('says a physical dimension holds the weights, with the grams its base unit comes to', async () => {
    const { service, update } = setup(true);
    await service.update('weight', { measure: 'WEIGHT', measureBaseSize: 1000 });
    expect(update).toHaveBeenCalledWith('weight', { measure: 'WEIGHT', measureBaseSize: '1000.000000' });
  });

  it('refuses a measure without the size of the base unit, and on a dimension that is not physical', async () => {
    await expect(setup(true).service.update('weight', { measure: 'WEIGHT' })).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [{ field: 'measureBaseSize', message: 'Size is required' }] }),
    });
    await expect(
      setup(false).service.update('weight', { measure: 'WEIGHT', measureBaseSize: 1 }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Not A Physical Measure' }) });
  });

  it('refuses a second dimension of weights', async () => {
    const { service } = setup(true, undefined, { sameMeasure: { id: 'mass', name: 'Mass' } });
    await expect(service.update('weight', { measure: 'WEIGHT', measureBaseSize: 1 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Already Measured' }),
    });
  });

  it('refuses changing the size of the base unit while price records are entered in its units', async () => {
    const weights = { measure: 'WEIGHT' as const, measureBaseSize: '1000.000000' };
    const { service, update } = setup(true, weights, { hasPriceRecords: true });
    await expect(service.update('weight', { measureBaseSize: 1 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Price Records Use These Units' }),
    });
    await service.update('weight', { name: 'Mass' });
    expect(update).toHaveBeenCalledWith('weight', { name: 'Mass', ...weights });
  });
});
