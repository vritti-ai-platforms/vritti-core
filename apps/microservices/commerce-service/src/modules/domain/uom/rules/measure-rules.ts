import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { findStandardMeasure, STANDARD_MEASURES, type StandardMeasureEntry, type UomMeasure } from '@/db/schema';
import { UomMeasureDto } from '../dto/entity/uom-measure.dto';
import type { MeasureUse } from '../repositories/uom-measures.repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A measure named by its key: the standard list's entry with the organization's row for it, if it has one, or an own one
export type MeasureRef<TRow> =
  | { standard: StandardMeasureEntry; row: TRow | undefined }
  | { standard: null; row: TRow };

// How a measure's key finds the organization's row: a standard measure's code, or a row's id
export function measureKeyColumns(key: string): { standardCode: string } | { id: string } {
  return UUID.test(key) ? { id: key } : { standardCode: key };
}

// Reads a key with the row it found, refusing one that names no measure
export function measureRefOf<TRow extends Pick<UomMeasure, 'standardCode'>>(
  key: string,
  row: TRow | undefined,
): MeasureRef<TRow> {
  const code = row ? row.standardCode : key;
  const standard = code === null ? undefined : findStandardMeasure(code);
  if (standard) return { standard, row };
  if (!row) throw new NotFoundException('Measure not found.');
  return { standard: null, row };
}

// The standard list's measures and the organization's own, own ones last, narrowed to names holding the search
export function listMeasures(rows: MeasureUse[], search = ''): UomMeasureDto[] {
  const byCode = new Map(rows.map((row) => [row.standardCode, row]));
  const wanted = search.trim().toLowerCase();
  return [
    ...STANDARD_MEASURES.map((entry) => UomMeasureDto.fromStandard(entry, byCode.get(entry.code))),
    ...rows.filter((row) => row.standardCode === null).map((row) => UomMeasureDto.fromOwn(row, row)),
  ].filter((measure) => measure.name.toLowerCase().includes(wanted));
}

// Returns a measure of the organization's own, refusing one that is not there or comes from the standard list
export function requireOwnMeasure<TRow extends Pick<UomMeasure, 'name' | 'standardCode'>>(row: TRow | undefined): TRow {
  if (!row) throw new NotFoundException('Measure not found.');
  if (row.standardCode === null) return row;
  throw new ConflictException({
    label: 'Standard Measure',
    detail: `${row.name} comes from the standard list, so its name can't change and it can't be removed.`,
  });
}

// Refuses a measure's name the standard list has, or another measure of the organization
export function assertMeasureNameFree(name: string, sameName: Pick<UomMeasure, 'name'> | undefined): void {
  const standard = STANDARD_MEASURES.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
  if (standard) {
    throw new ConflictException({
      label: 'Already In The List',
      detail: `${standard.name} is already in the list. Add the units you need there.`,
      errors: [{ field: 'name', message: 'Already in the list' }],
    });
  }
  if (!sameName) return;
  throw new ConflictException({
    label: 'Duplicate Name',
    detail: `A measure named "${sameName.name}" already exists.`,
    errors: [{ field: 'name', message: 'Already exists' }],
  });
}

// Refuses removing a measure that holds units, or that a property measures in
export function assertMeasureUnused({ name, unitsOn, isUsed }: MeasureUse): void {
  if (unitsOn === 0 && !isUsed) return;
  throw new ConflictException({
    label: 'Measure In Use',
    detail: `${name} still has units, or a property measures in it. Remove those first.`,
  });
}
