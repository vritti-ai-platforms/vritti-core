import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageContent, PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { ArrowRightLeft, Printer } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { useOutboundDeliveryPickList } from '@/hooks/site/outbound-deliveries';
import { type OutboundDeliveryDetail, type OutboundDeliveryPickList } from '@/schemas/outbound-deliveries';
import { packingZones, scanTarget } from '../components/outbound-delivery-packing';
import { NotPackedTable } from '../components/packing/NotPackedTable';
import { PackageDetail } from '../components/packing/PackageDetail';
import { PackingSidePanel } from '../components/packing/PackingSidePanel';
import { PrintablePickList } from '../components/packing/PrintablePickList';
import { ScanStation } from '../components/packing/ScanStation';
import { MoveOutboundDeliveryPackageDialog } from '../forms/packing/MoveOutboundDeliveryPackageDialog';

interface PackingStepProps {
  delivery: OutboundDeliveryDetail;
  actions?: React.ReactNode;
  editable?: boolean;
}

// The Packing step: the pick list and the packages on the left, and on the right either what is not packed yet, with
// the scan station that packs it into the package chosen, or one package's details. Off the step it is read-only
export const PackingStep = ({ delivery, actions, editable = false }: PackingStepProps) => {
  const pickListQuery = useOutboundDeliveryPickList(delivery.id);
  const pickList = pickListQuery.data;
  const packages = pickList?.packages ?? [];
  // The package open on the right; null shows what is not packed
  const [view, setView] = useState<string | null>(null);
  // The package picked for scans; it moves to the next open package once sealed
  const [chosenTargetId, setChosenTargetId] = useState<string | null>(null);
  const target = scanTarget(packages, chosenTargetId);
  const opened = packages.find((pkg) => pkg.id === view) ?? null;

  return (
    <PageContent mode="stepper">
      <PackingSidePanel
        pickList={pickList}
        isLoading={pickListQuery.isLoading}
        isError={pickListQuery.isError}
        onRetry={pickListQuery.refetch}
        view={opened?.id ?? null}
        onView={setView}
        target={target}
      />
      <PageContentDetails
        className="flex flex-col gap-4"
        isLoading={pickListQuery.isLoading}
        isError={pickListQuery.isError}
        errorTitle="Couldn't load the pick list"
        onRetry={pickListQuery.refetch}
        isEmpty={!pickList}
      >
        {pickList &&
          (opened ? (
            <PermissionGate
              permission={SITE_OUTBOUND_DELIVERIES.packages.view}
              fallback={({ reason, title, tip }) => (
                <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
              )}
            >
              <PackageDetail
                deliveryId={delivery.id}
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
              delivery={delivery}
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
  delivery: OutboundDeliveryDetail;
  pickList: OutboundDeliveryPickList;
  editable: boolean;
  target: ReturnType<typeof scanTarget>;
  actions?: React.ReactNode;
  onTarget: (packageId: string) => void;
}

// What is not packed yet: the scan station, with Complete Packing at its right, then the picks left in walking order
// with Print Pick List in the table's toolbar. Once packed, Move Package sits under the table's empty message
const NotPacked: React.FC<NotPackedProps> = ({ delivery, pickList, editable, target, actions, onTarget }) => {
  // When the pick list was sent to print; null while it is not printing
  const [printedAt, setPrintedAt] = useState<string | null>(null);
  const lineCount = packingZones(pickList.lines)
    .flatMap((zone) => zone.picks)
    .filter((entry) => entry.left > 0).length;
  // Once packed and until the courier takes it, a package can move between shipping areas; that takes Complete
  // Packing's place, so the two never show together
  const movable = delivery.status === 'PACKED' && delivery.shipmentStatus === 'PICKUP_PENDING';
  const placed = pickList.packages.filter((pkg) => pkg.shippingLocationId !== null);
  const moveDialog = useDialog();

  return (
    <>
      <Dialog
        handle={moveDialog}
        icon={ArrowRightLeft}
        title="Move Package"
        description="The package and the stock it holds move to another shipping area, where it waits for its courier."
        content={(close) => (
          <MoveOutboundDeliveryPackageDialog
            deliveryId={delivery.id}
            packages={placed}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      {printedAt && (
        <PrintablePickList
          delivery={delivery}
          pickList={pickList}
          printedAt={printedAt}
          onAfterPrint={() => setPrintedAt(null)}
        />
      )}
      <ScanStation
        deliveryId={delivery.id}
        pickList={pickList}
        target={target}
        editable={editable}
        actions={movable ? undefined : actions}
        onTarget={onTarget}
      />
      <div className="min-h-0 flex-1">
        <NotPackedTable
          deliveryId={delivery.id}
          pickList={pickList}
          target={target}
          editable={editable}
          emptyAction={
            movable ? (
              <Button
                size="sm"
                startAdornment={<ArrowRightLeft className="size-4" />}
                permission={SITE_OUTBOUND_DELIVERIES.packages.edit}
                disabled={placed.length === 0}
                disabledTip="No package is in a shipping area"
                onClick={() => moveDialog.open()}
              >
                Move Package
              </Button>
            ) : undefined
          }
          toolbarActions={
            <Button
              variant="outline"
              size="sm"
              startAdornment={<Printer className="size-4" />}
              permission={SITE_OUTBOUND_DELIVERIES.view}
              disabled={lineCount === 0}
              disabledTip="Nothing is left to pack"
              onClick={() => setPrintedAt(new Date().toISOString())}
            >
              Print Pick List
            </Button>
          }
        />
      </div>
    </>
  );
};
