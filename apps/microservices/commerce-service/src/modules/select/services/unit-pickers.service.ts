import { type UOM_SELECT_MODES, UomSelectModeValues } from '@domain/uom/dto/request/uom-select-query.dto';
import { UomDomainService } from '@domain/uom/services/uom.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import { requestsAdditional, type SelectModeQueryOf, type SelectQueryResult } from '@vritti/api-sdk/select';

@Injectable()
export class UnitPickersService {
  constructor(
    private readonly uomService: UomDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Returns unit options in the request's mode, an item's units with their size in its primary unit when asked for
  async findForSelect(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    const result = await this.uomService.findForSelect(query);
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
}
