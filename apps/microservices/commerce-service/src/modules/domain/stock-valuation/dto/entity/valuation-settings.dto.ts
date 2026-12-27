import { type LegalEntityValuationSettings, type PriceControl, PriceControlValues } from '@/db/schema';

export class ValuationSettingsDto {
  defaultPriceControl: PriceControl;
  reportsFifo: boolean;

  // A legal entity that has saved nothing values new items at a moving average and reports no first in, first out
  static from(settings: LegalEntityValuationSettings | undefined): ValuationSettingsDto {
    const dto = new ValuationSettingsDto();
    dto.defaultPriceControl = settings ? settings.defaultPriceControl : PriceControlValues.MOVING_AVERAGE;
    dto.reportsFifo = settings ? settings.reportsFifo : false;
    return dto;
  }
}
