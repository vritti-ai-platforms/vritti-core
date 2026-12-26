import type { CommerceActivityOf, PropertyActivityParamsByAction } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { CircleCheck, CircleSlash, ListChecks, Pencil, Tags, Trash2 } from 'lucide-react';
import type React from 'react';
import { PROPERTY_TYPE_LABELS } from '@/schemas/properties';

const PROPERTY_FIELDS: Record<string, ActivityFieldFormat> = {
  name: { label: 'Name', type: 'text' },
  description: { label: 'Description', type: 'text' },
  decimalPlaces: { label: 'Decimal places', type: 'number' },
  isMultiValued: { label: 'Holds several values', type: 'boolean' },
  allowsOtherValues: { label: 'Takes other numbers', type: 'boolean' },
  trueLabel: { label: 'Label for yes', type: 'text' },
  falseLabel: { label: 'Label for no', type: 'text' },
};

type ValuesChange = PropertyActivityParamsByAction['property.values_changed'];

// Shows the values a change added, removed and renamed, one line each kind
const ValueChanges: React.FC<{ change: ValuesChange }> = ({ change }) => (
  <ul className="flex flex-col gap-0.5">
    {change.added.length > 0 && <li>Added {change.added.join(', ')}</li>}
    {change.removed.length > 0 && <li>Removed {change.removed.join(', ')}</li>}
    {change.renamed.map((value) => (
      <li key={value.code}>
        Renamed {value.from} to {value.to}
      </li>
    ))}
  </ul>
);

// Shows a property activity: its icon and tone, what was done, and the details under it
export function propertyActivityEntry(activity: CommerceActivityOf<'PROPERTY'>): ActivityEntryLook {
  switch (activity.action) {
    case 'property.created': {
      const { type, unitGroup } = activity.params;
      return {
        icon: <Tags />,
        tone: 'primary',
        message: 'added the property',
        details: unitGroup
          ? `${PROPERTY_TYPE_LABELS[type]}, measured in ${unitGroup.name}`
          : PROPERTY_TYPE_LABELS[type],
      };
    }
    case 'property.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the property',
        details: <ActivityChanges changes={activity.changes} fields={PROPERTY_FIELDS} />,
      };
    case 'property.values_changed':
      return {
        icon: <ListChecks />,
        tone: 'neutral',
        message: "changed the property's values",
        details: <ValueChanges change={activity.params} />,
      };
    case 'property.activated':
      return { icon: <CircleCheck />, tone: 'success', message: 'activated the property' };
    case 'property.deactivated':
      return { icon: <CircleSlash />, tone: 'warning', message: 'deactivated the property' };
    case 'property.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the property' };
  }
}
