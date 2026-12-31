import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { PageContentPanel } from '@vritti/quantum-ui/PageContent';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import {
  type OutboundDeliveryPackage,
  type OutboundDeliveryPickList,
  outboundDeliveryPackingProgress,
} from '@/schemas/outbound-deliveries';
import { amountText, kgText, packingZones, sealedChargedGrams } from '../outbound-delivery-packing';
import { NotPackedCard } from './NotPackedCard';
import { PackageCard } from './PackageCard';

interface PackingSidePanelProps {
  pickList: OutboundDeliveryPickList | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => unknown;
  view: string | null;
  onView: (packageId: string | null) => void;
  target: OutboundDeliveryPackage | null;
}

const PanelSection: React.FC<{ title: string; description: string }> = ({ title, description }) => (
  <div className="space-y-1 border-b p-3">
    <Typography variant="body2" className="font-semibold">
      {title}
    </Typography>
    <Typography variant="caption" intent="muted" className="block">
      {description}
    </Typography>
  </div>
);

// The packing side panel: the pick list as one Not packed card, then a card per package, then legacy delivery packaging
// read-only, with the units packed and the charged weight at the foot. A card opens its view on the right
export const PackingSidePanel: React.FC<PackingSidePanelProps> = ({
  pickList,
  isLoading,
  isError,
  onRetry,
  view,
  onView,
  target,
}) => {
  const fmt = useFormatters();
  const lines = pickList?.lines ?? [];
  const packages = pickList?.packages ?? [];
  const progress = outboundDeliveryPackingProgress(lines);
  const zoneCount = packingZones(lines).length;
  const sealed = packages.filter((pkg) => pkg.sealedAt).length;
  const charged = sealedChargedGrams(packages);

  return (
    <PageContentPanel
      className="w-80"
      contentClassName="flex flex-col"
      isLoading={isLoading}
      isError={isError}
      errorTitle="Couldn't load the pick list"
      onRetry={onRetry}
      isEmpty={!pickList}
    >
      <div className="min-h-0 flex-1 overflow-auto">
        <PanelSection
          title="Pick list"
          description={`${fmt.number(progress.total).primary} to pack across ${pluralize('zone', zoneCount, true)}, in walking order`}
        />
        <div className="p-2">
          <NotPackedCard lines={lines} active={view === null} onOpen={() => onView(null)} />
        </div>

        <PermissionGate
          permission={SITE_OUTBOUND_DELIVERIES.packages.view}
          fallback={({ reason, title, tip }) => (
            <div className="border-t p-3">
              <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
            </div>
          )}
        >
          <div className="border-t">
            <PanelSection
              title="Packages"
              description={`${pluralize('package', packages.length, true)}, ${fmt.number(sealed).primary} sealed`}
            />
          </div>
          <div className="space-y-2 p-2">
            {packages.length === 0 ? (
              <Typography variant="caption" intent="muted" className="block px-1 py-2">
                No packages yet. Create one with New Package on Not packed, then scan items into it.
              </Typography>
            ) : (
              packages.map((pkg) => (
                <PackageCard
                  key={pkg.id}
                  pkg={pkg}
                  active={view === pkg.id}
                  isTarget={target?.id === pkg.id}
                  onOpen={() => onView(pkg.id)}
                />
              ))
            )}
          </div>
        </PermissionGate>

        {pickList && pickList.packaging.length > 0 && (
          <div className="border-t">
            <PanelSection
              title="Order packaging"
              description="Added to the outbound delivery before packages. It leaves with it."
            />
            <div className="space-y-1 p-3">
              {pickList.packaging.map((packaging) => (
                <Typography key={packaging.allocationId} variant="caption" className="block truncate">
                  {amountText(fmt, packaging.quantity, packaging.uomSymbol)} × {packaging.name}
                </Typography>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-3 border-t p-3">
        <DetailField
          label="Units Packed"
          type="string"
          value={`${fmt.number(progress.packed).primary} of ${fmt.number(progress.total).primary}`}
        />
        <DetailField label="Charged Weight" type="string" value={charged === null ? null : kgText(fmt, charged)} />
      </div>
    </PageContentPanel>
  );
};
