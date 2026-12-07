import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Badge } from '@vritti/quantum-ui/Badge';
import Decimal from '@vritti/quantum-ui/decimal';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { PageContent, PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { useState } from 'react';
import { useOrderPickList } from '@/hooks/site/orders';
import { type OrderDetail, type OrderPickList, orderPackingProgress } from '@/schemas/orders';
import { packingZones, scanTarget } from '../components/order-packing';
import { NotPackedTable } from '../components/packing/NotPackedTable';
import { PackageDetail } from '../components/packing/PackageDetail';
import { PackingSidePanel } from '../components/packing/PackingSidePanel';
import { ScanStation } from '../components/packing/ScanStation';

interface OrderPackingProps {
  order: OrderDetail;
  actions?: React.ReactNode;
  editable?: boolean;
}

// The Packing step: the pick list and the packages on the left, and on the right either what is not packed yet, with
// the scan station that packs it into the package chosen, or one package's details. Off the step it is read-only
export const OrderPacking = ({ order, actions, editable = false }: OrderPackingProps) => {
  const fmt = useFormatters();
  const pickListQuery = useOrderPickList(order.id);
  const pickList = pickListQuery.data;
  const packages = pickList?.packages ?? [];
  // The package open on the right; null shows what is not packed
  const [view, setView] = useState<string | null>(null);
  // The package picked for scans; it moves to the next open package once sealed
  const [chosenTargetId, setChosenTargetId] = useState<string | null>(null);
  const target = scanTarget(packages, chosenTargetId);
  const opened = packages.find((pkg) => pkg.id === view) ?? null;

  const progress = orderPackingProgress(pickList?.lines ?? []);
  const sealed = packages.filter((pkg) => pkg.sealedAt).length;
  const isReady = packages.length > 0 && progress.packed >= progress.total && sealed === packages.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Typography variant="subtitle1" className="font-semibold">
            Packing
          </Typography>
          <Typography variant="caption" intent="muted">
            Choose a package, scan its items into it, then seal it with its weight.
          </Typography>
        </div>
        {pickList && (
          <Badge variant={isReady ? 'success' : 'warning'}>
            {isReady
              ? 'Ready to ship'
              : `${fmt.number(progress.packed).primary} of ${fmt.number(progress.total).primary} packed, ${fmt.number(sealed).primary} of ${pluralize('package', packages.length, true)} sealed`}
          </Badge>
        )}
        {actions}
      </div>

      <PageContent>
        <PackingSidePanel
          pickList={pickList}
          isLoading={pickListQuery.isLoading}
          view={opened?.id ?? null}
          onView={setView}
          target={target}
        />
        <PageContentDetails className="flex flex-col gap-4" isLoading={pickListQuery.isLoading} isEmpty={!pickList}>
          {pickList &&
            (opened ? (
              <PermissionGate
                permission={SITE_ORDERS.packages.view}
                fallback={({ reason, title, tip }) => (
                  <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
                )}
              >
                <PackageDetail
                  orderId={order.id}
                  pickList={pickList}
                  pkg={opened}
                  editable={editable}
                  onDeleted={() => setView(null)}
                />
              </PermissionGate>
            ) : (
              <NotPacked
                orderId={order.id}
                pickList={pickList}
                editable={editable}
                target={target}
                onTarget={setChosenTargetId}
              />
            ))}
        </PageContentDetails>
      </PageContent>
    </div>
  );
};

interface NotPackedProps {
  orderId: string;
  pickList: OrderPickList;
  editable: boolean;
  target: ReturnType<typeof scanTarget>;
  onTarget: (packageId: string) => void;
}

// What is not packed yet: the scan station, then the table of picks left, by zone in walking order
const NotPacked: React.FC<NotPackedProps> = ({ orderId, pickList, editable, target, onTarget }) => {
  const progress = orderPackingProgress(pickList.lines);
  const hasLeft = new Decimal(progress.total).greaterThan(progress.packed);
  const lineCount = packingZones(pickList.lines)
    .flatMap((zone) => zone.picks)
    .filter((entry) => entry.left > 0).length;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Typography variant="subtitle1" className="font-semibold">
          Not packed
        </Typography>
        <Badge variant="secondary">{pluralize('line', lineCount, true)}</Badge>
        <Typography variant="caption" intent="muted">
          by zone, in walking order
        </Typography>
      </div>
      <ScanStation
        orderId={orderId}
        pickList={pickList}
        target={target}
        hasLeft={hasLeft}
        editable={editable}
        onTarget={onTarget}
      />
      <NotPackedTable orderId={orderId} pickList={pickList} target={target} editable={editable} />
    </>
  );
};
