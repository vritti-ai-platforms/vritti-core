import { QuantityField, type QuantityUnit } from '@vritti/quantum-ui/QuantityField';
import type React from 'react';
import { useMemo } from 'react';
import {
  useCandidateReplenishment,
  useCandidateReplenishments,
} from '@/providers/site-items/CandidateReplenishmentsProvider';
import type { CandidateLevel, LevelBounds, SiteItemCandidateRow } from '@/schemas/site-items';

export interface CandidateRowRef {
  original: SiteItemCandidateRow;
  getIsSelected: () => boolean;
}

// A candidate's primary unit, the only unit its levels are entered in
export function candidateUnit(item: SiteItemCandidateRow): QuantityUnit {
  return {
    id: item.id,
    name: item.uomSymbol,
    symbol: item.uomSymbol,
    primaryUomQty: 1,
    uomQty: 1,
    decimals: item.uomDecimals,
  };
}

interface CandidateLevelFieldProps {
  row: CandidateRowRef;
  field: CandidateLevel;
  // The level's bounds from the row's other levels, read after its value
  bounds: LevelBounds;
}

// One of a candidate's stock levels at a reorder point, in its primary unit; its issue is shown by the row beneath it. It
// reads its own row from the page's store, so typing never re-renders other rows
export const CandidateLevelField: React.FC<CandidateLevelFieldProps> = ({ row, field, bounds }) => {
  const enterLevel = useCandidateReplenishments((state) => state.enterLevel);
  const item = row.original;
  const { entry } = useCandidateReplenishment(item);
  const units = useMemo(() => [candidateUnit(item)], [item]);
  return (
    <QuantityField
      units={units}
      primaryUnitId={item.id}
      compact
      value={entry[field]}
      min={bounds.min}
      minExclusive={bounds.minExclusive}
      max={bounds.max}
      onChange={(qty) => enterLevel(item.id, field, qty)}
    />
  );
};
