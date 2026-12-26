import type { CommerceActivityOf, UomActivityJoinedUnit } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Atom, Pencil, Ruler, Trash2 } from 'lucide-react';
import type React from 'react';

const UNIT_FIELDS: Record<string, ActivityFieldFormat> = {
  name: { label: 'Name', type: 'text' },
  symbol: { label: 'Symbol', type: 'text' },
  allowDecimal: { label: 'Allows decimals', type: 'boolean' },
  baseUomQty: { label: 'Base quantity', type: 'number' },
  uomQty: { label: 'Unit quantity', type: 'number' },
};

const DIMENSION_FIELDS: Record<string, ActivityFieldFormat> = {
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
        message: `added the unit to ${dimension.name}`,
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
    case 'uom.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the unit' };
  }
}

// Shows the units a dimension's base units were joined into, one line each
const JoinedUnits: React.FC<{ units: UomActivityJoinedUnit[]; base: string }> = ({ units, base }) => (
  <ul className="flex flex-col gap-0.5">
    {units.map((unit) => (
      <li key={unit.id}>
        <UnitSize uomQty={unit.uomQty} baseUomQty={unit.baseUomQty} unit={unit.name} base={base} />
      </li>
    ))}
  </ul>
);

// Shows a unit dimension activity: its icon and tone, what was done, and the details under it
export function uomDimensionActivityEntry(activity: CommerceActivityOf<'UOM_DIMENSION'>): ActivityEntryLook {
  switch (activity.action) {
    case 'uom_dimension.created':
      return {
        icon: <Atom />,
        tone: 'primary',
        message: activity.params.isPhysical ? 'added the physical dimension' : 'added the dimension',
      };
    case 'uom_dimension.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the dimension',
        details: <ActivityChanges changes={activity.changes} fields={DIMENSION_FIELDS} />,
      };
    case 'uom_dimension.made_physical': {
      const { baseUnit, joinedUnits } = activity.params;
      return {
        icon: <Atom />,
        tone: 'info',
        message:
          baseUnit && joinedUnits.length > 0
            ? `made the dimension physical, joining ${pluralize('base unit', joinedUnits.length, true)} into ${baseUnit.name}`
            : 'made the dimension physical',
        details: baseUnit && joinedUnits.length > 0 && <JoinedUnits units={joinedUnits} base={baseUnit.name} />,
      };
    }
    case 'uom_dimension.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the dimension' };
  }
}
