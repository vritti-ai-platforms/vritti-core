import type { CommerceActivityOf, UomActivityJoinedUnit } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Atom, Pencil, Power, PowerOff, Ruler, Trash2 } from 'lucide-react';
import type React from 'react';

const UNIT_FIELDS: Record<string, ActivityFieldFormat> = {
  name: { label: 'Name', type: 'text' },
  symbol: { label: 'Symbol', type: 'text' },
  decimals: { label: 'Decimals', type: 'number' },
  allowDecimal: { label: 'Allows decimals', type: 'boolean' },
  baseUomQty: { label: 'Base quantity', type: 'number' },
  uomQty: { label: 'Unit quantity', type: 'number' },
};

const MEASURE_FIELDS: Record<string, ActivityFieldFormat> = {
  code: { label: 'Code', type: 'text' },
  name: { label: 'Name', type: 'text' },
  description: { label: 'Description', type: 'text' },
  isPhysical: { label: 'Physical', type: 'boolean' },
  measure: { label: 'Measures', type: 'text' },
  measureBaseSize: { label: 'Size of base unit', type: 'number' },
};

// Shows a unit's size in the unit it derives from: "1 jar = 2 kg"
const UnitSize: React.FC<{ uomQty: number; baseUomQty: number; unit: string; base: string }> = ({
  uomQty,
  baseUomQty,
  unit,
  base,
}) => {
  const fmt = useFormatters();
  return (
    <span className="tabular-nums">
      {fmt.number(uomQty).primary} {unit} = {fmt.number(baseUomQty).primary} {base}
    </span>
  );
};

// Shows a unit activity: its icon and tone, what was done, and the details under it
export function uomActivityEntry(activity: CommerceActivityOf<'UOM'>): ActivityEntryLook {
  switch (activity.action) {
    case 'uom.created': {
      const { dimension, baseUnit, baseUomQty, uomQty } = activity.params;
      return {
        icon: <Ruler />,
        tone: 'primary',
        message: dimension ? `added the unit to ${dimension.name}` : 'added the packing unit',
        details: baseUnit ? (
          <UnitSize uomQty={uomQty} baseUomQty={baseUomQty} unit={activity.subject.name} base={baseUnit.name} />
        ) : (
          'A base unit'
        ),
      };
    }
    case 'uom.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the unit',
        details: <ActivityChanges changes={activity.changes} fields={UNIT_FIELDS} />,
      };
    case 'uom.turned_on': {
      const { dimension, baseUnit, baseUomQty, uomQty, tookOver } = activity.params;
      return {
        icon: <Power />,
        tone: 'primary',
        message: dimension ? `turned on the unit in ${dimension.name}` : 'turned on the packing unit',
        details: (
          <>
            {baseUnit ? (
              <UnitSize uomQty={uomQty} baseUomQty={baseUomQty} unit={activity.subject.name} base={baseUnit.name} />
            ) : null}
            {tookOver === null ? null : <p>Took over your own unit {tookOver}, with its quantities</p>}
          </>
        ),
      };
    }
    case 'uom.turned_off':
      return { icon: <PowerOff />, tone: 'neutral', message: 'turned off the unit' };
    case 'uom.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the unit' };
  }
}

// Shows the units a measure's base units were joined into, one line each
const JoinedUnits: React.FC<{ units: UomActivityJoinedUnit[]; base: string }> = ({ units, base }) => (
  <ul className="flex flex-col gap-0.5">
    {units.map((unit) => (
      <li key={unit.id}>
        <UnitSize uomQty={unit.uomQty} baseUomQty={unit.baseUomQty} unit={unit.name} base={base} />
      </li>
    ))}
  </ul>
);

// Shows a measure's activity: its icon and tone, what was done, and the details under it
export function uomDimensionActivityEntry(activity: CommerceActivityOf<'UOM_DIMENSION'>): ActivityEntryLook {
  switch (activity.action) {
    case 'uom_dimension.created':
      return {
        icon: <Atom />,
        tone: 'primary',
        message: activity.params.isPhysical ? 'added the physical measure' : 'added the measure',
      };
    case 'uom_dimension.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the measure',
        details: <ActivityChanges changes={activity.changes} fields={MEASURE_FIELDS} />,
      };
    case 'uom_dimension.made_physical': {
      const { baseUnit, joinedUnits } = activity.params;
      return {
        icon: <Atom />,
        tone: 'info',
        message:
          baseUnit && joinedUnits.length > 0
            ? `made the measure physical, joining ${pluralize('base unit', joinedUnits.length, true)} into ${baseUnit.name}`
            : 'made the measure physical',
        details: baseUnit && joinedUnits.length > 0 && <JoinedUnits units={joinedUnits} base={baseUnit.name} />,
      };
    }
    case 'uom_dimension.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the measure' };
  }
}
