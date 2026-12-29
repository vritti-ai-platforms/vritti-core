import type { CommerceActivityOf, ImportTariffActivityRate } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { Globe, Landmark, Pencil, Percent, Trash2 } from 'lucide-react';
import type React from 'react';
import { IMPORT_CHARGE_KIND_LABELS, IMPORT_TARIFF_CALCULATION_LABELS } from '@/schemas/import-rules';
import { AmountChange, RecordedAmount, withLabels } from './importChanges';

const CHARGE_FIELDS: Record<string, ActivityFieldFormat> = {
  name: { label: 'Name', type: 'text' },
  kind: { label: 'Kind', type: 'text' },
  sequence: { label: 'Order', type: 'number' },
  onCustomsValue: { label: 'Charged on the customs value', type: 'boolean' },
  baseCharges: { label: 'Charged on', type: 'text' },
  appliesToAllGoods: { label: 'Applies to all goods', type: 'boolean' },
  isRecoverable: { label: 'Claimed back', type: 'boolean' },
  isActive: { label: 'Active', type: 'boolean' },
};

const TARIFF_FIELDS: Record<string, ActivityFieldFormat> = {
  commodityCode: { label: 'Commodity code', type: 'text' },
  originCountryCode: { label: 'Country of origin', type: 'text' },
  calculation: { label: 'Charged as', type: 'text' },
  percent: { label: 'Percentage', type: 'number', suffix: '%' },
  unit: { label: 'Unit', type: 'text' },
  validFrom: { label: 'From', type: 'date' },
  validTo: { label: 'Until', type: 'date' },
};

const VALUE_RULE_FIELDS: Record<string, ActivityFieldFormat> = {
  includesFreight: { label: 'Counts freight', type: 'boolean' },
  includesInsurance: { label: 'Counts insurance', type: 'boolean' },
  assumedFreightPercent: { label: 'Freight when not known', type: 'number', suffix: '%' },
  assumedInsurancePercent: { label: 'Insurance when not known', type: 'number', suffix: '%' },
};

// Shows a country by its flag and code
function countryText(countryCode: string): string {
  return `${countryFlag(countryCode)} ${countryCode}`;
}

// Shows an import charge activity: its icon and tone, what was done, and the details under it
export function importChargeActivityEntry(activity: CommerceActivityOf<'IMPORT_CHARGE'>): ActivityEntryLook {
  switch (activity.action) {
    case 'import_charge.created':
      return {
        icon: <Landmark />,
        tone: 'primary',
        message: `added the import charge of ${countryText(activity.params.countryCode)}`,
      };
    case 'import_charge.changed': {
      const { minimum, maximum } = activity.params;
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the import charge',
        details: (
          <>
            <ActivityChanges
              changes={withLabels(activity.changes, { kind: IMPORT_CHARGE_KIND_LABELS })}
              fields={CHARGE_FIELDS}
            />
            {minimum && <AmountChange label="Minimum" change={minimum} />}
            {maximum && <AmountChange label="Maximum" change={maximum} />}
          </>
        ),
      };
    }
    case 'import_charge.deleted':
      return {
        icon: <Trash2 />,
        tone: 'destructive',
        message: `deleted the import charge of ${countryText(activity.params.countryCode)} with its tariffs`,
      };
  }
}

// Shows what a tariff charges, for which country of origin and from when
const TariffRate: React.FC<{ rate: ImportTariffActivityRate; originCountryCode: string | null; from?: string }> = ({
  rate,
  originCountryCode,
  from,
}) => {
  const fmt = useFormatters();
  return (
    <p>
      {rate.percent !== null && <span className="tabular-nums">{fmt.number(rate.percent).primary}%</span>}
      {rate.percent !== null && rate.amount && ' and '}
      {rate.amount && (
        <>
          <RecordedAmount amount={rate.amount} /> per {rate.unit}
        </>
      )}
      {originCountryCode !== null && ` · made in ${countryText(originCountryCode)}`}
      {from !== undefined && ` · from ${fmt.date(from).primary}`}
    </p>
  );
};

// Shows an import tariff activity: its icon and tone, what was done, and the details under it
export function importTariffActivityEntry(activity: CommerceActivityOf<'IMPORT_TARIFF'>): ActivityEntryLook {
  switch (activity.action) {
    case 'import_tariff.created': {
      const { charge, rate, originCountryCode, validFrom } = activity.params;
      return {
        icon: <Percent />,
        tone: 'primary',
        message: `added a tariff of ${charge.name}`,
        details: <TariffRate rate={rate} originCountryCode={originCountryCode} from={validFrom} />,
      };
    }
    case 'import_tariff.changed': {
      const { charge, amount } = activity.params;
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: `changed the tariff of ${charge.name}`,
        details: (
          <>
            <ActivityChanges
              changes={withLabels(activity.changes, { calculation: IMPORT_TARIFF_CALCULATION_LABELS })}
              fields={TARIFF_FIELDS}
            />
            {amount && <AmountChange label="Amount per unit" change={amount} />}
          </>
        ),
      };
    }
    case 'import_tariff.deleted': {
      const { charge, rate, originCountryCode } = activity.params;
      return {
        icon: <Trash2 />,
        tone: 'destructive',
        message: `deleted the tariff of ${charge.name}`,
        details: <TariffRate rate={rate} originCountryCode={originCountryCode} />,
      };
    }
  }
}

// Shows a customs value rule activity: its icon and tone, what was done, and the details under it
export function importValueRuleActivityEntry(activity: CommerceActivityOf<'IMPORT_VALUE_RULE'>): ActivityEntryLook {
  switch (activity.action) {
    case 'import_value_rule.created': {
      const counted = [
        activity.params.includesFreight ? 'freight' : '',
        activity.params.includesInsurance ? 'insurance' : '',
      ].filter(Boolean);
      return {
        icon: <Globe />,
        tone: 'primary',
        message: 'set the customs value rule',
        details: counted.length === 0 ? 'The goods only' : `The goods with ${counted.join(' and ')}`,
      };
    }
    case 'import_value_rule.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the customs value rule',
        details: <ActivityChanges changes={activity.changes} fields={VALUE_RULE_FIELDS} />,
      };
    case 'import_value_rule.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the customs value rule' };
  }
}
