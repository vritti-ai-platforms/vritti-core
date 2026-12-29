import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import type { ReceiptBlockersDto } from '@domain/import-consignments/dto/entity/receipt-blockers.dto';
import type { DeclaredLine } from '@domain/import-consignments/repositories/customs-declarations.repository';
import { CustomsDeclarationsDomainService } from '@domain/import-consignments/services/customs-declarations.service';
import { ImportConsignmentCostsDomainService } from '@domain/import-consignments/services/import-consignment-costs.service';
import { ImportConsignmentsDomainService } from '@domain/import-consignments/services/import-consignments.service';
import {
  ImportLandedCostsDomainService,
  type LandedShare,
  type LandingDifference,
  type LandingMove,
} from '@domain/import-consignments/services/import-landed-costs.service';
import {
  type DeclaredBasis,
  ImportWorkingsDomainService,
  type LineDuty,
} from '@domain/import-consignments/services/import-workings.service';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { Injectable, Logger } from '@nestjs/common';
import type Decimal from '@vritti/api-sdk/decimal';
import _ from '@vritti/api-sdk/lodash';
import {
  type BilledCostCategory,
  type ConsignedImport,
  CostDistributionMethodValues,
  CostSourceTypeValues,
  ExchangeRateUsageValues,
  type ExchangeRatio,
  type ImportConsignment,
  type WorkedImport,
  workOutImport,
} from '@/db/schema';

export interface ImportReceiptMove {
  goodsReceiptItemId: string;
  inboundDeliveryLineId: string;
  quantity: Decimal.Value;
}

// What a goods receipt's items take of the consignments they came on, and what each item's order then does not charge
export interface ImportReceipt {
  shares: LandedShare[];
  borneByItem: Map<string, BilledCostCategory[]>;
}

export interface SettledImportCost {
  consignmentCostId: string;
  invoicedValue: bigint | null;
}

export interface ImportState {
  consigned: ConsignedImport;
  worked: WorkedImport;
  assessed: DeclaredLine[] | null;
  duty: LineDuty;
}

@Injectable()
export class ImportLandingService {
  private readonly logger = new Logger(ImportLandingService.name);

  constructor(
    private readonly consignmentsService: ImportConsignmentsDomainService,
    private readonly costsService: ImportConsignmentCostsDomainService,
    private readonly declarationsService: CustomsDeclarationsDomainService,
    private readonly workingsService: ImportWorkingsDomainService,
    private readonly landedCostsService: ImportLandedCostsDomainService,
    private readonly exchangeRatesService: ExchangeRatesDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly itemValuationService: ItemValuationDomainService,
  ) {}

  // Records what a goods receipt's items take of the duty and costs of the import consignments they came on, in the
  // caller's transaction; an item on no consignment takes nothing and its order charges it as before
  async accrueReceipt(moves: ImportReceiptMove[]): Promise<ImportReceipt> {
    const lines = await this.consignmentsService.findByDeliveryLines(
      _.uniq(moves.map((move) => move.inboundDeliveryLineId)),
    );
    const receipt: ImportReceipt = { shares: [], borneByItem: new Map() };
    const lineByDeliveryLine = _.keyBy(lines, 'inboundDeliveryLineId');
    for (const consignmentId of _.uniq(lines.map((line) => line.consignmentId))) {
      const consignment = await this.consignmentsService.findByIdOrThrow(consignmentId);
      const { consigned, worked, duty } = await this.workOutCurrent(consignment);
      const received = moves.flatMap((move): LandingMove[] => {
        const line = lineByDeliveryLine[move.inboundDeliveryLineId];
        if (!line || line.consignmentId !== consignmentId) return [];
        return [{ goodsReceiptItemId: move.goodsReceiptItemId, lineId: line.lineId, quantity: move.quantity }];
      });
      receipt.shares.push(...(await this.landedCostsService.accrue(consignment, consigned, worked, duty, received)));
      const borne = ImportWorkingsDomainService.borneBy(consigned);
      for (const move of received) receipt.borneByItem.set(move.goodsReceiptItemId, borne);
    }
    return receipt;
  }

  // Sets what posted invoices charged for costs of consignments, or that none does any more, and moves the stock that
  // took them by the difference; returns the part of each cost's difference that fell on stock already gone, in the
  // caller's transaction
  async settleCosts(settled: SettledImportCost[]): Promise<Map<string, bigint>> {
    const gone = new Map<string, bigint>();
    if (settled.length === 0) return gone;
    for (const { consignmentCostId, invoicedValue } of settled) {
      await this.costsService.setInvoicedValue(consignmentCostId, invoicedValue);
    }
    const costs = await this.costsService.findByIds(settled.map((cost) => cost.consignmentCostId));
    for (const consignmentId of _.uniq(costs.map((cost) => cost.consignmentId))) {
      for (const difference of await this.reconcile(consignmentId)) {
        if (difference.consignmentCostId === null) continue;
        const uncovered = difference.quants.reduce((total, quant) => total + quant.costDelta - quant.onHandDelta, 0n);
        gone.set(difference.consignmentCostId, (gone.get(difference.consignmentCostId) ?? 0n) + uncovered);
      }
    }
    return gone;
  }

