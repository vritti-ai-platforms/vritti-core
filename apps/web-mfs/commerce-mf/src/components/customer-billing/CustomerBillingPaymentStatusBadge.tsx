import { Badge } from '@vritti/quantum-ui/Badge';
import type React from 'react';
import { type CustomerBillingPaymentStatus, customerBillingPaymentStatusConfig } from '@/schemas/customer-billing';

// Whether another of our companies has paid an invoice it owes
export const CustomerBillingPaymentStatusBadge: React.FC<{ status: CustomerBillingPaymentStatus }> = ({ status }) => {
  const config = customerBillingPaymentStatusConfig[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
};
