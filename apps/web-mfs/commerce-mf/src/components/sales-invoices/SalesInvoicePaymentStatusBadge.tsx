import { Badge } from '@vritti/quantum-ui/Badge';
import type React from 'react';
import { type SalesInvoicePaymentStatus, salesInvoicePaymentStatusConfig } from '@/schemas/sales-invoices';

// Whether another of our companies has paid an invoice it owes
export const SalesInvoicePaymentStatusBadge: React.FC<{ status: SalesInvoicePaymentStatus }> = ({ status }) => {
  const config = salesInvoicePaymentStatusConfig[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
};
