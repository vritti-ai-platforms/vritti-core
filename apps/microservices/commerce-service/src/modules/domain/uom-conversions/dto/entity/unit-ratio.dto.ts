export class UnitRatioDto {
  uomId: string;
  name: string;
  symbol: string;
  primaryUomQty: number;
  uomQty: number;
  // Whether the unit is one of the item's own pack conversions rather than a unit of its primary unit's family
  isPack: boolean;
}
