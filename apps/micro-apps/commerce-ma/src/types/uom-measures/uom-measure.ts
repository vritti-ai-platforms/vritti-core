// Something that is measured (weight, volume, length), from the standard list or the organization's own
export interface UomMeasure {
  // The standard code of a listed measure, or the id of the organization's own
  key: string;
  // Null for a listed measure with no unit turned on
  id: string | null;
  standardCode: string | null;
  name: string;
  // The unit its others are sized in; null for an own measure with no units yet
  mainUnitSymbol: string | null;
  unitsOn: number;
  canDelete: boolean;
}
