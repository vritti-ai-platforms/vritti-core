import { ConflictException } from '@vritti/api-sdk/exceptions';
import {
  findStandardMeasure,
  mainStandardUnitOf,
  ownTwinOf,
  type StandardMeasureEntry,
  type StandardUnit,
  standardTwinOf,
  type Uom,
  type UomMeasure,
} from '@/db/schema';
import { assertSymbolFree } from './unit-rules';
import { isSameSize } from './unit-sizes';

// Every unit and measure an organization has
export interface OrganizationUnits {
  units: Uom[];
  measures: UomMeasure[];
}

// What adding a standard unit writes. A `twin` or an own measure is the organization's own, taken over as the standard one
export interface StandardUnitPlan {
  // Null for a packing unit
  measure: { entry: StandardMeasureEntry; row: UomMeasure | undefined } | null;
  // The unit the others are sized in, when it is already there
  main: Uom | undefined;
  // The main unit first when it is not there yet; none when the unit asked for already is
  units: { standard: StandardUnit; twin: Uom | undefined }[];
}

// Works out how to add a standard unit with what it is sized in, refusing what is in the way
export function planStandardUnit(standard: StandardUnit, { units, measures }: OrganizationUnits): StandardUnitPlan {
  const added = (unit: StandardUnit) => units.find((row) => row.isStandard && row.unCode === unit.unCode);
  const main = mainStandardUnitOf(standard) ?? standard;
  const measure = planMeasure(standard, { units, measures });
  const missing = main === standard ? [standard] : [main, standard];
  const measureId = measure ? measure.row?.id : null;
  const own = units.filter((unit) => !unit.isStandard && unit.measureId === measureId);
  // A main unit taken over keeps its row, so units already sized in it stay so
  const mainId = (added(main) ?? ownTwinOf(own, main))?.id;

  return {
    measure,
    main: added(main),
    units: missing
      .filter((unit) => !added(unit))
      .map((unit) => {
        const twin = ownTwinOf(own, unit);
        if (twin) assertSameUnit(twin, unit, unit === main ? null : mainId);
        const sameSymbol = units.find((row) => row.symbol === unit.symbol && row.id !== twin?.id);
        assertSymbolFree(unit.symbol, sameSymbol);
        return { standard: unit, twin };
      }),
  };
}

// Finds the organization's row for a standard unit's measure: the standard one, or its own of that name
function planMeasure(standard: StandardUnit, { units, measures }: OrganizationUnits): StandardUnitPlan['measure'] {
  const entry = standard.measureCode === null ? undefined : findStandardMeasure(standard.measureCode);
  if (!entry) return null;
  const row = measures.find((measure) => measure.standardCode === entry.code);
  if (row) return { entry, row };
  const own = measures.find((measure) => measure.name.toLowerCase() === entry.name.toLowerCase());
  const ownMain = own && units.find((unit) => unit.measureId === own.id && unit.baseUnitId === null);
  const [main] = entry.units;
  if (own && ownMain && standardTwinOf(entry.units, ownMain)?.unCode !== main.unCode) {
    throw new ConflictException({
      label: 'Your Measure Counts Differently',
      detail: `Your ${own.name} counts in ${ownMain.symbol}, while the standard one counts in ${main.symbol}. Rename yours first.`,
    });
  }
  return { entry, row: own };
}

// Refuses taking over an own unit that is not what the standard one is: sized in the same unit, by the same amount
function assertSameUnit(twin: Uom, standard: StandardUnit, baseUnitId: string | null | undefined): void {
  const isSame =
    twin.baseUnitId === baseUnitId && twin.baseOffset === standard.baseOffset && isSameSize(twin, standard);
  if (isSame) return;
  throw new ConflictException({
    label: 'Your Unit Has Another Size',
    detail: `You already have ${twin.name} (${twin.symbol}), and it is not the size of the standard one. Rename yours to keep both.`,
  });
}
