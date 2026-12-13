import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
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
    expect(deleteVariantValues).toHaveBeenCalledWith('variant-1');
    expect(remove).toHaveBeenCalledWith('variant-1');
  });

  it('refuses while a checkout still to become an order holds the variant', async () => {
    const { service, remove } = setup(2);
    await expect(service.delete('variant-1')).rejects.toBeInstanceOf(ConflictException);
    expect(remove).not.toHaveBeenCalled();
  });
});
