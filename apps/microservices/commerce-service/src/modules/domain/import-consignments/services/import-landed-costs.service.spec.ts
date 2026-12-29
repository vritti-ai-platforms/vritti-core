import 'reflect-metadata';
import { type ConsignedImport, CostCategoryValues, type ImportLandedCost, type WorkedImport } from '@/db/schema';
import type { ImportLandedCostsDomainRepository } from '../repositories/import-landed-costs.repository';
import { ImportLandedCostsDomainService } from './import-landed-costs.service';

const consignment = { id: 'imp-1', consignmentNumber: 'IMP-1' };
const freight = { id: 'freight', category: CostCategoryValues.FREIGHT };
const consigned = (costs: object[] = [freight]) =>
  ({ lines: [{ id: 'line-1', quantity: 100 }], costs }) as unknown as ConsignedImport;
const worked = (value: bigint | null, issues: WorkedImport['issues'] = []): WorkedImport => ({
  lines: [],
  charges: [],
  costShares: [{ costId: 'freight', lineId: 'line-1', value }],
  issues,
});
const row = (over: Partial<ImportLandedCost>) =>
  ({
    id: 'duty-1',
    consignmentLineId: 'line-1',
    goodsReceiptItemId: 'gri-1',
    consignmentCostId: null,
    category: CostCategoryValues.CUSTOMS,
    quantity: 40,
    stockValue: 400n,
    ...over,
  }) as ImportLandedCost;

function setup(landed: ImportLandedCost[] = [], onHand = 40) {
  const repository = {
    findByConsignment: jest.fn().mockResolvedValue(landed),
    createMany: jest.fn(),
    update: jest.fn(),
    findReceiptItemQuants: jest
      .fn()
      .mockResolvedValue([{ quantId: 'quant-1', receivedQuantity: 40, onHand, putIn: 40 }]),
  };
  const service = new ImportLandedCostsDomainService(repository as unknown as ImportLandedCostsDomainRepository);
  return { repository, service };
}

describe('ImportLandedCostsDomainService.accrue', () => {
  it('takes duty and costs in proportion to what is received, the last receipt the rest', async () => {
    const duty = new Map([['line-1', 1_001n]]);
    const first = setup();
    await expect(
      first.service.accrue(consignment, consigned(), worked(333n), duty, [
        { goodsReceiptItemId: 'gri-1', lineId: 'line-1', quantity: 40 },
      ]),
    ).resolves.toEqual([
      { goodsReceiptItemId: 'gri-1', category: 'CUSTOMS', stockValue: 400n },
      { goodsReceiptItemId: 'gri-1', category: 'FREIGHT', stockValue: 133n },
    ]);
    const second = setup([row({}), row({ id: 'f-1', consignmentCostId: 'freight', stockValue: 133n })]);
    await expect(
      second.service.accrue(consignment, consigned(), worked(333n), duty, [
        { goodsReceiptItemId: 'gri-2', lineId: 'line-1', quantity: 60 },
      ]),
    ).resolves.toEqual([
      { goodsReceiptItemId: 'gri-2', category: 'CUSTOMS', stockValue: 601n },
      { goodsReceiptItemId: 'gri-2', category: 'FREIGHT', stockValue: 200n },
    ]);
  });

  it('refuses goods whose duty is not known, saying what is missing', async () => {
    const { service, repository } = setup();
    const issues = [{ lineId: 'line-1', message: 'Pump has no commodity code' }];
    await expect(
      service.accrue(consignment, consigned(), worked(333n, issues), new Map([['line-1', null]]), [
        { goodsReceiptItemId: 'gri-1', lineId: 'line-1', quantity: 40 },
      ]),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Import Costs Not Known',
        detail: expect.stringContaining('Pump has no commodity code'),
      }),
    });
    expect(repository.createMany).not.toHaveBeenCalled();
  });
});

describe('ImportLandedCostsDomainService.findMissing', () => {
  it('names what a receipt would be refused for, only for the lines asked about', () => {
    const { service } = setup();
    const issues = [
      { lineId: 'line-1', message: 'Pump has no commodity code' },
      { lineId: 'line-2', message: 'Valve has no commodity code' },
      { lineId: null, message: 'No exchange rate from USD to INR on 2027-01-10' },
    ];
    const unknown = new Map([['line-1', null]]);
    expect(service.findMissing(consigned(), worked(333n, issues), unknown, ['line-1'])).toEqual([
      'Pump has no commodity code',
      'No exchange rate from USD to INR on 2027-01-10',
    ]);
    expect(service.findMissing(consigned(), worked(333n, issues), new Map([['line-1', 1n]]), ['line-1'])).toEqual([]);
    expect(service.findMissing(consigned(), worked(333n), unknown, ['line-1'])).toHaveLength(1);
  });
});

describe('ImportLandedCostsDomainService.reconcile', () => {
  it('moves only the difference, with the part still on hand, up or down', async () => {
    const landed = [row({}), row({ id: 'f-1', consignmentCostId: 'freight', stockValue: 133n })];
    const { service, repository } = setup(landed, 10);
    const differences = await service.reconcile(consignment, consigned(), worked(333n), new Map([['line-1', 1_200n]]));
    expect(differences).toEqual([
      {
        consignmentCostId: null,
        category: 'CUSTOMS',
        amount: 80n,
        quants: [{ quantId: 'quant-1', costDelta: 80n, onHandDelta: 20n }],
      },
    ]);
    expect(repository.update).toHaveBeenCalledWith('duty-1', { stockValue: 480n });

    const lower = await setup(landed, 10).service.reconcile(
      consignment,
      consigned(),
      worked(333n),
      new Map([['line-1', 800n]]),
    );
    expect(lower[0]).toMatchObject({ amount: -80n, quants: [{ costDelta: -80n, onHandDelta: -20n }] });
  });

  it('lays a cost added after the receipt on what was received', async () => {
    const { service, repository } = setup([row({})]);
    const differences = await service.reconcile(consignment, consigned(), worked(500n), new Map([['line-1', 1_000n]]));
    expect(differences).toMatchObject([{ consignmentCostId: 'freight', category: 'FREIGHT', amount: 200n }]);
    expect(repository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ consignmentCostId: 'freight', goodsReceiptItemId: 'gri-1', stockValue: 200n }),
    ]);
  });

  it('does nothing before any goods are received', async () => {
    const { service } = setup();
    await expect(service.reconcile(consignment, consigned(), worked(null), new Map())).resolves.toEqual([]);
  });
});
