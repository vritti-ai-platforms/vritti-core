import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { UomDimensionsDomainRepository } from '../repositories/uom-dimensions.repository';
import { UomDimensionsDomainService } from './uom-dimensions.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(isPhysical: boolean) {
  const update = jest.fn((id: string, data: object) =>
    Promise.resolve({ id, name: 'Weight', code: 'weight', ...data }),
  );
  const repository = {
    findById: jest.fn().mockResolvedValue({ id: 'weight', name: 'Weight', code: 'weight', isPhysical }),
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
    expect(update).toHaveBeenCalledWith('weight', { isPhysical: true });
  });
});
