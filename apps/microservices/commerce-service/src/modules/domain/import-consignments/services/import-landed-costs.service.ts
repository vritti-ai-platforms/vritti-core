import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { allocateByWeight } from '@vritti/api-sdk/money';
import {
  type BilledCostCategory,
  type ConsignedImport,
  CostCategoryValues,
  deliveryCostReceived,
  type ImportConsignment,
  type ImportLandedCost,
  onHandPart,
  type WorkedImport,
} from '@/db/schema';
import { ImportLandedCostsDomainRepository } from '../repositories/import-landed-costs.repository';
import type { LineDuty } from './import-workings.service';

// What goods received on a consignment take: a quantity of one of its lines, in the item's stock unit
export interface LandingMove {
  goodsReceiptItemId: string;
  lineId: string;
  quantity: Decimal.Value;
}

export interface LandedShare {
  goodsReceiptItemId: string;
  category: BilledCostCategory;
  stockValue: bigint;
}

// How far what stock took of one cost, or of the duty, is from what it comes to now, laid on the stock it is in
export interface LandingDifference {
  consignmentCostId: string | null;
  category: BilledCostCategory;
  amount: bigint;
  quants: { quantId: string; costDelta: bigint; onHandDelta: bigint }[];
}

interface LandingSource {
  consignmentCostId: string | null;
  category: BilledCostCategory;
  valueOf: (lineId: string) => bigint | null;
}

@Injectable()
export class ImportLandedCostsDomainService {
  constructor(private readonly repository: ImportLandedCostsDomainRepository) {}

  // Records what a goods receipt's items take of their consignment's duty and costs, in proportion to what they receive
  // of each line, in the caller's transaction; refused while any of it is not known
  async accrue(
    consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber'>,
    consigned: ConsignedImport,
    worked: WorkedImport,
    duty: LineDuty,
    moves: LandingMove[],
  ): Promise<LandedShare[]> {
    const sources = this.sourcesOf(consigned, worked, duty);
    this.assertKnown(consignment, worked, sources, _.uniq(moves.map((move) => move.lineId)));
    const received = receivedByLine(await this.repository.findByConsignment(consignment.id));
    const rows = moves.flatMap((move) => {
      const before = received.get(move.lineId) ?? new Decimal(0);
      received.set(move.lineId, before.plus(move.quantity));
      return sources.map((source) => ({
        consignmentLineId: move.lineId,
        goodsReceiptItemId: move.goodsReceiptItemId,
        consignmentCostId: source.consignmentCostId,
        category: source.category,
        quantity: new Decimal(move.quantity).toNumber(),
        stockValue: this.takenBy(consigned, source, move.lineId, before, move.quantity),
      }));
    });
    await this.repository.createMany(rows);
    return rows.map(({ goodsReceiptItemId, category, stockValue }) => ({ goodsReceiptItemId, category, stockValue }));
  }

  // Works out again what stock already received takes of its consignment's duty and costs, records it and returns the
  // differences to lay on that stock, in the caller's transaction; refused while any of it is not known
  async reconcile(
    consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber'>,
    consigned: ConsignedImport,
    worked: WorkedImport,
    duty: LineDuty,
  ): Promise<LandingDifference[]> {
    const landed = await this.repository.findByConsignment(consignment.id);
    if (landed.length === 0) return [];
    const sources = this.sourcesOf(consigned, worked, duty);
    this.assertKnown(consignment, worked, sources, _.uniq(landed.map((row) => row.consignmentLineId)));

    const received = new Map<string, Decimal>();
    const differences: LandingDifference[] = [];
    // Every receipt item has one row of the duty, which also says how much it received
    for (const receipt of landed.filter((row) => row.consignmentCostId === null)) {
      const lineId = receipt.consignmentLineId;
      const before = received.get(lineId) ?? new Decimal(0);
      received.set(lineId, before.plus(receipt.quantity));
      for (const source of sources) {
        const target = this.takenBy(consigned, source, lineId, before, receipt.quantity);
        const row = landed.find(
          (each) =>
            each.goodsReceiptItemId === receipt.goodsReceiptItemId &&
            each.consignmentCostId === source.consignmentCostId,
        );
        const amount = target - (row ? row.stockValue : 0n);
        if (row && amount === 0n) continue;
        if (row) await this.repository.update(row.id, { stockValue: target });
        else {
          await this.repository.createMany([
            {
              consignmentLineId: lineId,
              goodsReceiptItemId: receipt.goodsReceiptItemId,
              consignmentCostId: source.consignmentCostId,
              category: source.category,
              quantity: receipt.quantity,
              stockValue: target,
            },
          ]);
        }
        if (amount !== 0n) differences.push(await this.differenceOn(receipt.goodsReceiptItemId, source, amount));
      }
    }
    return differences;
  }