  // Works out again what stock received on a consignment takes of its duty and costs and moves that stock's value by
  // the differences, in the caller's transaction
  async reconcile(consignmentId: string): Promise<LandingDifference[]> {
    const consignment = await this.consignmentsService.findByIdOrThrow(consignmentId);
    const { consigned, worked, duty } = await this.workOutCurrent(consignment);
    const differences = await this.landedCostsService.reconcile(consignment, consigned, worked, duty);
    for (const difference of differences) await this.applyDifference(consignment, difference);
    if (differences.length > 0) {
      this.logger.log(`Moved ${differences.length} stock costs of import consignment ${consignment.consignmentNumber}`);
    }
    return differences;
  }

  // Names what a goods receipt of a delivery would be refused for by the import it arrives on; nothing when it is on none
  async findReceiptBlockers(inboundDeliveryId: string): Promise<ReceiptBlockersDto> {
    const lines = await this.consignmentsService.findByDelivery(inboundDeliveryId);
    if (lines.length === 0) return { blockers: [] };
    const consignment = await this.consignmentsService.findByIdOrThrow(lines[0].consignmentId);
    const { consigned, worked, duty } = await this.workOutCurrent(consignment);
    const lineIds = lines.map((line) => line.lineId);
    return { blockers: this.landedCostsService.findMissing(consigned, worked, duty, lineIds) };
  }

  // Works a consignment out as things stand: by what customs assessed, else by the draft of its declaration, else as
  // expected
  async workOutCurrent(consignment: ImportConsignment): Promise<ImportState> {
    const { posted, draft } = await this.declarationsService.findCurrent(consignment.id);
    const declaration = posted ?? draft;
    const declared = declaration ? await this.declarationsService.basisOf(declaration) : null;
    const assessed = posted ? await this.declarationsService.findDeclaredLines(posted.id) : null;
    return this.workOut(consignment, declared, assessed);
  }

  // Works a consignment out by what a declaration settles, taking the customs rate of the day for a currency it
  // names no rate from
  async workOut(
    consignment: ImportConsignment,
    declared: DeclaredBasis | null,
    assessed: DeclaredLine[] | null = null,
  ): Promise<ImportState> {
    const found = await this.workingsService.findConsigned(consignment, declared);
    const rates: Record<string, ExchangeRatio> = { ...found.rates };
    for (const currencyCode of this.workingsService.missingRates(found)) {
      const ratio = await this.exchangeRatesService.findRatio(
        ExchangeRateUsageValues.CUSTOMS,
        currencyCode,
        consignment.currencyCode,
        found.onDate,
      );
      if (ratio) rates[currencyCode] = ratio;
    }
    const consigned = { ...found, rates };
    const worked = workOutImport(consigned);
    return { consigned, worked, assessed, duty: this.workingsService.dutyOf(consigned, worked, assessed) };
  }

  // Lays one difference on the stock that took it: its cost and value move, each item's valuation at its site takes the
  // difference in, and the cost is booked as the consignment's
  private async applyDifference(consignment: ImportConsignment, difference: LandingDifference): Promise<void> {
    for (const { quantId, costDelta, onHandDelta } of difference.quants) {
      const quant = await this.quantsService.revalueQuant(quantId, costDelta, onHandDelta);
      await this.itemValuationService.applyInvoiceDifference(
        { ...quant, sourceType: CostSourceTypeValues.IMPORT_CONSIGNMENT, sourceId: consignment.id },
        costDelta,
        onHandDelta,
      );
    }
    if (difference.quants.length === 0) return;
    await this.quantsService.bookCost(
      {
        category: difference.category,
        totalAmount: difference.amount,
        currencyCode: consignment.currencyCode,
        sourceType: CostSourceTypeValues.IMPORT_CONSIGNMENT,
        sourceId: consignment.id,
        distributionMethod: CostDistributionMethodValues.BY_QUANTITY,
        unallocatedAmount: 0n,
        vendorRef: consignment.consignmentNumber,
        notes: difference.consignmentCostId === null ? 'Import duty difference' : 'Import cost difference',
      },
      difference.quants.map(({ quantId, costDelta }) => ({ quantId, allocatedAmount: costDelta })),
    );
  }
}
