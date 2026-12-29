import type { CommerceActivityOf } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityEntryLook, type ActivityFieldFormat } from '@vritti/platform-ui';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import {
  Banknote,
  CircleDollarSign,
  FileCheck,
  FilePen,
  FilePlus,
  FileX,
  PackageMinus,
  PackagePlus,
  Pencil,
  Scale,
  Ship,
  Trash2,
} from 'lucide-react';
import type React from 'react';
import { DELIVERY_COST_DISTRIBUTION_LABELS } from '@/schemas/delivery-costs';
import {
  CUSTOMS_DUTY_PAYER_LABELS,
  IMPORT_COST_CATEGORY_LABELS,
  importConsignmentStatusConfig,
} from '@/schemas/import-consignments';
import { AmountChange, RecordedAmount, withLabels } from './importChanges';

const CONSIGNMENT_FIELDS: Record<string, ActivityFieldFormat> = {
  deliveryTerms: { label: 'Delivery terms', type: 'text' },
  deliveryTermsPlace: { label: 'Named place', type: 'text' },
  transportDocumentNumber: { label: 'Transport document', type: 'text' },
  expectedArrivalDate: { label: 'Expected arrival', type: 'date' },
  notes: { label: 'Notes', type: 'text' },
};

const GOODS_FIELDS: Record<string, ActivityFieldFormat> = {
  commodityCode: { label: 'Commodity code', type: 'text' },
  originCountryCode: { label: 'Country of origin', type: 'text' },
};

const COST_FIELDS: Record<string, ActivityFieldFormat> = {
  biller: { label: 'Billed by', type: 'ref' },
  description: { label: 'Description', type: 'text' },
  exchangeRate: { label: 'Exchange rate', type: 'text' },
  distribution: { label: 'Shared over the goods', type: 'text' },
  inCustomsValue: { label: 'Part of the customs value', type: 'boolean' },
};

const DECLARATION_FIELDS: Record<string, ActivityFieldFormat> = {
  declarationNumber: { label: 'Number', type: 'text' },
  declarationDate: { label: 'Date', type: 'date' },
  rates: { label: 'Exchange rates', type: 'text' },
  paidBy: { label: 'Paid by', type: 'text' },
  agent: { label: 'Customs agent', type: 'ref' },
  notes: { label: 'Notes', type: 'text' },
};

// Shows when duty was paid and under which reference
const DutyPayment: React.FC<{ paidOn: string; reference: string | null }> = ({ paidOn, reference }) => {
  const fmt = useFormatters();
  return (
    <p>
      Paid on {fmt.date(paidOn).primary}
      {reference !== null && ` · ${reference}`}
    </p>
  );
};

// Names deliveries in one line
function deliveriesText(deliveries: { name: string }[]): string {
  return deliveries.map((delivery) => delivery.name).join(', ');
}