  // Names what a goods receipt of the given lines would be refused for: what keeps their duty or a cost from being known
  findMissing(consigned: ConsignedImport, worked: WorkedImport, duty: LineDuty, lineIds: string[]): string[] {
    return this.missingOn(worked, this.sourcesOf(consigned, worked, duty), lineIds);
  }

  // Lays a difference on the stock a receipt item landed in, by quantity, with the part of it still on hand
  private async differenceOn(
    goodsReceiptItemId: string,
    source: LandingSource,
    amount: bigint,
  ): Promise<LandingDifference> {
    const quants = await this.repository.findReceiptItemQuants(goodsReceiptItemId);
    const slices = allocateByWeight(
      amount < 0n ? -amount : amount,
      quants.map((quant) => quant.receivedQuantity),
    ).map((slice) => (amount < 0n ? -slice : slice));
    return {
      consignmentCostId: source.consignmentCostId,
      category: source.category,
      amount,
      quants: quants.flatMap((quant, index) =>
        slices[index] === 0n
          ? []
          : [
              {
                quantId: quant.quantId,
                costDelta: slices[index],
                onHandDelta: onHandPart(slices[index], quant.onHand, quant.putIn),
              },
            ],
      ),
    };
  }

  // Lists what stock takes: the duty as customs, and each of the consignment's own costs
  private sourcesOf(consigned: ConsignedImport, worked: WorkedImport, duty: LineDuty): LandingSource[] {
    return [
      {
        consignmentCostId: null,
        category: CostCategoryValues.CUSTOMS,
        valueOf: (lineId) => duty.get(lineId) ?? null,
      },
      ...consigned.costs.map((cost) => ({
        consignmentCostId: cost.id,
        category: cost.category,
        valueOf: (lineId: string) =>
          worked.costShares.find((share) => share.costId === cost.id && share.lineId === lineId)?.value ?? null,
      })),
    ];
  }

  // What a quantity of a line received after another takes of what a source comes to on the whole line
  private takenBy(
    consigned: ConsignedImport,
    source: LandingSource,
    lineId: string,
    before: Decimal,
    quantity: Decimal.Value,
  ): bigint {
    const line = consigned.lines.find((each) => each.id === lineId);
    const value = source.valueOf(lineId);
    if (!line || value === null) return 0n;
    return deliveryCostReceived(value, line.quantity, before, quantity);
  }

  // Refuses working out what stock takes while duty or a cost on its lines is not known, naming what is missing
  private assertKnown(
    consignment: Pick<ImportConsignment, 'consignmentNumber'>,
    worked: WorkedImport,
    sources: LandingSource[],
    lineIds: string[],
  ): void {
    const reasons = this.missingOn(worked, sources, lineIds);
    if (reasons.length === 0) return;
    throw new BadRequestException({
      label: 'Import Costs Not Known',
      detail: `What the goods of import consignment "${consignment.consignmentNumber}" cost is not known yet: ${reasons.join('; ')}.`,
      errors: reasons.map((message) => ({ field: 'importConsignment', message })),
    });
  }

  // Names what keeps the duty or a cost on lines from being known; nothing when all of it is
  private missingOn(worked: WorkedImport, sources: LandingSource[], lineIds: string[]): string[] {
    if (sources.every((source) => lineIds.every((lineId) => source.valueOf(lineId) !== null))) return [];
    const reasons = _.uniq(
      worked.issues
        .filter((issue) => issue.lineId === null || lineIds.includes(issue.lineId))
        .map((issue) => issue.message),
    );
    return reasons.length > 0 ? reasons : ['Its duty or one of its costs is not worked out'];
  }
}

// How much of each consignment line was received already, counted once per receipt item
function receivedByLine(landed: ImportLandedCost[]): Map<string, Decimal> {
  const received = new Map<string, Decimal>();
  for (const row of landed.filter((each) => each.consignmentCostId === null)) {
    const before = received.get(row.consignmentLineId) ?? new Decimal(0);
    received.set(row.consignmentLineId, before.plus(row.quantity));
  }
  return received;
}
