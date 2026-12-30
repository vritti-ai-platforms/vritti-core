import type { CommerceActivityOf, TaxClassActivityMapping } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { isCurrencyCode } from '@vritti/quantum-ui/currency';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Link, Pencil, Power, PowerOff, Tags, Trash2, Unlink } from 'lucide-react';
import type React from 'react';

const TAX_CLASS_FIELDS: Record<string, ActivityFieldFormat> = {
  name: { label: 'Name', type: 'text' },
};

const MAPPING_FIELDS: Record<string, ActivityFieldFormat> = {
  maxUnitPrice: { label: 'Price limit', type: 'number' },
  currencyCode: { label: 'Price limit currency', type: 'text' },
  validFrom: { label: 'Valid from', type: 'date' },
  validTo: { label: 'Valid to', type: 'date' },
};

// Shows a mapping's period and price limit: "IN · 1 Jan 2026 – open-ended · up to ₹1,000.00"
const MappingTerms: React.FC<{ mapping: TaxClassActivityMapping }> = ({ mapping }) => {
  const fmt = useFormatters();
  const price = mapping.maxUnitPrice;
  // A stored activity keeps the currency as text; one this build doesn't know shows as a number and its code
  const limit =
    price &&
    (isCurrencyCode(price.currency) ? (
      fmt.currency({ currency: price.currency, value: price.value }).primary
    ) : (
      <>
        {fmt.number(price.value).primary} {price.currency}
      </>
    ));
  return (
    <span className="tabular-nums">
      {mapping.countryCode} · {fmt.date(mapping.validFrom).primary} –{' '}
      {mapping.validTo ? fmt.date(mapping.validTo).primary : 'open-ended'}
      {limit && <> · up to {limit}</>}
    </span>
  );
};

// Shows a new mapping and, when it took over from an open-ended one, the day that one now ends
const MappedDetails: React.FC<{ mapping: TaxClassActivityMapping; ended: TaxClassActivityMapping | null }> = ({
  mapping,
  ended,
}) => {
  const fmt = useFormatters();
  return (
    <div className="flex flex-col gap-0.5">
      <MappingTerms mapping={mapping} />
      {ended?.validTo && (
        <span className="text-muted-foreground">
          {ended.group.name} now ends on {fmt.date(ended.validTo).primary}
        </span>
      )}
    </div>
  );
};

// Shows a tax class activity: its icon and tone, what was done, and the details under it
export function taxClassActivityEntry(activity: CommerceActivityOf<'TAX_CLASS'>): ActivityEntryLook {
  switch (activity.action) {
    case 'tax_class.created':
      return {
        icon: <Tags />,
        tone: 'primary',
        message: activity.params.isActive ? 'added the tax class' : 'added the tax class as inactive',
      };
    case 'tax_class.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the tax class',
        details: <ActivityChanges changes={activity.changes} fields={TAX_CLASS_FIELDS} />,
      };
    case 'tax_class.activated':
      return { icon: <Power />, tone: 'success', message: 'activated the tax class' };
    case 'tax_class.deactivated':
      return { icon: <PowerOff />, tone: 'warning', message: 'deactivated the tax class' };
    case 'tax_class.group_mapped': {
      const { mapping, endedMapping } = activity.params;
      return {
        icon: <Link />,
        tone: 'info',
        message: `mapped the tax class to ${mapping.group.name}`,
        details: <MappedDetails mapping={mapping} ended={endedMapping} />,
      };
    }
    case 'tax_class.group_mapping_changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: `changed the mapping to ${activity.params.group.name} in ${activity.params.countryCode}`,
        details: <ActivityChanges changes={activity.changes} fields={MAPPING_FIELDS} />,
      };
    case 'tax_class.group_unmapped': {
      const { mapping } = activity.params;
      return {
        icon: <Unlink />,
        tone: 'warning',
        message: `removed the mapping to ${mapping.group.name}`,
        details: <MappingTerms mapping={mapping} />,
      };
    }
    case 'tax_class.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the tax class' };
  }
}
