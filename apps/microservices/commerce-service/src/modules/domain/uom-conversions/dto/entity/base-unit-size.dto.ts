import type Decimal from '@vritti/api-sdk/decimal';

export class BaseUnitSizeDto {
  symbol: string;
  measureId: string | null;
  decimals: number;
  baseUnits: Decimal;
  baseOffset: number | null;
}
