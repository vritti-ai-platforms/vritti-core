// One share of a quantity broken down by unit: how many of the unit it takes
export class DisplayQuantityPartDto {
  qty: number;
  symbol: string;
}

export class DisplayUomQuantityDto {
  primaryUomQty: number;
  displayUomQty: number;
  wholeDisplayUomQty: number;
  remainderPrimaryUomQty: number;
  displayUomSymbol: string;
  primaryUomSymbol: string;
  isPack: boolean;
  // Whole display packs, the item's smaller packs when it cascades its units, then the primary units left over — zero
  // shares left out; empty when the display unit is not a pack
  breakdown: DisplayQuantityPartDto[];
}
