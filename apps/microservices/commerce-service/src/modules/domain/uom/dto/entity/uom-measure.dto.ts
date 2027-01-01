import { STANDARD_MEASURES, type StandardMeasureEntry, type UomMeasure } from '@/db/schema';
import type { MeasureUse } from '../../repositories/uom-measures.repository';

// A measure of the standard list, or one of the organization's own. `key` names it to every request: the standard code,
// or the own measure's id; `id` is null while the organization has added none of a standard measure's units
export class UomMeasureDto {
  key: string;
  id: string | null;
  standardCode: string | null;
  name: string;
  mainUnitSymbol: string | null;
  unitsOn: number;
  canDelete: boolean;

  // The standard list's measures and the organization's own, own ones last, narrowed to names holding the search
  static listFrom(rows: MeasureUse[], search = ''): UomMeasureDto[] {
    const wanted = search.trim().toLowerCase();
    return [
      ...STANDARD_MEASURES.map((entry) =>
        UomMeasureDto.fromStandard(
          entry,
          rows.find((row) => row.standardCode === entry.code),
        ),
      ),
      ...rows.filter((row) => row.standardCode === null).map((row) => UomMeasureDto.fromOwn(row, row)),
    ].filter((measure) => measure.name.toLowerCase().includes(wanted));
  }

  static fromStandard(
    entry: StandardMeasureEntry,
    on: { id: string; unitsOn: number; mainUnitSymbol: string | null } | undefined,
  ): UomMeasureDto {
    const dto = new UomMeasureDto();
    dto.key = entry.code;
    dto.id = on ? on.id : null;
    dto.standardCode = entry.code;
    dto.name = entry.name;
    dto.mainUnitSymbol = on ? on.mainUnitSymbol : entry.units[0].symbol;
    dto.unitsOn = on ? on.unitsOn : 0;
    dto.canDelete = false;
    return dto;
  }

  static fromOwn(
    row: Pick<UomMeasure, 'id' | 'name'>,
    use: { mainUnitSymbol: string | null; unitsOn: number; isUsed: boolean },
  ): UomMeasureDto {
    const dto = new UomMeasureDto();
    dto.key = row.id;
    dto.id = row.id;
    dto.standardCode = null;
    dto.name = row.name;
    dto.mainUnitSymbol = use.mainUnitSymbol;
    dto.unitsOn = use.unitsOn;
    dto.canDelete = use.unitsOn === 0 && !use.isUsed;
    return dto;
  }
}
