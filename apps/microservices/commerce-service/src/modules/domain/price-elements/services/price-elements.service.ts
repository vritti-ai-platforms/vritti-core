import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  PriceCalculationValues,
  PriceElementKindValues,
  type PriceElementSource,
  PriceElementSourceValues,
  priceElements,
} from '@/db/schema';
import { PriceElementDto } from '../dto/entity/price-element.dto';
import { CreatePriceElementDto } from '../dto/request/create-price-element.dto';
import { UpdatePriceElementDto } from '../dto/request/update-price-element.dto';
import { type PriceElementRow, PriceElementsDomainRepository } from '../repositories/price-elements.repository';

@Injectable()
export class PriceElementsDomainService {
  private readonly logger = new Logger(PriceElementsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: priceElements.name, type: 'string' },
    code: { column: priceElements.code, type: 'string' },
    kind: { column: priceElements.kind, type: 'string' },
    source: { column: priceElements.source, type: 'string' },
    isActive: { column: priceElements.isActive, type: 'boolean' },
  };

  constructor(private readonly repository: PriceElementsDomainRepository) {}

  // Creates a price element; its kind, source and calculation are fixed from here on
  async create(data: CreatePriceElementDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    if (data.kind === PriceElementKindValues.PRICE && data.calculation !== PriceCalculationValues.AMOUNT_PER_UNIT) {
      throw new BadRequestException({
        label: 'Invalid Calculation',
        detail: 'A price is an amount per unit. Only discounts and surcharges can be a percent.',
        errors: [{ field: 'calculation', message: 'A price is an amount per unit' }],
      });
    }
    if (data.kind !== PriceElementKindValues.PRICE && data.source !== PriceElementSourceValues.RECORD) {
      throw new BadRequestException({
        label: 'Invalid Source',
        detail: 'Only a price can come from the MRP or the cost. A discount or surcharge comes from its records.',
        errors: [{ field: 'source', message: 'Comes from records' }],
      });
    }
    await this.assertSearchSequence(data.source, data.priceSearchSequenceId);
    await this.assertUnique(data.name, data.code);

    const entity = await this.repository.create({
      code: data.code,
      name: data.name,
      kind: data.kind,
      source: data.source,
      calculation: data.calculation,
      priceSearchSequenceId: data.priceSearchSequenceId,
    });

    this.logger.log(`Created price element ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `Price element "${entity.name}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Renames a price element and changes where its records are searched
  async update(id: string, data: Omit<UpdatePriceElementDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireElement(id);
    await this.assertSearchSequence(existing.source, data.priceSearchSequenceId);
    await this.assertUnique(data.name, undefined, id);

    await this.repository.update(id, { name: data.name, priceSearchSequenceId: data.priceSearchSequenceId ?? null });

    this.logger.log(`Updated price element ${existing.code} (${id})`);
    return { success: true, message: `Price element "${data.name}" updated.` };
  }

  // Activates or deactivates a price element
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.requireElement(id);
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} price element ${existing.code} (${id})`);
    return { success: true, message: `Price element "${existing.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  async findById(id: string): Promise<PriceElementDto> {
    return PriceElementsDomainService.toDto(await this.requireElement(id));
  }

  // The id of the price element holding a code, when one does
  findIdByCode(code: string): Promise<string | undefined> {
    return this.repository.findIdByCode(code);
  }

  // Returns paginated price elements for the data table
  async findForTable(state: TableState): Promise<{ result: PriceElementDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, PriceElementsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PriceElementsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PriceElementsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(priceElements.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => PriceElementsDomainService.toDto(row)), count };
  }

  // Returns paginated active price element options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: priceElements.id } },
      label: { default: 'name', allowed: { name: priceElements.name } },
      description: { default: 'code', allowed: { code: priceElements.code } },
      additionals: {
        allowed: { kind: priceElements.kind, source: priceElements.source, calculation: priceElements.calculation },
      },
      orderBy: { default: 'name', allowed: { name: priceElements.name } },
      where: { isActive: true },
    });
  }

  // Deletes a price element; refused while a pricing scheme uses it
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireElement(id);
    if (existing.schemeCount > 0) {
      throw new ConflictException({
        label: 'Price Element In Use',
        detail: `"${existing.name}" is on ${pluralize('pricing scheme step', existing.schemeCount, true)}. Remove it from those schemes first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted price element ${existing.code} (${id})`);
    return { success: true, message: `Price element "${existing.name}" deleted.` };
  }

  private async requireElement(id: string): Promise<PriceElementRow> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Price element not found.');
    return existing;
  }

  // An element read from records names where they are searched; one read from the MRP or the cost has none to search
  private async assertSearchSequence(source: PriceElementSource, searchSequenceId: string | undefined): Promise<void> {
    if (source !== PriceElementSourceValues.RECORD) {
      if (searchSequenceId) {
        throw new BadRequestException({
          label: 'No Search Sequence',
          detail: 'A price taken from the MRP or the cost has no records to search.',
          errors: [{ field: 'priceSearchSequenceId', message: 'Leave empty for this source' }],
        });
      }
      return;
    }
    if (!searchSequenceId) {
      throw new BadRequestException({
        label: 'Search Sequence Required',
        detail: 'Pick the search sequence its records are looked up with.',
        errors: [{ field: 'priceSearchSequenceId', message: 'Search sequence is required' }],
      });
    }
    if (!(await this.repository.searchSequenceExists(searchSequenceId))) {
      throw new NotFoundException('Search sequence not found.');
    }
  }

  private async assertUnique(name: string, code: string | undefined, excludeId?: string): Promise<void> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(name, code, excludeId);
    if (codeTaken) {
      throw new ConflictException({
        label: 'Code Already Exists',
        detail: `A price element with code "${code}" already exists.`,
        errors: [{ field: 'code', message: 'Already in use' }],
      });
    }
    if (nameTaken) {
      throw new ConflictException({
        label: 'Name Already Exists',
        detail: `A price element named "${name}" already exists.`,
        errors: [{ field: 'name', message: 'Already in use' }],
      });
    }
  }

  private static toDto(row: PriceElementRow): PriceElementDto {
    return PriceElementDto.from(row, {
      priceSearchSequenceName: row.priceSearchSequenceName,
      schemeCount: row.schemeCount,
    });
  }
}