// Shows an import consignment activity: its icon and tone, what was done, and the details under it
export function importConsignmentActivityEntry(activity: CommerceActivityOf<'IMPORT_CONSIGNMENT'>): ActivityEntryLook {
  switch (activity.action) {
    case 'import_consignment.created':
      return {
        icon: <Ship />,
        tone: 'primary',
        message: 'created the import',
        details: deliveriesText(activity.params.deliveries),
      };
    case 'import_consignment.changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: 'changed the import',
        details: <ActivityChanges changes={activity.changes} fields={CONSIGNMENT_FIELDS} />,
      };
    case 'import_consignment.status_changed':
      return {
        icon: <Ship />,
        tone: 'info',
        message: `moved it from ${importConsignmentStatusConfig[activity.params.from].label} to ${importConsignmentStatusConfig[activity.params.to].label}`,
      };
    case 'import_consignment.deliveries_added':
      return {
        icon: <PackagePlus />,
        tone: 'primary',
        message: `added ${deliveriesText(activity.params.deliveries)}`,
      };
    case 'import_consignment.delivery_removed':
      return { icon: <PackageMinus />, tone: 'warning', message: `took off ${activity.params.delivery.name}` };
    case 'import_consignment.goods_changed':
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: `changed ${activity.params.goods.name}`,
        details: <ActivityChanges changes={activity.changes} fields={GOODS_FIELDS} />,
      };
    case 'import_consignment.cost_added': {
      const { category, biller, amount } = activity.params;
      return {
        icon: <CircleDollarSign />,
        tone: 'primary',
        message: `added ${IMPORT_COST_CATEGORY_LABELS[category].toLowerCase()}`,
        details: (
          <p>
            <RecordedAmount amount={amount} /> billed by {biller.name}
          </p>
        ),
      };
    }
    case 'import_consignment.cost_changed': {
      const { category, biller, amount } = activity.params;
      return {
        icon: <Pencil />,
        tone: 'neutral',
        message: `changed the ${IMPORT_COST_CATEGORY_LABELS[category].toLowerCase()} of ${biller.name}`,
        details: (
          <>
            {amount && <AmountChange label="Amount" change={amount} />}
            <ActivityChanges
              changes={withLabels(activity.changes, { distribution: DELIVERY_COST_DISTRIBUTION_LABELS })}
              fields={COST_FIELDS}
            />
          </>
        ),
      };
    }
    case 'import_consignment.cost_removed': {
      const { category, biller, amount } = activity.params;
      return {
        icon: <Trash2 />,
        tone: 'warning',
        message: `removed the ${IMPORT_COST_CATEGORY_LABELS[category].toLowerCase()} of ${biller.name}`,
        details: <RecordedAmount amount={amount} />,
      };
    }
    case 'import_consignment.declaration_drafted': {
      const { declaration, amends } = activity.params;
      return {
        icon: <FilePlus />,
        tone: 'primary',
        message: `drafted customs declaration ${declaration.name}`,
        details: amends ? `Amends ${amends.name}` : undefined,
      };
    }
    case 'import_consignment.declaration_changed':
      return {
        icon: <FilePen />,
        tone: 'neutral',
        message: `changed customs declaration ${activity.params.declaration.name}`,
        details: (
          <ActivityChanges
            changes={withLabels(activity.changes, { paidBy: CUSTOMS_DUTY_PAYER_LABELS })}
            fields={DECLARATION_FIELDS}
          />
        ),
      };
    case 'import_consignment.customs_value_set': {
      const { declaration, goods, value } = activity.params;
      return {
        icon: <Scale />,
        tone: 'neutral',
        message: `set the customs value of ${goods.name} on ${declaration.name}`,
        details: <AmountChange label="Customs value" change={value} />,
      };
    }
    case 'import_consignment.charge_assessed': {
      const { declaration, goods, charge, amount } = activity.params;
      return {
        icon: <Scale />,
        tone: 'neutral',
        message: `set what customs assessed for ${goods.name} on ${declaration.name}`,
        details: <AmountChange label={charge} change={amount} />,
      };
    }
    case 'import_consignment.declaration_posted': {
      const { declaration, total } = activity.params;
      return {
        icon: <FileCheck />,
        tone: 'success',
        message: `posted customs declaration ${declaration.name}, clearing the import`,
        details: total ? (
          <p>
            <RecordedAmount amount={total} /> charged by customs
          </p>
        ) : undefined,
      };
    }
    case 'import_consignment.duty_paid': {
      const { declaration, paidOn, reference } = activity.params;
      return {
        icon: <Banknote />,
        tone: 'success',
        message: `recorded the payment of ${declaration.name}`,
        details: <DutyPayment paidOn={paidOn} reference={reference} />,
      };
    }
    case 'import_consignment.declaration_deleted':
      return {
        icon: <FileX />,
        tone: 'warning',
        message: `deleted the draft of customs declaration ${activity.params.declaration.name}`,
      };
    case 'import_consignment.deleted':
      return { icon: <Trash2 />, tone: 'destructive', message: 'deleted the import' };
  }
}
