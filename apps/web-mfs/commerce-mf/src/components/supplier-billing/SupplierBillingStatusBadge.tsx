import { Badge, type BadgeProps } from '@vritti/quantum-ui/Badge';
import { SUPPLIER_BILLING_STATUS_LABELS, type SupplierBillingStatus } from '@/schemas/supplier-billing';

const STATUS_VARIANTS: Record<SupplierBillingStatus, BadgeProps['variant']> = {
  DRAFT: 'secondary',
  POSTED: 'success',
  CANCELLED: 'outline',
};

// Draft, posted or cancelled, coloured by how final the invoice is
export const SupplierBillingStatusBadge = ({ status }: { status: SupplierBillingStatus }) => (
  <Badge variant={STATUS_VARIANTS[status]}>{SUPPLIER_BILLING_STATUS_LABELS[status]}</Badge>
);
