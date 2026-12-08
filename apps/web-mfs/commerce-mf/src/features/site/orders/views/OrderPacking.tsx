import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageContent, PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ArrowRightLeft, Printer } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { useOrderPickList } from '@/hooks/site/orders';
import { type OrderDetail, type OrderPickList, orderPackingProgress } from '@/schemas/orders';
import { packingZones, scanTarget } from '../components/order-packing';
import { NotPackedTable } from '../components/packing/NotPackedTable';
import { PackageDetail } from '../components/packing/PackageDetail';
import { PackingSidePanel } from '../components/packing/PackingSidePanel';
import { PrintablePickList } from '../components/packing/PrintablePickList';
import { ScanStation } from '../components/packing/ScanStation';
import { MoveOrderPackageDialog } from '../forms/MoveOrderPackageDialog';

interface OrderPackingProps {
  order: OrderDetail;
  actions?: React.ReactNode;
  editable?: boolean;
}

// The Packing step: the pick list and the packages on the left, and on the right either what is not packed yet, with
// the scan station that packs it into the package chosen, or one package's details. Off the step it is read-only
export const OrderPacking = ({ order, actions, editable = false }: OrderPackingProps) => {
  const pickListQuery = useOrderPickList(order.id);
  const pickList = pickListQuery.data;
  const packages = pickList?.packages ?? [];
  // The package open on the right; null shows what is not packed
  const [view, setView] = useState<string | null>(null);
  // The package picked for scans; it moves to the next open package once sealed
  const [chosenTargetId, setChosenTargetId] = useState<string | null>(null);
  const target = scanTarget(packages, chosenTargetId);
  const opened = packages.find((pkg) => pkg.id === view) ?? null;

  return (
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
                isTarget={target?.id === opened.id}
                onScanInto={() => {
                  setChosenTargetId(opened.id);
                  setView(null);
                }}
                onDeleted={() => setView(null)}
              />
            </PermissionGate>
          ) : (
            <NotPacked
              order={order}
              pickList={pickList}
              editable={editable}
              target={target}
              actions={actions}
              onTarget={setChosenTargetId}
            />
          ))}
      </PageContentDetails>
    </PageContent>
  );
};

interface NotPackedProps {
  order: OrderDetail;
  pickList: OrderPickList;
  editable: boolean;
  target: ReturnType<typeof scanTarget>;
  actions?: React.ReactNode;
  onTarget: (packageId: string) => void;
}

// What is not packed yet, with Print Pick List and Complete Packing beside its heading (Move Package once packed and
// waiting for the courier): the scan station, then the picks left by zone
const NotPacked: React.FC<NotPackedProps> = ({ order, pickList, editable, target, actions, onTarget }) => {
  // When the pick list was sent to print; null while it is not printing
  const [printedAt, setPrintedAt] = useState<string | null>(null);
  const progress = orderPackingProgress(pickList.lines);
  const hasLeft = new Decimal(progress.total).greaterThan(progress.packed);
  const lineCount = packingZones(pickList.lines)
    .flatMap((zone) => zone.picks)
    .filter((entry) => entry.left > 0).length;
  // Once packed and until the courier takes it, a package can move between shipping areas; that takes Complete
  // Packing's place, so the two never show together
  const movable = order.status === 'SHIPMENT_PENDING' && order.shipmentStatus === 'PICKUP_PENDING';
  const placed = pickList.packages.filter((pkg) => pkg.shippingLocationId !== null);
  const moveDialog = useDialog();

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
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            startAdornment={<Printer className="size-4" />}
            permission={SITE_ORDERS.view}
            disabled={lineCount === 0}
            disabledTip="Nothing is left to pack"
            onClick={() => setPrintedAt(new Date().toISOString())}
          >
            Print Pick List
          </Button>
          {movable ? (
            <Button
              variant="outline"
              size="sm"
              startAdornment={<ArrowRightLeft className="size-4" />}
              permission={SITE_ORDERS.packages.edit}
              disabled={placed.length === 0}
              disabledTip="No package is in a shipping area"
              onClick={() => moveDialog.open()}
            >
              Move Package
            </Button>
          ) : (
            actions
          )}
        </div>
      </div>
      <Dialog
        handle={moveDialog}
        icon={ArrowRightLeft}
        title="Move Package"
        description="The package and the stock it holds move to another shipping area, where it waits for its courier."
        content={(close) => (
          <MoveOrderPackageDialog orderId={order.id} packages={placed} onSuccess={close} onCancel={close} />
        )}
      />
      {printedAt && (
        <PrintablePickList
          order={order}
          pickList={pickList}
          printedAt={printedAt}
          onAfterPrint={() => setPrintedAt(null)}
        />
      )}
      <ScanStation
        orderId={order.id}
        pickList={pickList}
        target={target}
        hasLeft={hasLeft}
        editable={editable}
        onTarget={onTarget}
      />
      <NotPackedTable orderId={order.id} pickList={pickList} target={target} editable={editable} />
    </>
  );
};
