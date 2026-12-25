import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  PriceCalculationValues,
  PriceElementKindValues,
  type PricingScheme,
  PricingSchemeStepKindValues,
  pricingSchemes,
} from '@/db/schema';
import { PricingSchemeDto } from '../dto/entity/pricing-scheme.dto';
import { CreatePricingSchemeDto } from '../dto/request/create-pricing-scheme.dto';
import type { PricingSchemeStepInputDto } from '../dto/request/pricing-scheme-step-input.dto';
import { UpdatePricingSchemeDto } from '../dto/request/update-pricing-scheme.dto';
import {
  type PricingSchemeStepRow,
  PricingSchemesDomainRepository,
  type SchemeStepInput,
} from '../repositories/pricing-schemes.repository';

@Injectable()
export class PricingSchemesDomainService {
  private readonly logger = new Logger(PricingSchemesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: pricingSchemes.name, type: 'string' },
    code: { column: pricingSchemes.code, type: 'string' },
    isActive: { column: pricingSchemes.isActive, type: 'boolean' },
  };

  constructor(private readonly repository: PricingSchemesDomainRepository) {}

  // Creates a pricing scheme with its steps
  async create(data: CreatePricingSchemeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    const steps = await this.checkedSteps(data.steps);
    await this.assertUnique(data.name, data.code);

    const entity = await this.repository.transaction(async () => {
      const created = await this.repository.create({ code: data.code, name: data.name });
      await this.repository.replaceSteps(created.id, steps);
      return created;
    });

    this.logger.log(`Created pricing scheme ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `Pricing scheme "${entity.name}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Renames a pricing scheme and replaces its steps
  async update(id: string, data: Omit<UpdatePricingSchemeDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireScheme(id);
    const steps = await this.checkedSteps(data.steps);
    await this.assertUnique(data.name, undefined, id);

    await this.repository.transaction(async () => {
      await this.repository.update(id, { name: data.name });
      await this.repository.replaceSteps(id, steps);
    });

    this.logger.log(`Updated pricing scheme ${existing.code} (${id})`);
    return { success: true, message: `Pricing scheme "${data.name}" updated.` };
  }

  // Activates or deactivates a pricing scheme
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.requireScheme(id);
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} pricing scheme ${existing.code} (${id})`);
    return { success: true, message: `Pricing scheme "${existing.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  async findById(id: string): Promise<PricingSchemeDto> {
    const existing = await this.requireScheme(id);
    return PricingSchemeDto.from(existing, await this.repository.findSteps([id]));
  }

  // The id of the pricing scheme holding a code, when one does
  findIdByCode(code: string): Promise<string | undefined> {
    return this.repository.findIdByCode(code);
  }

  // Returns paginated pricing schemes with their steps for the data table
  async findForTable(state: TableState): Promise<{ result: PricingSchemeDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, PricingSchemesDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PricingSchemesDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PricingSchemesDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findAllAndCount({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(pricingSchemes.name)],
      limit,
      offset,
    });

    const steps = await this.repository.findSteps(result.map((row) => row.id));
    const stepsByScheme = new Map<string, PricingSchemeStepRow[]>();
    for (const step of steps) {
      const list = stepsByScheme.get(step.pricingSchemeId);
      if (list) list.push(step);
      else stepsByScheme.set(step.pricingSchemeId, [step]);
    }
    return {
      result: result.map((row) => PricingSchemeDto.from(row, stepsByScheme.get(row.id) ?? [])),
      count,
    };
  }

  // Returns paginated active pricing scheme options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: pricingSchemes.id } },
      label: { default: 'name', allowed: { name: pricingSchemes.name } },
      description: { default: 'code', allowed: { code: pricingSchemes.code } },
      orderBy: { default: 'name', allowed: { name: pricingSchemes.name } },
      where: { isActive: true },
    });
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireScheme(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted pricing scheme ${existing.code} (${id})`);
    return { success: true, message: `Pricing scheme "${existing.name}" deleted.` };
  }

  private async requireScheme(id: string): Promise<PricingScheme> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Pricing scheme not found.');
    return existing;
  }

  // Checks a scheme's steps against each other and their price elements, returning them as rows to store
  private async checkedSteps(steps: PricingSchemeStepInputDto[]): Promise<SchemeStepInput[]> {
    const numbers = new Set<number>();
    for (const step of steps) {
      if (numbers.has(step.stepNumber)) {
        throw PricingSchemesDomainService.stepError(`Step ${step.stepNumber} appears twice.`);
      }
      numbers.add(step.stepNumber);
    }

    const elementIds = [...new Set(steps.flatMap((step) => (step.priceElementId ? [step.priceElementId] : [])))];
    const elements = new Map((await this.repository.findElements(elementIds)).map((element) => [element.id, element]));
    let hasPrice = false;

    const rows = steps.map((step): SchemeStepInput => {
      if (step.fromStepNumber !== undefined) {
        if (!numbers.has(step.fromStepNumber) || step.fromStepNumber >= step.stepNumber) {
          throw PricingSchemesDomainService.stepError(
            `Step ${step.stepNumber} takes its percent from step ${step.fromStepNumber}, which is not an earlier step.`,
          );
        }
      }

      if (step.kind === PricingSchemeStepKindValues.SUBTOTAL) {
        if (!step.label || step.priceElementId || step.fromStepNumber !== undefined) {
          throw PricingSchemesDomainService.stepError(`Step ${step.stepNumber} is a subtotal: it has a label only.`);
        }
        return { stepNumber: step.stepNumber, kind: step.kind, label: step.label };
      }

      const element = step.priceElementId ? elements.get(step.priceElementId) : undefined;
      if (!element || step.label) {
        throw PricingSchemesDomainService.stepError(`Step ${step.stepNumber} needs a price element.`);
      }
      if (!element.isActive) {
        throw PricingSchemesDomainService.stepError(`"${element.name}" on step ${step.stepNumber} is inactive.`);
      }
      const isPercent = element.calculation === PriceCalculationValues.PERCENT;
      if (isPercent && step.fromStepNumber === undefined) {
        throw PricingSchemesDomainService.stepError(
          `"${element.name}" on step ${step.stepNumber} is a percent: name the step it is a percent of.`,
        );
      }
      if (!isPercent && step.fromStepNumber !== undefined) {
        throw PricingSchemesDomainService.stepError(
          `"${element.name}" on step ${step.stepNumber} is an amount, so it is not taken from another step.`,
        );
      }
      if (element.kind === PriceElementKindValues.PRICE) hasPrice = true;
      return {
        stepNumber: step.stepNumber,
        kind: step.kind,
        priceElementId: element.id,
        fromStepNumber: step.fromStepNumber,
      };
    });

    if (!hasPrice) throw PricingSchemesDomainService.stepError('A pricing scheme needs at least one price step.');
    return rows;
  }

  private async assertUnique(name: string, code: string | undefined, excludeId?: string): Promise<void> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(name, code, excludeId);
    if (codeTaken) {
      throw new ConflictException({
        label: 'Code Already Exists',
        detail: `A pricing scheme with code "${code}" already exists.`,
        errors: [{ field: 'code', message: 'Already in use' }],
      });
    }
    if (nameTaken) {
      throw new ConflictException({
        label: 'Name Already Exists',
        detail: `A pricing scheme named "${name}" already exists.`,
        errors: [{ field: 'name', message: 'Already in use' }],
      });
    }
  }

  private static stepError(detail: string): BadRequestException {
    return new BadRequestException({
      label: 'Invalid Steps',
      detail,
      errors: [{ field: 'steps', message: detail }],
    });
  }
}
