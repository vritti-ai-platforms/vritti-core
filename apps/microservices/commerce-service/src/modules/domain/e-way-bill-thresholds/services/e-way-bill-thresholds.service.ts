import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type EWayBillThreshold,
  eWayBillThresholds,
  STATUTORY_E_WAY_BILL_THRESHOLD,
  taxJurisdictions,
} from '@/db/schema';
import { EWayBillThresholdDefaultDto, EWayBillThresholdDto } from '../dto/entity/e-way-bill-threshold.dto';
import type { CreateEWayBillThresholdDto } from '../dto/request/create-e-way-bill-threshold.dto';
import type { UpdateEWayBillThresholdDto } from '../dto/request/update-e-way-bill-threshold.dto';
import { EWayBillThresholdsDomainRepository } from '../repositories/e-way-bill-thresholds.repository';

export type EWayBillThresholdAmount = { threshold: bigint; currencyCode: string };

@Injectable()
export class EWayBillThresholdsDomainService {
  private readonly logger = new Logger(EWayBillThresholdsDomainService.name);

  private static readonly SORT_FIELD_MAP: FieldMap = {
    jurisdictionName: { column: taxJurisdictions.name, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    jurisdictionName: { column: taxJurisdictions.name, type: 'string' },
  };

  constructor(private readonly repository: EWayBillThresholdsDomainRepository) {}

  // Sets a state's own e-way bill threshold, once per state
  async create(dto: CreateEWayBillThresholdDto): Promise<CreateResponseDto<{ id: string }>> {
    if (!(await this.repository.jurisdictionExists(dto.jurisdictionId))) {
      throw new BadRequestException({
        label: 'State Not Found',
        detail: 'Pick one of the tax jurisdictions.',
        errors: [{ field: 'jurisdictionId', message: 'State not found' }],
      });
    }
    if (await this.repository.findByJurisdiction(dto.jurisdictionId)) {
      throw new ConflictException({
        label: 'Threshold Already Set',
        detail: 'This state already has its own threshold; change it instead.',
        errors: [{ field: 'jurisdictionId', message: 'Already has a threshold' }],
      });
    }
    const created = await this.repository.create({
      jurisdictionId: dto.jurisdictionId,
      threshold: majorToMinor(dto.threshold.value, dto.threshold.currency, 'threshold'),
      currencyCode: dto.threshold.currency,
    });
    this.logger.log(`Created e-way bill threshold ${created.id}`);
    return { success: true, message: 'E-way bill threshold set.', data: { id: created.id } };
  }

  // Changes a state's threshold
  async update(dto: UpdateEWayBillThresholdDto): Promise<SuccessResponseDto> {
    await this.findByIdOrThrow(dto.id);
    await this.repository.update(dto.id, {
      threshold: majorToMinor(dto.threshold.value, dto.threshold.currency, 'threshold'),
      currencyCode: dto.threshold.currency,
    });
    this.logger.log(`Updated e-way bill threshold ${dto.id}`);
    return { success: true, message: 'E-way bill threshold updated.' };
  }

  // Returns one page of the states with their own thresholds, by state name
  async findForTable(state: TableState): Promise<{ result: EWayBillThresholdDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, EWayBillThresholdsDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: FilterProcessor.buildSearch(state.search, EWayBillThresholdsDomainService.SEARCH_FIELD_MAP),
      orderBy: orderBy.length > 0 ? orderBy : [asc(taxJurisdictions.name), asc(eWayBillThresholds.id)],
      limit,
      offset,
    });
    return { result: result.map(EWayBillThresholdDto.from), count };
  }

  // Returns the threshold a state without its own uses
  findDefault(): EWayBillThresholdDefaultDto {
    return EWayBillThresholdDefaultDto.from(
      STATUTORY_E_WAY_BILL_THRESHOLD.threshold,
      STATUTORY_E_WAY_BILL_THRESHOLD.currencyCode,
    );
  }

  // The threshold for what is sent from the state: its own, else the statutory one, which also applies when the state
  // isn't known
  async resolve(jurisdictionId: string | null): Promise<EWayBillThresholdAmount> {
    const own = jurisdictionId ? await this.repository.findByJurisdiction(jurisdictionId) : undefined;
    if (own) return { threshold: own.threshold, currencyCode: own.currencyCode };
    return {
      threshold: STATUTORY_E_WAY_BILL_THRESHOLD.threshold,
      currencyCode: STATUTORY_E_WAY_BILL_THRESHOLD.currencyCode,
    };
  }

  // Removes a state's own threshold; it uses the statutory one again
  async delete(id: string): Promise<SuccessResponseDto> {
    await this.findByIdOrThrow(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted e-way bill threshold ${id}`);
    return { success: true, message: 'E-way bill threshold removed.' };
  }

  // Loads a threshold, or refuses an unknown one
  private async findByIdOrThrow(id: string): Promise<EWayBillThreshold> {
    const threshold = await this.repository.findById(id);
    if (!threshold) throw new NotFoundException('E-way bill threshold not found.');
    return threshold;
  }
}
