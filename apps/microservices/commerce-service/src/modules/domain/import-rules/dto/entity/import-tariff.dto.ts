import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { ImportTariffCalculation } from '@/db/schema';
import type { ImportTariffRow } from '../../repositories/import-tariffs.repository';

export class ImportTariffDto {
  id: string;
  chargeId: string;
  chargeName: string;
  countryCode: string;
  commodityCode: string | null;
  originCountryCode: string | null;
  calculation: ImportTariffCalculation;
  percent: number | null;
  amount: CurrencyAmountDto | null;
  uomId: string | null;
  uomSymbol: string | null;
  validFrom: string;
  validTo: string | null;

  static from(row: ImportTariffRow): ImportTariffDto {
    const dto = new ImportTariffDto();
    dto.id = row.id;
    dto.chargeId = row.chargeId;
    dto.chargeName = row.chargeName;
    dto.countryCode = row.countryCode;
    dto.commodityCode = row.commodityCode;
    dto.originCountryCode = row.originCountryCode;
    dto.calculation = row.calculation;
    dto.percent = row.percent === null ? null : new Decimal(row.percent).toNumber();
    dto.amount =
      row.amount === null || row.currencyCode === null ? null : CurrencyAmountDto.from(row.amount, row.currencyCode);
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.validFrom = row.validFrom;
    dto.validTo = row.validTo;
    return dto;
  }
}
