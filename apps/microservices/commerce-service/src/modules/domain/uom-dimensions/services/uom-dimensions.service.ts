import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectModeQueryOf, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type UomDimension, type UomMeasure, UomMeasureValues, uomDimensions } from '@/db/schema';
import { UomDimensionDto } from '../dto/entity/uom-dimension.dto';
import type { CreateUomDimensionDto } from '../dto/request/create-uom-dimension.dto';
import {
  type UOM_DIMENSION_SELECT_MODES,
  UomDimensionSelectModeValues,
} from '../dto/request/uom-dimensions-select-query.dto';
import type { UpdateUomDimensionDto } from '../dto/request/update-uom-dimension.dto';
import { UomDimensionsDomainRepository } from '../repositories/uom-dimensions.repository';

@Injectable()
export class UomDimensionsDomainService {
  private readonly logger = new Logger(UomDimensionsDomainService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: UomDimensionsDomainRepository,
  ) {}

  // Creates a new UOM dimension
  async create(data: CreateUomDimensionDto): Promise<CreateResponseDto<UomDimensionDto>> {
    const existing = await this.repository.findByCode(data.code);
    if (existing)
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A dimension with code "${data.code}" already exists.`,
      });

    const isPhysical = data.isPhysical ?? false;
    const measured = await this.measuredAs(isPhysical, data.measure ?? null, data.measureBaseSize ?? null);

    const entity = await this.repository.create({
      code: data.code,
      name: data.name,
      description: data.description,
      isPhysical,
      ...measured,
    });
    this.logger.log(`Created UOM dimension: ${entity.name} (${entity.code})`);
    return {
      success: true,
      message: `Dimension "${entity.name}" created successfully.`,
      data: UomDimensionDto.from(entity, true),
    };
  }

  // Updates a UOM dimension; a physical one stays physical
  async update(
    id: string,
    data: Omit<UpdateUomDimensionDto, 'id' | 'baseUnitId' | 'conversions'>,
  ): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('UOM dimension not found.');
    if (existing.isPhysical && data.isPhysical === false) {
      throw new BadRequestException({
        label: 'Stays Physical',
        detail: `${existing.name} is a physical measure and can't be turned back.`,
        errors: [{ field: 'isPhysical', message: 'Stays physical' }],
      });
    }

    const { measure, measureBaseSize, ...rest } = data;
    const measured = await this.measuredAs(
      data.isPhysical ?? existing.isPhysical,
      measure === undefined ? existing.measure : measure,
      measureBaseSize === undefined ? UomDimensionsDomainService.sizeOf(existing) : measureBaseSize,
      existing,
    );

    const updated = await this.repository.update(id, { ...rest, ...measured });
    this.logger.log(`Updated UOM dimension: ${updated.name} (${updated.code})`);
    return { success: true, message: `Dimension "${updated.name}" updated successfully.` };
  }

  // What a dimension measures and how many grams or millilitres its base unit comes to, checked as a whole: both or
  // neither, only on a physical dimension, one dimension of weights and one of volumes in the organization, and not
  // changed while price records are entered in its units, since that would change what they charge
  private async measuredAs(
    isPhysical: boolean,
    measure: UomMeasure | null,
    measureBaseSize: number | null,
    existing?: UomDimension,
  ): Promise<{ measure: UomMeasure | null; measureBaseSize: string | null }> {
    if ((measure === null) !== (measureBaseSize === null)) {
      throw new BadRequestException({
        label: 'Measure And Size Go Together',
        detail: 'Say what the units measure and how many grams or millilitres the base unit comes to, or leave both.',
        errors: [
          measure === null
            ? { field: 'measure', message: 'Measure is required' }
            : { field: 'measureBaseSize', message: 'Size is required' },
        ],
      });
    }
    if (measure !== null && !isPhysical) {
      throw new BadRequestException({
        label: 'Not A Physical Measure',
        detail: 'Only a physical dimension, with one base unit, can be the weights or the volumes.',
        errors: [{ field: 'measure', message: 'Only for a physical dimension' }],
      });
    }
    const size = measureBaseSize === null ? null : new Decimal(measureBaseSize).toFixed(6);
    const changed = existing !== undefined && (existing.measure !== measure || existing.measureBaseSize !== size);
    if (existing && changed && existing.measure !== null && (await this.repository.hasPriceRecords(existing.id))) {
      throw new ConflictException({
        label: 'Price Records Use These Units',
        detail: `Price records are entered in units of ${existing.name}, so what it measures and the size of its base unit cannot change. Remove those records first.`,
        errors: [
          { field: measure === existing.measure ? 'measureBaseSize' : 'measure', message: 'In use by price records' },
        ],
      });
    }
    if (measure !== null) {
      const other = await this.repository.findByMeasure(measure);
      if (other && other.id !== existing?.id) {
        throw new ConflictException({
          label: 'Already Measured',
          detail: `${other.name} already holds the organization's ${measure === UomMeasureValues.WEIGHT ? 'weights' : 'volumes'}.`,
          errors: [{ field: 'measure', message: `${other.name} already measures this` }],
        });
      }
    }
    return { measure, measureBaseSize: size };
  }

  private static sizeOf(dimension: UomDimension): number | null {
    return dimension.measureBaseSize === null ? null : Number(dimension.measureBaseSize);
  }

  // Finds a dimension by ID with its base units, or throws NotFoundException
  async findById(id: string): Promise<UomDimensionDto> {
    const entity = await this.repository.findById(id);
    if (!entity) throw new NotFoundException('UOM dimension not found.');
    const [refs, baseUnits] = await Promise.all([
      this.repository.countReferences(id),
      this.repository.findBaseUnits(id),
    ]);
    return UomDimensionDto.from(entity, refs.inventoryItems === 0 && refs.supplierItems === 0, baseUnits);
  }

  // Returns total UOM dimension count
  async count(): Promise<{ count: number }> {
    return { count: await this.repository.count() };
  }

  // Returns all dimensions, optionally filtered by name or code
  async list(search?: string): Promise<UomDimensionDto[]> {
    const rows = await this.repository.findAllOrSearch(search);
    return rows.map((r) => UomDimensionDto.from(r));
  }

  // Returns dimension options for select dropdowns: every dimension, or only the physical ones
  findForSelect(query: SelectModeQueryOf<typeof UOM_DIMENSION_SELECT_MODES>): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: uomDimensions.id } },
      label: { default: 'name', allowed: { name: uomDimensions.name } },
      orderBy: { default: 'name', allowed: { name: uomDimensions.name } },
      ...(query.mode === UomDimensionSelectModeValues.PHYSICAL && { where: { isPhysical: true } }),
    });
  }

  // Deletes a UOM dimension; cascades all UOMs in it.
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('UOM dimension not found.');

    const refs = await this.repository.countReferences(id);
    const refLabels: [number, string][] = [
      [refs.inventoryItems, 'inventory item'],
      [refs.supplierItems, 'supplier item'],
    ];
    const parts = refLabels.filter(([n]) => n > 0).map(([n, label]) => `${n} ${pluralize(label, n)}`);
    if (parts.length > 0) {
      throw new ConflictException({
        label: 'Dimension In Use',
        detail: `Cannot delete "${existing.name}" — its units are referenced by ${parts.join(', ')}. Remove those references first.`,
      });
    }

    await this.database.runInTransaction(async () => {
      await this.repository.deleteUomsByDimensionId(id);
      await this.repository.delete(id);
    });
    this.logger.log(`Deleted UOM dimension: ${existing.name} (${id}) and cascaded its units`);
    return { success: true, message: `Dimension "${existing.name}" deleted successfully.` };
  }
}
