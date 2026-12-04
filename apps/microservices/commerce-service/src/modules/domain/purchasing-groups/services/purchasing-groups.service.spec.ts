import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { PurchasingGroupDto } from '../dto/entity/purchasing-group.dto';
import type {
  PurchasingGroupsDomainRepository,
  PurchasingGroupWithUsage,
} from '../repositories/purchasing-groups.repository';
import { PurchasingGroupsDomainService } from './purchasing-groups.service';

beforeAll(() => Logger.overrideLogger(false));

const group = (overrides: Partial<PurchasingGroupWithUsage> = {}): PurchasingGroupWithUsage =>
  ({
    id: 'group-ph',
    code: 'ph',
    name: 'Pharma desk',
    isDefault: false,
    isActive: true,
    siteItemCount: 0,
    purchaseItemCount: 0,
    purchaseOrderCount: 0,
    createdAt: new Date('2026-11-30T00:00:00Z'),
    updatedAt: new Date('2026-11-30T00:00:00Z'),
    ...overrides,
  }) as PurchasingGroupWithUsage;

function serviceWith(repository: Record<string, jest.Mock>) {
  return new PurchasingGroupsDomainService(repository as unknown as PurchasingGroupsDomainRepository);
}

describe('PurchasingGroupsDomainService.delete', () => {
  it('deletes a group nothing uses', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(group()), delete: remove });
    await expect(service.delete('group-ph')).resolves.toEqual({
      success: true,
      message: 'Purchasing group "Pharma desk" deleted successfully.',
    });
    expect(remove).toHaveBeenCalledWith('group-ph');
  });

  it('refuses a used group and names what uses it, pointing to deactivation', async () => {
    const remove = jest.fn();
    const service = serviceWith({
      findDetail: jest.fn().mockResolvedValue(group({ siteItemCount: 3, purchaseOrderCount: 1, purchaseItemCount: 2 })),
      delete: remove,
    });
    await expect(service.delete('group-ph')).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        label: 'Purchasing Group In Use',
        detail: '"Pharma desk" is set on 3 site items, 2 purchase items and 1 purchase order. Deactivate it instead.',
      }),
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('marks only an unused group that is not the default deletable', () => {
    expect(PurchasingGroupDto.from(group()).canDelete).toBe(true);
    expect(PurchasingGroupDto.from(group({ purchaseItemCount: 1 })).canDelete).toBe(false);
    expect(PurchasingGroupDto.from(group({ isDefault: true })).canDelete).toBe(false);
  });

  it('refuses to delete the default group', async () => {
    const remove = jest.fn();
    const service = serviceWith({
      findDetail: jest.fn().mockResolvedValue(group({ isDefault: true })),
      delete: remove,
    });
    await expect(service.delete('group-ph')).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Default Purchasing Group' }),
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('reports a group out of reach', async () => {
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(undefined) });
    await expect(service.delete('group-ph')).rejects.toMatchObject({ status: 404 });
  });
});

describe('PurchasingGroupsDomainService.setActive', () => {
  it('keeps the default group active', async () => {
    const update = jest.fn();
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(group({ isDefault: true })), update });
    await expect(service.setActive('group-ph', false)).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Default Purchasing Group' }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('deactivates a used group', async () => {
    const update = jest.fn().mockResolvedValue(undefined);
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(group({ siteItemCount: 5 })), update });
    await expect(service.setActive('group-ph', false)).resolves.toEqual({
      success: true,
      message: 'Purchasing group "Pharma desk" deactivated.',
    });
    expect(update).toHaveBeenCalledWith('group-ph', { isActive: false });
  });

  it('leaves a group already in the asked state untouched', async () => {
    const update = jest.fn();
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(group({ isActive: false })), update });
    await expect(service.setActive('group-ph', false)).resolves.toMatchObject({
      message: 'Purchasing group "Pharma desk" is already inactive.',
    });
    expect(update).not.toHaveBeenCalled();
  });
});

describe('PurchasingGroupsDomainService.requireAssignable', () => {
  it('refuses an inactive group on the field', async () => {
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(group({ isActive: false })) });
    await expect(service.requireAssignable('group-ph', 'purchasingGroupId')).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({
        label: 'Purchasing Group Inactive',
        errors: [{ field: 'purchasingGroupId', message: 'Purchasing group inactive' }],
      }),
    });
  });
});

describe('PurchasingGroupsDomainService.create', () => {
  it('refuses a duplicate code', async () => {
    const service = serviceWith({ isCodeTaken: jest.fn().mockResolvedValue(true) });
    await expect(service.create({ code: 'ph', name: 'Pharma desk' })).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ errors: [{ field: 'code', message: 'Code already in use' }] }),
    });
  });
});
