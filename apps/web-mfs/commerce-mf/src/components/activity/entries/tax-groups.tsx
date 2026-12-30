import type { CommerceActivityOf, TaxGroupActivityRate } from '@vritti/commerce-activities';
import type { ActivityRef } from '@vritti/platform/activity';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { CircleMinus, Layers, Pencil, Percent, Power, PowerOff, Trash2 } from 'lucide-react';
import type React from 'react';
import {
  TAX_BASE_LABELS,
  TAX_CALCULATION_LABELS,
  TAX_JURISDICTION_CHECK_LABELS,
  TAX_MEASURE_LABELS,
  TAX_TREATMENT_LABELS,
} from '@/schemas/tax-groups';
import { AmountChange, RecordedAmount, withLabels } from './importChanges';

const TAX_GROUP_FIELDS: Record<string, ActivityFieldFormat> = {
  code: { label: 'Code', type: 'text' },
  name: { label: 'Name', type: 'text' },
  treatment: { label: 'Treatment', type: 'text' },
  legalText: { label: 'Legal text', type: 'text' },
};

const RATE_FIELDS: Record<string, ActivityFieldFormat> = {
  component: { label: 'Component', type: 'ref' },
  jurisdiction: { label: 'State', type: 'ref' },
  originJurisdiction: { label: 'Shipped from', type: 'ref' },
  jurisdictionCheck: { label: 'Jurisdiction check', type: 'text' },
  calculation: { label: 'Calculation', type: 'text' },
  percent: { label: 'Rate', type: 'number', suffix: '%' },
  measure: { label: 'Measure', type: 'text' },
  base: { label: 'Base', type: 'text' },
  sequence: { label: 'Sequence', type: 'number' },
  validFrom: { label: 'Valid from', type: 'date' },
  validTo: { label: 'Valid to', type: 'date' },
};

const RATE_LABELS: Record<string, Record<string, string>> = {
  jurisdictionCheck: TAX_JURISDICTION_CHECK_LABELS,
  calculation: TAX_CALCULATION_LABELS,
  measure: TAX_MEASURE_LABELS,
  base: TAX_BASE_LABELS,
};

// Names where a rate is charged
function placeText(jurisdiction: ActivityRef | null): string {
  return jurisdiction?.name ?? 'the whole country';
}

// Shows what a rate charges, from where and when: "9% · 1 Jan 2026 – open-ended"
const RateTerms: React.FC<{ rate: TaxGroupActivityRate }> = ({ rate }) => {
  const fmt = useFormatters();
  const measures: Record<string, string> = TAX_MEASURE_LABELS;
  return (
    <span className="tabular-nums">
      {rate.percent !== null && `${fmt.number(rate.percent).primary}%`}
      {rate.amount && rate.measure !== null && (
        <>
          <RecordedAmount amount={rate.amount} /> {measures[rate.measure].toLowerCase()}
        </>
      )}
      {rate.originJurisdiction && ` · shipped from ${rate.originJurisdiction.name}`} ·{' '}
      {fmt.date(rate.validFrom).primary} – {rate.validTo ? fmt.date(rate.validTo).primary : 'open-ended'}
    </span>
  );
};

// Shows a new rate and, when it took over from an open-ended one, the day that one now ends
const AddedRate: React.FC<{ rate: TaxGroupActivityRate; ended: TaxGroupActivityRate | null }> = ({ rate, ended }) => {
  const fmt = useFormatters();
  return (
    <div className="flex flex-col gap-0.5">
      <RateTerms rate={rate} />
      {ended?.validTo && (
        <span className="text-muted-foreground">The previous rate now ends on {fmt.date(ended.validTo).primary}</span>
      )}
    </div>
  );
};

// Shows a tax group activity: its icon and tone, what was done, and the details under it
export function taxGroupActivityEntry(activity: CommerceActivityOf<'TAX_GROUP'>): ActivityEntryLook {
  switch (activity.action) {
    case 'tax_group.created': {
      const { countryCode, isActive } = activity.params;
      return {
        icon: <Layers />,
        tone: 'primary',
        message: `added the tax group of ${countryFlag(countryCode)} ${countryCode}${isActive ? '' : ' as inactive'}`,
      };
    }
    case 'tax_group.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the tax group',
        details: (
          <ActivityChanges
            changes={withLabels(activity.changes, { treatment: TAX_TREATMENT_LABELS })}
            fields={TAX_GROUP_FIELDS}
          />
        ),
      };
    case 'tax_group.activated':
      return { icon: <Power />, tone: 'success', message: 'activated the tax group' };
    case 'tax_group.deactivated':
      return { icon: <PowerOff />, tone: 'warning', message: 'deactivated the tax group' };
    case 'tax_group.rate_added': {
      const { rate, endedRate } = activity.params;
      return {
        icon: <Percent />,
        tone: 'info',
        message: `added the ${rate.component.name} rate for ${placeText(rate.jurisdiction)}`,
        details: <AddedRate rate={rate} ended={endedRate} />,
      };
    }
    case 'tax_group.rate_changed': {
      const { component, jurisdiction, amount } = activity.params;
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: `changed the ${component.name} rate for ${placeText(jurisdiction)}`,
        details: (
          <>
            <ActivityChanges changes={withLabels(activity.changes, RATE_LABELS)} fields={RATE_FIELDS} />
            {amount && <AmountChange label="Amount" change={amount} />}
          </>
        ),
      };
    }
    case 'tax_group.rate_removed': {
      const { rate } = activity.params;
      return {
        icon: <CircleMinus />,
        tone: 'warning',
        message: `removed the ${rate.component.name} rate for ${placeText(rate.jurisdiction)}`,
        details: <RateTerms rate={rate} />,
      };
    }
    case 'tax_group.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the tax group and its rates' };
  }
}
