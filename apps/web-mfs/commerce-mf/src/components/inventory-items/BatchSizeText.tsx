import { NumberCell } from '@vritti/quantum-ui/DataTable';
import type React from 'react';
import type { BatchSize } from '@/schemas/batch-size';

interface BatchSizeTextProps {
  size: BatchSize;
  uomSymbol: string;
  primarySymbol: string;
}

// What a batch was measured at: "10 wheel = 98.5 kg"
export const BatchSizeText: React.FC<BatchSizeTextProps> = ({ size, uomSymbol, primarySymbol }) => (
  <span className="font-mono">
    <NumberCell value={size.uomQty} /> {uomSymbol} = <NumberCell value={size.primaryUomQty} /> {primarySymbol}
  </span>
);
