import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { EWayBillThresholdRow } from '../../repositories/e-way-bill-thresholds.repository';

export class EWayBillThresholdDto {
  id: string;
  jurisdiction: { id: string; name: string };
  threshold: CurrencyAmountDto;
  createdAt: Date;
  updatedAt: Date;

  // Shapes one state's threshold with the state's name
  static from(row: EWayBillThresholdRow): EWayBillThresholdDto {
    const dto = new EWayBillThresholdDto();
    dto.id = row.id;
    dto.jurisdiction = { id: row.jurisdictionId, name: row.jurisdictionName };
    dto.threshold = CurrencyAmountDto.from(row.threshold, row.currencyCode);
    dto.createdAt = row.createdAt;
    dto.updatedAt = row.updatedAt;
    return dto;
  }
}

export class EWayBillThresholdDefaultDto {
  threshold: CurrencyAmountDto;

  // Shapes the threshold a state without its own uses
  static from(threshold: bigint, currencyCode: string): EWayBillThresholdDefaultDto {
    const dto = new EWayBillThresholdDefaultDto();
    dto.threshold = CurrencyAmountDto.from(threshold, currencyCode);
    return dto;
  }
}
