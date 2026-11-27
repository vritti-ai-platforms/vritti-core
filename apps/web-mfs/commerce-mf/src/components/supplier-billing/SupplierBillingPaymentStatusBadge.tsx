import { Badge } from '@vritti/quantum-ui/Badge';
import { type SupplierBillingPaymentStatus, supplierBillingPaymentStatusConfig } from '@/schemas/supplier-billing';

// Unpaid, partially paid or paid
export const SupplierBillingPaymentStatusBadge = ({ status }: { status: SupplierBillingPaymentStatus }) => {
  const { label, variant } = supplierBillingPaymentStatusConfig[status];
  return <Badge variant={variant}>{label}</Badge>;
};
