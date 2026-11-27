import { Badge } from '@vritti/quantum-ui/Badge';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import {
  SUPPLIER_BILLING_HOLD_LABELS,
  type SupplierBillingHold,
  type SupplierBillingHoldStatus,
  supplierBillingHoldStatusConfig,
} from '@/schemas/supplier-billing';

// A hold's code, naming what differs on hover; an open hold that blocks payment stands out from information-only ones
export const SupplierBillingHoldCodeBadge = ({ hold }: { hold: SupplierBillingHold }) => (
  <Tooltip content={hold.detail}>
    <Badge variant={hold.status === 'OPEN' && hold.blocksPayment ? 'warning' : 'secondary'}>
      {SUPPLIER_BILLING_HOLD_LABELS[hold.code]}
    </Badge>
  </Tooltip>
);

// Open, released or resolved
export const SupplierBillingHoldStatusBadge = ({ status }: { status: SupplierBillingHoldStatus }) => {
  const { label, variant } = supplierBillingHoldStatusConfig[status];
  return <Badge variant={variant}>{label}</Badge>;
};

// A line's open holds, or nothing when it has none
export const SupplierBillingLineHolds = ({ holds }: { holds: SupplierBillingHold[] }) => {
  const open = holds.filter((hold) => hold.status === 'OPEN');
  return open.length > 0 ? (
    <div className="flex flex-wrap gap-1">
      {open.map((hold) => (
        <SupplierBillingHoldCodeBadge key={hold.id} hold={hold} />
      ))}
    </div>
  ) : (
    <StringCell value={null} />
  );
};

// How many open holds block an invoice's payment
export const SupplierBillingOpenHoldCount = ({ count }: { count: number }) =>
  count > 0 ? <Badge variant="warning">{pluralize('hold', count, true)}</Badge> : <StringCell value={null} />;
