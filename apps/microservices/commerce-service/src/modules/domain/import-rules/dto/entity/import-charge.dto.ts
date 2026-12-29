import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { ImportChargeKind } from '@/db/schema';
import type { ImportChargeRow } from '../../repositories/import-charges.repository';

export class ImportChargeDto {
  id: string;
  countryCode: string;
  code: string;
  name: string;
  kind: ImportChargeKind;
  sequence: number;
  onCustomsValue: boolean;
  baseCharges: { id: string; name: string }[];
  appliesToAllGoods: boolean;
  isRecoverable: boolean;
  minimumAmount: CurrencyAmountDto | null;
  maximumAmount: CurrencyAmountDto | null;
  isActive: boolean;
  tariffCount: number;

  static from(row: ImportChargeRow): ImportChargeDto {
    const limit = (amount: bigint | null) =>
      amount === null || row.limitCurrencyCode === null ? null : CurrencyAmountDto.from(amount, row.limitCurrencyCode);
    const dto = new ImportChargeDto();
    dto.id = row.id;
    dto.countryCode = row.countryCode;
    dto.code = row.code;
    dto.name = row.name;
    dto.kind = row.kind;
    dto.sequence = row.sequence;
    dto.onCustomsValue = row.onCustomsValue;
    dto.baseCharges = row.baseCharges;
    dto.appliesToAllGoods = row.appliesToAllGoods;
    dto.isRecoverable = row.isRecoverable;
    dto.minimumAmount = limit(row.minimumAmount);
    dto.maximumAmount = limit(row.maximumAmount);
    dto.isActive = row.isActive;
    dto.tariffCount = row.tariffCount;
    return dto;
  }
}
