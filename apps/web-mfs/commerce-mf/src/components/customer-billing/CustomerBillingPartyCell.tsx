import { StringCell } from '@vritti/quantum-ui/DataTable';
import type React from 'react';

// The other party on an invoice — a site of ours, or the customer of a shop sale — with its tax registration number
export const CustomerBillingPartyCell: React.FC<{ name: string; registrationNumber: string | null }> = ({
  name,
  registrationNumber,
}) => (
  <div className="flex flex-col items-center">
    <span>{name}</span>
    <StringCell value={registrationNumber} mono className="text-xs text-muted-foreground" />
  </div>
);
