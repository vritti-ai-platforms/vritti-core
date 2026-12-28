import { MeasuredBatchDto } from './measured-batch.dto';

// What a draft lot was measured at, with the symbol of its unit
export class LotSizeDto extends MeasuredBatchDto {
  uomSymbol: string;
}

// Returns what a draft lot was measured at, none for one that was not measured
export function lotSizeOf(row: {
  uomId: string | null;
  uomQty: number | null;
  primaryUomQty: number | null;
  sizeUomSymbol: string | null;
}): LotSizeDto | null {
  const { uomId, uomQty, primaryUomQty, sizeUomSymbol } = row;
  if (uomId === null || uomQty === null || primaryUomQty === null || sizeUomSymbol === null) return null;
  return { uomId, uomQty, primaryUomQty, uomSymbol: sizeUomSymbol };
}
