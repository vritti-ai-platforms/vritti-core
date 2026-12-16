import { StringCell } from '@vritti/quantum-ui/DataTable';
import type React from 'react';
import type { SalesInvoiceSite } from '@/schemas/sales-invoices';

// The other site on an invoice with its tax registration number
export const SalesInvoicePartyCell: React.FC<{ site: SalesInvoiceSite; registrationNumber: string }> = ({
  site,
  registrationNumber,
}) => (
  <div className="flex flex-col items-center">
    <span>{site.name}</span>
    <StringCell value={registrationNumber} mono className="text-xs text-muted-foreground" />
  </div>
);
