import { Badge } from '@vritti/quantum-ui/Badge';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { SidePanelListItem } from '@vritti/quantum-ui/PageContent';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Lock, Package, ScanBarcode } from 'lucide-react';
import type React from 'react';
import type { OrderPackage } from '@/schemas/orders';
import {
  amountText,
  kgText,
  materialSummary,
  packageItemLines,
  packageSizeText,
  packageTypeName,
  packageUnits,
} from '../order-packing';

interface PackageCardProps {
  pkg: OrderPackage;
  active: boolean;
  isTarget: boolean;
  onOpen: () => void;
}

const Stat: React.FC<{ label: string; value: React.ReactNode; strong?: boolean }> = ({
  label,
  value,
  strong = false,
}) => (
  <div className="min-w-0">
    <Typography variant="caption" intent="muted" className="block">
      {label}
    </Typography>
    <Typography
      variant="caption"
      className={strong ? 'block truncate font-semibold tabular-nums' : 'block truncate tabular-nums'}
    >
      {value}
    </Typography>
  </div>
);

// One package in the side panel: what it holds, its size and weight, its packaging material, and whether scans go
// into it
export const PackageCard: React.FC<PackageCardProps> = ({ pkg, active, isTarget, onOpen }) => {
  const fmt = useFormatters();
  const isSealed = pkg.sealedAt !== null;
  const size = packageSizeText(fmt, pkg);
  const lines = packageItemLines(pkg);
  const kg = (grams: number | null) => (grams === null ? '—' : kgText(fmt, grams));

  return (
    <SidePanelListItem
      active={active}
      onClick={onOpen}
      aria-label={`Open Package ${pkg.sequence}`}
      className={isTarget ? 'border-primary' : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isSealed ? (
            <Lock className="size-3.5 shrink-0 text-muted-foreground" />
          ) : (
            <Package className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <Typography variant="body2" className="shrink-0 font-medium">
            Package {pkg.sequence}
          </Typography>
          <StringCell value={pkg.label} mono className="truncate text-xs text-muted-foreground" />
        </div>
        <Badge variant={isSealed ? 'success' : 'info'}>{isSealed ? 'Sealed' : 'Open'}</Badge>
      </div>
      <Typography variant="caption" intent="muted" className="mt-0.5 block truncate">
        {packageTypeName(pkg)}, {size ?? 'size on sealing'}
      </Typography>
      {pkg.shippingLocationName && (
        <Typography variant="caption" intent="muted" className="block truncate">
          Waiting in {pkg.shippingLocationName}
        </Typography>
      )}
      {lines.length === 0 ? (
        <Typography variant="caption" intent="muted" className="mt-2 block">
          {isSealed ? 'Empty' : 'Nothing packed yet'}
        </Typography>
      ) : (
        <div className="mt-2 space-y-0.5">
          {lines.slice(0, 3).map((line) => (
            <div key={line.name} className="flex gap-1.5">
              <Typography variant="caption" intent="muted" className="shrink-0 tabular-nums">
                {amountText(fmt, line.quantity, line.uomSymbol)} ×
              </Typography>
              <Typography variant="caption" className="truncate">
                {line.name}
              </Typography>
            </div>
          ))}
          {lines.length > 3 && (
            <Typography variant="caption" intent="muted" className="block">
              {fmt.number(lines.length - 3).primary} more
            </Typography>
          )}
        </div>
      )}
      <div className="mt-2 grid grid-cols-3 gap-2 border-t pt-2">
        <Stat label="Units" value={fmt.number(packageUnits(pkg)).primary} />
        {isSealed ? (
          <>
            <Stat label="Weight" value={kg(pkg.weightGrams)} />
            <Stat label="Charged" value={kg(pkg.chargedWeightGrams)} strong />
          </>
        ) : (
          <>
            <Stat label="Weight" value="—" />
            <Stat label="Volumetric" value={kg(pkg.volumetricWeightGrams)} />
          </>
        )}
      </div>
      <div className="mt-1.5 flex min-w-0 items-center gap-1">
        <Package className="size-3 shrink-0 text-muted-foreground" />
        <Typography variant="caption" intent="muted" className="truncate">
          {materialSummary(fmt, pkg.materials)}
        </Typography>
      </div>
      {isTarget && (
        <div className="mt-1.5 flex items-center gap-1 text-primary-ink">
          <ScanBarcode className="size-3" />
          <Typography variant="caption" intent="primary" className="font-medium">
            Scanning into this package
          </Typography>
        </div>
      )}
    </SidePanelListItem>
  );
};
