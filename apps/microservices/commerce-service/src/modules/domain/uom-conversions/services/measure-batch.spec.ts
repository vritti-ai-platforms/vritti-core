import 'reflect-metadata';
import Decimal from '@vritti/api-sdk/decimal';
import { UomSizeKindValues } from '@/db/schema';
import type { UnitByBatchDto } from '../dto/entity/unit-by-batch.dto';
import type { UomConversionsDomainRepository } from '../repositories/uom-conversions.repository';
import { UomConversionsDomainService } from './uom-conversions.service';

const wheel: UnitByBatchDto = {
  uomId: 'wheel',
  symbol: 'wheel',
  decimals: 0,
  uomQty: 10,
  primaryUomQty: 83,
  sizeKind: UomSizeKindValues.PIECES_BY_BATCH,
  tolerancePercent: 5,
};

function setup(unit: UnitByBatchDto | null) {
  const repository = {
    findUnitByBatch: jest.fn().mockResolvedValue(unit),
    findInventoryItemPrimaryUomId: jest.fn().mockResolvedValue('kg'),
    findUoms: jest.fn().mockResolvedValue(new Map([['kg', { symbol: 'kg', decimals: 3 }]])),
  } as unknown as UomConversionsDomainRepository;
  return new UomConversionsDomainService(repository);
}

describe('UomConversionsDomainService.measureBatch', () => {
  it('keeps what the batch was measured at with its unit', async () => {
    await expect(setup(wheel).measureBatch('cheese', { uomQty: 10, primaryUomQty: 82.537 })).resolves.toEqual({
      uomId: 'wheel',
      uomQty: 10,
      primaryUomQty: 82.537,
    });
  });

  it('takes no size on an item whose sizes are all fixed', async () => {
    await expect(setup(null).measureBatch('tablet', null)).resolves.toBeNull();
    await expect(setup(null).measureBatch('tablet', { uomQty: 1, primaryUomQty: 10 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not Measured by Batch' }),
    });
  });

  it.each([
    ['a batch left unmeasured', null, 'Batch Not Measured'],
    ['part of a piece', { uomQty: 9.5, primaryUomQty: 80 }, 'Too Many Decimals'],
    ['a batch too far from the usual size', { uomQty: 10, primaryUomQty: 90 }, 'Too Far From the Usual Size'],
  ])('refuses %s', async (_case, entered, label) => {
    await expect(setup(wheel).measureBatch('cheese', entered)).rejects.toMatchObject({
      response: expect.objectContaining({ label }),
    });
  });
});

describe('UomConversionsDomainService.countPieces', () => {
  const batch = { uomId: 'wheel', uomQty: 10, primaryUomQty: 82.537 };

  function counting() {
    const repository = {
      findInventoryItemPrimaryUomId: jest.fn().mockResolvedValue('kg'),
      findUoms: jest.fn().mockResolvedValue(
        new Map([
          ['kg', { symbol: 'kg', decimals: 3 }],
          ['wheel', { symbol: 'wheel', decimals: 0 }],
        ]),
      ),
    } as unknown as UomConversionsDomainRepository;
    return new UomConversionsDomainService(repository);
  }

  it('takes the last wheels at whatever weight is left', async () => {
    const entry = { uomId: 'wheel', quantity: 2, field: 'quantity' };
    const held = { quantity: 16.518, pieces: 2 };
    await expect(counting().countPieces('cheese', entry, batch, held)).resolves.toEqual({
      quantity: 2,
      primaryUomQty: 16.518,
      pieces: 2,
    });
  });

  it.each([
    ['part of a wheel', { uomId: 'wheel', quantity: 1.5, field: 'quantity' }, 'Pieces Required'],
    ['a weight with no pieces', { uomId: 'kg', quantity: 16, field: 'quantity' }, 'Pieces Required'],
    ['more than the batch has', { uomId: 'wheel', quantity: 11, field: 'quantity' }, 'More Than the Batch Has'],
  ])('refuses %s', async (_case, entry, label) => {
    const held = { quantity: 82.537, pieces: 10 };
    await expect(counting().countPieces('cheese', entry, batch, held)).rejects.toMatchObject({
      response: expect.objectContaining({ label }),
    });
  });
});

describe('UomConversionsDomainService.priceAtUsualContent', () => {
  const fat = { uomId: 'fat', symbol: 'kg fat', uomQty: 38, primaryUomQty: 1000 };
  const priced = { unitPrice: { currency: 'INR' as const, value: '800.00' }, pricedByContent: true };

  function pricing(units: Map<string, typeof fat>) {
    const service = new UomConversionsDomainService({
      findContentUnits: jest.fn().mockResolvedValue(units),
    } as unknown as UomConversionsDomainRepository);
    jest
      .spyOn(service, 'resolveFactors')
      .mockResolvedValue({ get: () => new Decimal(1) } as unknown as Awaited<
        ReturnType<typeof service.resolveFactors>
      >);
    return service;
  }

  it('turns the price of the fat into the price of a kilogram of milk, keeping what was entered', async () => {
    const service = pricing(new Map([['milk', fat]]));
    await expect(service.priceAtUsualContent('milk', 'kg', priced)).resolves.toMatchObject({
      unitPrice: { currency: 'INR', value: '30.40' },
      contentPrice: { uomId: 'fat', unitPrice: 80_000n, uomQty: 38, primaryUomQty: 1000 },
    });
  });

  it('leaves a price of the goods as entered and refuses one of content the item does not measure', async () => {
    const service = pricing(new Map());
    const plain = { ...priced, pricedByContent: false };
    await expect(service.priceAtUsualContent('milk', 'kg', plain)).resolves.toEqual({ ...plain, contentPrice: null });
    await expect(service.priceAtUsualContent('milk', 'kg', priced)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not Priced by Content' }),
    });
  });
});
