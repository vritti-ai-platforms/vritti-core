import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { type QuantityUnit, toDisplayQuantity } from '@vritti/quantum-ui/QuantityField';
import { SegmentedProgress, SegmentedProgressKey } from '@vritti/quantum-ui/SegmentedProgress';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { useMemo } from 'react';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';

interface AllocationPreviewProps {
  inventoryItemId: string;
  neededPrimaryQty: number;
  allocatedPrimaryQty: number;
  primaryQty: number | undefined;
  // The free goods this allocation's scheme brings, which count toward the need with what is paid for
  freePrimaryQty: number;
  // The unit the quantity is ordered in; the figures read in it, else in the item's display unit
  unitId: string | undefined;
}

const SEGMENTS = [
  { key: 'allocated', label: 'Already allocated' },
  { key: 'this', label: 'This allocation' },
  { key: 'free', label: 'Free goods' },
];
const TRACK_LABEL = 'Still to allocate';

// A bar of the item's need: what its other allocations cover and what this allocation adds as it is typed — what is paid
// for and the free goods its scheme brings (in the primary unit) — with the need and what is left to allocate after it
// (or how far past the need it goes) above it, all in the unit the quantity is ordered in
export const AllocationPreview: React.FC<AllocationPreviewProps> = ({
  inventoryItemId,
  neededPrimaryQty,
  allocatedPrimaryQty,
  primaryQty,
  freePrimaryQty,
  unitId,
}) => {
  const fmt = useFormatters();
  const { data } = useInventoryItemUnits(inventoryItemId);
  const units = useMemo<QuantityUnit[]>(
    () =>
      (data?.units ?? []).map((unit) => ({
        id: unit.uomId,
        name: unit.name,
        symbol: unit.symbol,
        primaryUomQty: unit.primaryUomQty,
        uomQty: unit.uomQty,
        isPack: unit.isPack,
        decimals: unit.decimals,
      })),
    [data],
  );
  if (!data) return null;

  const readingUnitId = units.some((unit) => unit.id === unitId) ? (unitId as string) : data.displayUomId;
  const inDisplayUnit = (primaryQty: Decimal) =>
    fmt.quantity(toDisplayQuantity(primaryQty.toNumber(), units, data.primaryUomId, readingUnitId, data.cascadeUnits))
      .primary;
  const thisPrimary = new Decimal(primaryQty ?? 0);
  const free = new Decimal(freePrimaryQty);
  const needed = new Decimal(neededPrimaryQty);
  const allocated = new Decimal(allocatedPrimaryQty);
  const left = needed.minus(allocated).minus(thisPrimary).minus(free);
  const scale = Decimal.max(needed, allocated.plus(thisPrimary).plus(free));
  const share = (qty: Decimal) => (scale.isZero() ? 0 : qty.div(scale).times(100).toNumber());

  const status = left.isZero()
    ? { text: 'Fully allocated', intent: 'success' as const }
    : left.isNegative()
      ? { text: `${inDisplayUnit(left.abs())} over the need`, intent: 'warning' as const }
      : { text: `${inDisplayUnit(left)} still to allocate`, intent: 'muted' as const };

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Typography variant="body2">
          Needs <span className="font-mono font-medium">{inDisplayUnit(needed)}</span>
        </Typography>
        <Typography variant="body2" intent={status.intent}>
          {status.text}
        </Typography>
      </div>
      <SegmentedProgress
        segments={[
          { ...SEGMENTS[0], value: share(allocated) },
          { ...SEGMENTS[1], value: share(thisPrimary) },
          { ...SEGMENTS[2], value: share(free) },
        ]}
        trackLabel={TRACK_LABEL}
      />
      <SegmentedProgressKey
        items={[
          { ...SEGMENTS[0], label: `${SEGMENTS[0].label} ${inDisplayUnit(allocated)}` },
          { ...SEGMENTS[1], label: `${SEGMENTS[1].label} ${thisPrimary.isZero() ? '—' : inDisplayUnit(thisPrimary)}` },
          ...(free.isZero() ? [] : [{ ...SEGMENTS[2], label: `${SEGMENTS[2].label} ${inDisplayUnit(free)}` }]),
        ]}
        trackLabel={TRACK_LABEL}
      />
    </div>
  );
};
