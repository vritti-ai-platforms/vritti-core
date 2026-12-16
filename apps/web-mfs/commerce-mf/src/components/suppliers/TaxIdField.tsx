import { DetailField } from '@vritti/quantum-ui/DetailField';
import type React from 'react';

interface TaxIdFieldProps {
  taxId: string | null | undefined;
  taxIdType: string | null | undefined;
}

// The supplier's tax identification number with the code of its kind (PAN, TIN, EIN, …)
export const TaxIdField: React.FC<TaxIdFieldProps> = ({ taxId, taxIdType }) => (
  <DetailField
    label="Tax ID"
    type="string"
    value={
      taxId ? (
        <span className="inline-flex items-baseline gap-2">
          <span className="font-mono">{taxId}</span>
          {taxIdType && <span className="text-xs text-muted-foreground">{taxIdType}</span>}
        </span>
      ) : null
    }
  />
);
