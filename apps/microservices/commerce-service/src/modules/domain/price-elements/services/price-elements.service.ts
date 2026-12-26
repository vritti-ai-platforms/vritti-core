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
  type PriceScaleBasis,
  PriceScaleBasisValues,
  type PriceScaleType,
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

  // Creates a price element; its kind, source and calculation are fixed from here on, its scale basis is not
  async create(data: CreatePriceElementDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    const fromTaxRules = data.source === PriceElementSourceValues.TAX_RULES;
    const fromItem = data.source === PriceElementSourceValues.MRP || data.source === PriceElementSourceValues.COST;
    if (fromItem && data.calculation !== PriceCalculationValues.AMOUNT_PER_UNIT) {
      throw new BadRequestException({
        label: 'Invalid Calculation',
        detail: 'A price taken from the MRP or the cost is an amount per unit.',
        errors: [{ field: 'calculation', message: 'The MRP and the cost are amounts per unit' }],
      });
    }
    if (
      fromTaxRules &&
      data.calculation !== PriceCalculationValues.PERCENT &&
      data.calculation !== PriceCalculationValues.PERCENT_INCLUDED
    ) {
      throw new BadRequestException({
        label: 'Invalid Calculation',
        detail: 'A tax worked out from the tax rules is a percent, on top of the price or already included in it.',
        errors: [{ field: 'calculation', message: 'The tax rules charge a percent' }],
      });
    }
    if (fromTaxRules && data.kind !== PriceElementKindValues.TAX) {
      throw new BadRequestException({
        label: 'Invalid Source',
        detail: 'Only a tax can be worked out from the tax rules.',
        errors: [{ field: 'source', message: 'Only for a tax' }],
      });
    }
    if (data.calculation === PriceCalculationValues.PERCENT_INCLUDED && data.kind !== PriceElementKindValues.TAX) {
      throw new BadRequestException({
        label: 'Invalid Calculation',
        detail: 'Only a tax can be a percent already included in the price.',
        errors: [{ field: 'calculation', message: 'Only for a tax' }],
      });
    }
    if (fromItem && data.kind !== PriceElementKindValues.PRICE) {
      throw new BadRequestException({
        label: 'Invalid Source',
        detail: 'Only a price can come from the MRP or the cost.',
        errors: [{ field: 'source', message: 'Only for a price' }],
      });
    }
    PriceElementsDomainService.assertScaleBasis(data.source, data.scaleBasis, data.scaleType);
    await this.assertSearchSequence(data.source, data.priceSearchSequenceId);
    await this.assertUnique(data.name, data.code);

    const entity = await this.repository.create({
      code: data.code,
      name: data.name,
      kind: data.kind,
      source: data.source,
      calculation: data.calculation,
      scaleBasis: data.scaleBasis,
      scaleType: data.scaleType,
      priceSearchSequenceId: data.priceSearchSequenceId,
    });

    this.logger.log(`Created price element ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `Price element "${entity.name}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Renames a price element and changes where its records are searched and what their scales are counted by; that
  // changes only once no record holds scales
  async update(id: string, data: Omit<UpdatePriceElementDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireElement(id);
    PriceElementsDomainService.assertScaleBasis(existing.source, data.scaleBasis, data.scaleType);
    if (
      data.scaleBasis !== existing.scaleBasis &&
      existing.scaleBasis !== PriceScaleBasisValues.NONE &&
      (await this.repository.hasScaledRecords(id))
    ) {
      throw new ConflictException({
        label: 'Records Hold Scales',
        detail: `Price records of "${existing.name}" hold scales counted the way it is scaled now. Remove the scales from those records first.`,
        errors: [{ field: 'scaleBasis', message: 'Its records hold scales' }],
      });
    }
    await this.assertSearchSequence(existing.source, data.priceSearchSequenceId);
    await this.assertUnique(data.name, undefined, id);

    await this.repository.update(id, {
      name: data.name,
      scaleBasis: data.scaleBasis,
      scaleType: data.scaleType === undefined ? null : data.scaleType,
      priceSearchSequenceId: data.priceSearchSequenceId ?? null,
    });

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
        allowed: {
          kind: priceElements.kind,
          source: priceElements.source,
          calculation: priceElements.calculation,
          scaleBasis: priceElements.scaleBasis,
          scaleType: priceElements.scaleType,
        },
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

  // Only an element read from records can be scaled: no other has records to hold scales. A scale
  // type left out leaves it to each record
  private static assertScaleBasis(
    source: PriceElementSource,
    scaleBasis: PriceScaleBasis,
    scaleType: PriceScaleType | undefined,
  ): void {
    if (scaleBasis === PriceScaleBasisValues.NONE && scaleType !== undefined) {
      throw new BadRequestException({
        label: 'No Scales',
        detail: 'A scale type is only for an element whose records hold scales.',
        errors: [{ field: 'scaleType', message: 'Leave empty without scales' }],
      });
    }
    if (scaleBasis !== PriceScaleBasisValues.NONE && source !== PriceElementSourceValues.RECORD) {
      throw new BadRequestException({
        label: 'No Scales For This Source',
        detail: 'Only an element read from price records has records to hold scales.',
        errors: [{ field: 'scaleBasis', message: 'Only for elements read from price records' }],
      });
    }
  }

  // An element read from records names where they are searched; any other has none to search
  private async assertSearchSequence(source: PriceElementSource, searchSequenceId: string | undefined): Promise<void> {
    if (source !== PriceElementSourceValues.RECORD) {
      if (searchSequenceId) {
        throw new BadRequestException({
          label: 'No Search Sequence',
          detail: 'Only an element read from price records has records to search.',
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
