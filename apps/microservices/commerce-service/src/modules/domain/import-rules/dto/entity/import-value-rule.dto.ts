import Decimal from '@vritti/api-sdk/decimal';
import type { ImportValueRule } from '@/db/schema';

export class ImportValueRuleDto {
  id: string;
  countryCode: string;
  includesFreight: boolean;
  includesInsurance: boolean;
  assumedFreightPercent: number | null;
  assumedInsurancePercent: number | null;

  static from(row: ImportValueRule): ImportValueRuleDto {
    const percent = (value: string | null) => (value === null ? null : new Decimal(value).toNumber());
    const dto = new ImportValueRuleDto();
    dto.id = row.id;
    dto.countryCode = row.countryCode;
    dto.includesFreight = row.includesFreight;
    dto.includesInsurance = row.includesInsurance;
    dto.assumedFreightPercent = percent(row.assumedFreightPercent);
    dto.assumedInsurancePercent = percent(row.assumedInsurancePercent);
    return dto;
  }
}
