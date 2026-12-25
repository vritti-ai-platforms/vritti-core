import type Decimal from '@vritti/api-sdk/decimal';

export class BaseUnitSizeDto {
  symbol: string;
  dimensionId: string;
  allowDecimal: boolean;
  baseUnits: Decimal;
}
