import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConflictException, ForbiddenException } from '@vritti/api-sdk/exceptions';
import type { OfferingVariantsDomainRepository } from '../repositories/offering-variants.repository';
import { OfferingVariantsDomainService } from './offering-variants.service';

function setup(openCheckouts: number) {
  const remove = jest.fn();
  const deleteVariantValues = jest.fn();
  const repository = {
    findById: jest.fn().mockResolvedValue({ id: 'variant-1', offeringId: 'offering-1', code: 'tea-500g' }),
    findOffering: jest.fn().mockResolvedValue({ id: 'offering-1', name: 'Tea', isOwned: true }),
    countOpenCheckouts: jest.fn().mockResolvedValue(openCheckouts),
    transaction: jest.fn((fn: () => Promise<void>) => fn()),
    deleteVariantValues,
    delete: remove,
  } as unknown as OfferingVariantsDomainRepository;
  return { service: new OfferingVariantsDomainService(repository), remove, deleteVariantValues };
}

beforeAll(() => Logger.overrideLogger(false));

describe('OfferingVariantsDomainService delete', () => {
  it('deletes a variant that has been ordered, since order lines keep their own copy', async () => {
    const { service, remove, deleteVariantValues } = setup(0);
    await expect(service.delete('variant-1')).resolves.toEqual({ success: true, message: '"tea-500g" deleted.' });
    expect(deleteVariantValues).toHaveBeenCalledWith(['variant-1']);
    expect(remove).toHaveBeenCalledWith('variant-1');
  });

  it('refuses while a checkout still to become an order holds the variant', async () => {
    const { service, remove } = setup(2);
    await expect(service.delete('variant-1')).rejects.toBeInstanceOf(ConflictException);
    expect(remove).not.toHaveBeenCalled();
  });
});

function setupBulk(rows: { id: string; code: string; openCheckouts: number }[], isOwned = true) {
  const bulkDelete = jest.fn();
  const deleteVariantValues = jest.fn();
  const repository = {
    findOffering: jest.fn().mockResolvedValue({ id: 'offering-1', code: 'tea', name: 'Tea', isOwned }),
    findManyForDelete: jest.fn().mockResolvedValue(rows),
    transaction: jest.fn((fn: () => Promise<void>) => fn()),
    deleteVariantValues,
    bulkDelete,
  } as unknown as OfferingVariantsDomainRepository;
  return { service: new OfferingVariantsDomainService(repository), bulkDelete, deleteVariantValues };
}

describe('OfferingVariantsDomainService bulkDelete', () => {
  it('deletes every selected variant when none is held', async () => {
    const { service, bulkDelete, deleteVariantValues } = setupBulk([
      { id: 'variant-1', code: 'tea-250g', openCheckouts: 0 },
      { id: 'variant-2', code: 'tea-500g', openCheckouts: 0 },
    ]);
    await expect(service.bulkDelete({ offeringId: 'offering-1', ids: ['variant-1', 'variant-2'] })).resolves.toEqual({
      success: true,
      message: '2 variants removed.',
    });
    expect(deleteVariantValues).toHaveBeenCalledWith(['variant-1', 'variant-2']);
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

  it('deletes none when the offering belongs to a wider scope', async () => {
    const { service, bulkDelete } = setupBulk([{ id: 'variant-1', code: 'tea-250g', openCheckouts: 0 }], false);
    await expect(service.bulkDelete({ offeringId: 'offering-1', ids: ['variant-1'] })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(bulkDelete).not.toHaveBeenCalled();
  });
});
