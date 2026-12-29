import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type BilledCostCategory,
  CostCategoryValues,
  convertMinorAt,
  deliveryCostBillerError,
  type ExchangeRatio,
  type ImportConsignment,
  type ImportConsignmentCost,
} from '@/db/schema';
import { ImportConsignmentCostDto } from '../dto/entity/import-consignment-cost.dto';
import type {
  AddImportCostDto,
  ImportCostFieldsDto,
  UpdateImportCostDto,
} from '../dto/request/import-consignment-cost.dto';
import { ImportConsignmentCostsDomainRepository } from '../repositories/import-consignment-costs.repository';
import { ImportLandedCostsDomainRepository } from '../repositories/import-landed-costs.repository';

@Injectable()
export class ImportConsignmentCostsDomainService {
  private readonly logger = new Logger(ImportConsignmentCostsDomainService.name);

  constructor(
    private readonly repository: ImportConsignmentCostsDomainRepository,
    private readonly landedRepository: ImportLandedCostsDomainRepository,
  ) {}

  // Adds freight, insurance or customs clearance to a consignment at the rate into its currency, in the caller's
  // transaction
  async add(
    consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber'>,
    dto: AddImportCostDto,
    exchangeRate: ExchangeRatio,
  ): Promise<CreateResponseDto<{ id: string }>> {
    await this.assertBills(consignment.id, dto.payeeSupplierId, dto.category);
    const isBorneByOrders = dto.category !== CostCategoryValues.CUSTOMS;
    if (isBorneByOrders && (await this.repository.tookOrderCost(consignment.id, dto.category))) {
      const cost = dto.category === CostCategoryValues.FREIGHT ? 'freight' : 'insurance';
      throw new ConflictException({
        label: 'Already on Stock',
        detail: `Goods of "${consignment.consignmentNumber}" were received with the ${cost} of their orders; change it there.`,
        errors: [{ field: 'category', message: `Their orders charge the ${cost}` }],
      });
    }
    const cost = await this.repository.create({
      consignmentId: consignment.id,
      category: dto.category,
      ...this.fieldsOf(dto, dto.category, exchangeRate),
    });
    this.logger.log(`Added a ${dto.category} cost to import consignment ${consignment.consignmentNumber}`);
    return { success: true, message: `Cost added to "${consignment.consignmentNumber}".`, data: { id: cost.id } };
  }

  // Changes a cost no invoice settles yet, in the caller's transaction
  async update(
    consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber'>,
    dto: UpdateImportCostDto,
    exchangeRate: ExchangeRatio,
  ): Promise<SuccessResponseDto> {
    const cost = await this.findOnConsignmentOrThrow(consignment.id, dto.id);
    await this.assertNotInvoiced(cost);
    if (dto.payeeSupplierId !== cost.payeeSupplierId) {
      await this.assertBills(consignment.id, dto.payeeSupplierId, cost.category);
    }
    await this.repository.update(cost.id, this.fieldsOf(dto, cost.category, exchangeRate));
    this.logger.log(`Changed cost ${cost.id} on import consignment ${consignment.consignmentNumber}`);
    return { success: true, message: `Cost updated on "${consignment.consignmentNumber}".` };
  }

  // Sets what a posted invoice charged for a cost in the consignment's currency, or that none does, in the caller's
  // transaction
  async setInvoicedValue(id: string, invoicedValue: bigint | null): Promise<void> {
    await this.repository.update(id, { invoicedValue });
  }

  // Returns a consignment's costs with who bills each, the invoice settling it and what stock took of it
  async findForConsignment(
    consignment: Pick<ImportConsignment, 'id' | 'currencyCode'>,
  ): Promise<ImportConsignmentCostDto[]> {
    const rows = await this.repository.findRows(consignment.id);
    return rows.map((row) => ImportConsignmentCostDto.from(row, consignment.currencyCode));
  }

  // Returns one of a consignment's costs, throwing when it is not on it
  async findOnConsignment(
    consignment: Pick<ImportConsignment, 'id' | 'currencyCode'>,
    id: string,
  ): Promise<ImportConsignmentCostDto> {
    const cost = (await this.findForConsignment(consignment)).find((each) => each.id === id);
    if (!cost) throw new NotFoundException('Import cost not found.');
    return cost;
  }

  // Returns the costs with the given ids
  findByIds(ids: string[]): Promise<ImportConsignmentCost[]> {
    return this.repository.findByIds(ids);
  }

  // Loads a cost that may be taken off its consignment: one no invoice settles
  async findRemovableOrThrow(consignmentId: string, id: string): Promise<ImportConsignmentCost> {
    const cost = await this.findOnConsignmentOrThrow(consignmentId, id);
    await this.assertNotInvoiced(cost);
    return cost;
  }

  // Takes a cost off its consignment once stock carries nothing of it, in the caller's transaction
  async remove(cost: Pick<ImportConsignmentCost, 'id'>): Promise<SuccessResponseDto> {
    await this.landedRepository.deleteByCost(cost.id);
    await this.repository.delete(cost.id);
    this.logger.log(`Removed import cost ${cost.id}`);
    return { success: true, message: 'Cost removed.' };
  }

  // What a cost comes to in the consignment's currency: what a posted invoice charged, else what was agreed
  static valueOf(cost: ImportConsignmentCost, currencyCode: string): bigint {
    if (cost.invoicedValue !== null) return cost.invoicedValue;
    return convertMinorAt(cost.amount, cost.currencyCode, currencyCode, cost.exchangeRate);
  }

  // Loads a cost only when it is on the consignment, throwing otherwise
  private async findOnConsignmentOrThrow(consignmentId: string, id: string): Promise<ImportConsignmentCost> {
    const cost = await this.repository.findOnConsignment(consignmentId, id);
    if (!cost) throw new NotFoundException('Import cost not found.');
    return cost;
  }

  // Refuses changing a cost an invoice settles
  private async assertNotInvoiced(cost: Pick<ImportConsignmentCost, 'id'>): Promise<void> {
    if (!(await this.repository.hasLiveInvoice(cost.id))) return;
    throw new ConflictException({
      label: 'Already Invoiced',
      detail: 'A supplier invoice names this cost; take its line off the invoice first.',
    });
  }

  // Refuses a cost billed by a supplier that neither sent the goods nor is marked for it
  private async assertBills(consignmentId: string, supplierId: string, category: BilledCostCategory): Promise<void> {
    if (await this.repository.suppliesGoods(consignmentId, supplierId)) return;
    if (await this.repository.isBiller(supplierId, category)) return;
    throw new BadRequestException(deliveryCostBillerError(category));
  }

  // Reads the fields a cost is entered with; the customs agent's own fee is never part of the customs value
  private fieldsOf(dto: ImportCostFieldsDto, category: BilledCostCategory, exchangeRate: ExchangeRatio) {
    const amount = majorToMinor(dto.amount.value, dto.amount.currency, 'amount');
    if (amount <= 0n) {
      throw new BadRequestException({
        label: 'Amount Required',
        detail: 'Enter an amount above zero.',
        errors: [{ field: 'amount', message: 'Must be above zero' }],
      });
    }
    return {
      payeeSupplierId: dto.payeeSupplierId,
      description: dto.description ? dto.description : null,
      amount,
      currencyCode: dto.amount.currency,
      exchangeRate,
      distribution: dto.distribution,
      inCustomsValue: category !== CostCategoryValues.CUSTOMS && dto.inCustomsValue,
    };
  }
}
