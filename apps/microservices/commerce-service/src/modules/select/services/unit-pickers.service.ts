import { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import { type UOM_SELECT_MODES, UomSelectModeValues } from '@domain/uom/dto/request/uom-select-query.dto';
import { UomDomainRepository } from '@domain/uom/repositories/uom.repository';
import { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import {
  requestsAdditional,
  type SelectModeQueryOf,
  type SelectOptionsQueryDto,
  type SelectQueryResult,
  selectPageOptions,
} from '@vritti/api-sdk/select';

@Injectable()
export class UnitPickersService {
  constructor(
    private readonly unitsRepository: UomDomainRepository,
    private readonly measuresRepository: UomMeasuresDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Returns unit options in the request's mode, an item's units with their size in its primary unit when asked for
  async findForSelect(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    const result = await this.findUnits(query);
    if (query.mode !== UomSelectModeValues.ITEM_UNITS) return result;
    if (!requestsAdditional(query, 'primaryUomQty') && !requestsAdditional(query, 'uomQty')) return result;
    const ratios = await this.uomConversionsService.findItemUnitRatios(
      query.inventoryItemId,
      result.options.map((option) => String(option.value)),
    );
    const ratioByUnit = new Map(ratios.map((ratio) => [ratio.uomId, ratio]));
    return {
      ...result,
      options: result.options.map((option) => {
        const ratio = ratioByUnit.get(String(option.value));
        if (!ratio) return option;
        return {
          ...option,
          additionals: { ...option.additionals, primaryUomQty: ratio.primaryUomQty, uomQty: ratio.uomQty },
        };
      }),
    };
  }

  // Returns the measures as options, each under its key and described by its main unit
  async findMeasuresForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    const { search, limit, offset = 0, values, excludeIds } = selectPageOptions(query);
    const matching = UomMeasureDto.listFrom(await this.measuresRepository.findWithUse(), search).filter(
      (measure) => (!values || values.includes(measure.key)) && !excludeIds?.includes(measure.key),
    );
    const end = limit === undefined ? matching.length : offset + limit;
    return {
      options: matching.slice(offset, end).map((measure) => ({
        value: measure.key,
        label: measure.name,
        ...(measure.mainUnitSymbol !== null && { description: `In ${measure.mainUnitSymbol}` }),
      })),
      hasMore: end < matching.length,
    };
  }

  // Returns unit options in the request's mode: units, an item's units, a supplier's or a quotation's units of an item
  private findUnits(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    const page = selectPageOptions(query);
    switch (query.mode) {
      case UomSelectModeValues.ITEM_UNITS:
        return this.unitsRepository.findForItemUnitSelectOptions(page, query.inventoryItemId);
      case UomSelectModeValues.SUPPLIER_UNITS:
        return this.unitsRepository.findForSupplierUnitSelectOptions(page, query.inventoryItemId, query.supplierId);
      case UomSelectModeValues.NEW_SUPPLIER_UNITS:
        return this.unitsRepository.findForNewSupplierUnitSelectOptions(
          page,
          query.inventoryItemId,
          query.supplierId,
          query.supplierItemId,
        );
      case UomSelectModeValues.QUOTATION:
        return this.unitsRepository.findForQuotationUnitSelectOptions(page, query.quotationId, query.inventoryItemId);
      default:
        return this.unitsRepository.findForUnitSelectOptions(page, {
          measureId: query.measureId,
          kind: query.kind,
          measure: query.measure,
        });
    }
  }
}
