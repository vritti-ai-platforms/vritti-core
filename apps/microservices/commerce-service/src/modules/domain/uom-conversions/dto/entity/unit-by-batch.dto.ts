import type { UomSizeKind } from '@/db/schema';

// The unit of an item whose size is measured batch by batch, with its usual size and how far a batch may be from it
export class UnitByBatchDto {
  uomId: string;
  symbol: string;
  decimals: number;
  uomQty: number;
  primaryUomQty: number;
  sizeKind: UomSizeKind;
  tolerancePercent: number | null;
}
