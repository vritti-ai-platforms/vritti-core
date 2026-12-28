// The organization's own unit that repeats a standard one it has not turned on
export interface OwnUomTwin {
  id: string;
  name: string;
  symbol: string;
  // Whether turning the standard one on takes it over; it is refused otherwise
  sameSize: boolean;
}

// A unit of the standard list, turned on or not, or one of the organization's own
export interface Uom {
  // Null for a unit of the standard list that is not turned on
  id: string | null;
  unCode: string | null;
  measureId: string | null;
  name: string;
  symbol: string;
  isStandard: boolean;
  isOn: boolean;
  // Whether it is sized in no other unit
  isMain: boolean;
  baseUnitId: string | null;
  baseSymbol: string | null;
  // uomQty of it are worth baseUomQty of the unit it is sized in
  baseUomQty: number;
  uomQty: number;
  // What is added to a reading before its size applies (°F, K); null for any other unit
  baseOffset: number | null;
  decimals: number;
  isUsed: boolean;
  ownTwin: OwnUomTwin | null;
}
