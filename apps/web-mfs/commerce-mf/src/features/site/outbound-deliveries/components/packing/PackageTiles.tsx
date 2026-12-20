import { Button } from '@vritti/quantum-ui/Button';
import { KbdGroup } from '@vritti/quantum-ui/Kbd';
import { Lock, Package, ScanBarcode } from 'lucide-react';
import type React from 'react';
import type { OutboundDeliveryPackage } from '@/schemas/outbound-deliveries';

interface PackageTilesProps {
  packages: OutboundDeliveryPackage[];
  target: OutboundDeliveryPackage | null;
  disabled: boolean;
  onChoose: (pkg: OutboundDeliveryPackage) => void;
}

// The packages as a scrolling row of tiles to choose where scans go: one radio per package, sealed ones shown but
// disabled, the first nine with the number key that picks them
export const PackageTiles: React.FC<PackageTilesProps> = ({ packages, target, disabled, onChoose }) => (
  <div role="radiogroup" aria-label="Scan into" className="-m-1 flex min-w-0 items-center gap-2 overflow-x-auto p-1">
    {packages.map((pkg) => {
      const isSealed = pkg.sealedAt !== null;
      const isOn = target?.id === pkg.id;
      return (
        <Button
          key={pkg.id}
          type="button"
          role="radio"
          aria-checked={isOn}
          size="sm"
          variant={isOn ? 'secondary' : 'outline'}
          className={isOn ? 'shrink-0 ring-1 ring-primary ring-inset' : 'shrink-0'}
          disabled={disabled || isSealed}
          disabledTip={isSealed ? `Package ${pkg.sequence} is sealed. Reopen it to scan into it.` : undefined}
          startAdornment={
            isSealed ? (
              <Lock className="size-3.5" />
            ) : isOn ? (
              <ScanBarcode className="size-3.5 text-primary-ink" />
            ) : (
              <Package className="size-3.5" />
            )
          }
          endAdornment={pkg.sequence <= 9 ? <KbdGroup shortcut={String(pkg.sequence)} /> : undefined}
          onClick={() => onChoose(pkg)}
        >
          Package {pkg.sequence}
        </Button>
      );
    })}
  </div>
);
