import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { CopyButton } from '@vritti/quantum-ui/CopyButton';
import { type ColumnDef, DataTable, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useConfirm, useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Clock, ExternalLink, RefreshCw } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  useCancelOutboundDeliveryShipment,
  useOutboundDeliveryPickList,
  useRefreshOutboundDeliveryShipmentTracking,
} from '@/hooks/site/outbound-deliveries';
import {
  type OutboundDeliveryCourierOption,
  type OutboundDeliveryDetail,
  type OutboundDeliveryShipment,
  type ShipmentPackage,
  type ShipmentStatus,
} from '@/schemas/outbound-deliveries';
import { OrderAmount } from '../../../orders/components/OrderAmount';
import { CourierLogo, courierAccountLabel, courierName } from '../CourierEstimate';
import { CourierUpdateLine } from '../CourierUpdateLine';
import { kgText, packageItemsSummary, sizeText } from '../outbound-delivery-packing';
import { SHIPMENT_STATUS_BADGE, SHIPMENT_STATUS_LABEL } from '../shipment-labels';
import { PackageLabelActions } from './PackageLabelActions';

// A courier takes a parcel back only before its rider has it
const CANCELLABLE: ShipmentStatus[] = ['PICKUP_PENDING'];

interface ShipmentCardProps {
  delivery: OutboundDeliveryDetail;
  shipment: OutboundDeliveryShipment;
  courier: OutboundDeliveryCourierOption | undefined;
  // True when the booking is only looked at, from a step the delivery is not on
  readOnly: boolean;
}

// Shows the delivery's booked shipment, with its courier, packages and progress, a refresh, and cancelling before pickup
export const ShipmentCard: React.FC<ShipmentCardProps> = ({ delivery, shipment, courier, readOnly }) => {
  const fmt = useFormatters();
  const confirm = useConfirm();
  const pickListQuery = useOutboundDeliveryPickList(delivery.id);
  const cancelMutation = useCancelOutboundDeliveryShipment();
  const refreshMutation = useRefreshOutboundDeliveryShipmentTracking();
  const provider = courierName(shipment.providerCode);
  const isCancellable = CANCELLABLE.includes(shipment.status);
  const chargedGrams = shipment.packages.reduce((sum, pkg) => sum + pkg.chargedWeightGrams, 0);
  const isMultiPackage = shipment.packages.length > 1;
  const isUnreachable = refreshMutation.data?.live === false;
  // Builds one row per package: its own AWB, what was packed into it, and the weight the courier charges it at
  const packed = pickListQuery.data?.packages;
  const packageColumns = useMemo<ColumnDef<ShipmentPackage>[]>(
    () => [
      {
        accessorKey: 'sequence',
        header: 'Package',
        cell: ({ row }) => <span className="font-medium">Package {row.original.sequence}</span>,
      },
      {
        accessorKey: 'awbNumber',
        header: 'AWB',
        cell: ({ row }) => <StringCell value={row.original.awbNumber} mono />,
      },
      {
        id: 'items',
        header: 'Items',
        meta: { grow: true },
        cell: ({ row }) => {
          const contents = packed?.find((candidate) => candidate.id === row.original.packageId);
          return <StringCell value={contents ? packageItemsSummary(fmt, contents) || null : null} />;
        },
      },
      {
        id: 'size',
        header: 'Size (cm)',
        cell: ({ row }) => (
          <StringCell value={sizeText(fmt, row.original.lengthCm, row.original.widthCm, row.original.heightCm)} mono />
        ),
      },
      {
        accessorKey: 'chargedWeightGrams',
        header: 'Charged',
        cell: ({ row }) => <StringCell value={kgText(fmt, row.original.chargedWeightGrams)} mono />,
      },
      {
        id: 'label',
        header: 'Label',
        cell: ({ row }) => (
          <div className="flex justify-center">
            <PackageLabelActions
              deliveryId={delivery.id}
              shipmentId={shipment.id}
              pkg={row.original}
              provider={provider}
            />
          </div>
        ),
      },
    ],
    [fmt, packed, delivery.id, shipment.id, provider],
  );
  const packagesTable = useDataTable({
    columns: packageColumns,
    slug: 'commerce-site-outbound-delivery-shipment-packages',
    label: 'package',
    query: { data: { result: shipment.packages, count: shipment.packages.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  // Asks before cancelling, since the courier drops the pickup at once
  const cancel = () => {
    void confirm({
      title: 'Cancel pickup?',
      description: `${provider} will not collect ${delivery.deliveryNumber}. The outbound delivery goes back to Create Shipment with the packages still packed, so you can create a pickup again.`,
      confirmLabel: 'Cancel Pickup',
      cancelLabel: 'Keep Pickup',
      variant: 'destructive',
      onConfirm: () => cancelMutation.mutateAsync({ id: delivery.id, shipmentId: shipment.id }),
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {courier && <CourierLogo courier={courier} className="h-12 w-20" />}
          <div className="flex flex-col gap-1.5">
            <CardTitle>Shipment</CardTitle>
            <CardDescription>
              {provider} · {courier ? courierAccountLabel(courier) : shipment.mode === 'TEST' ? 'Test' : 'Live'}
            </CardDescription>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <Badge variant={SHIPMENT_STATUS_BADGE[shipment.status]}>{SHIPMENT_STATUS_LABEL[shipment.status]}</Badge>
            <Button
              variant="outline"
              size="sm"
              isLoading={refreshMutation.isPending}
              onClick={() => refreshMutation.mutate({ id: delivery.id, shipmentId: shipment.id })}
            >
              <RefreshCw className="size-4" /> Refresh
            </Button>
          </div>
          <CourierUpdateLine provider={provider} lastCourierUpdateAt={shipment.lastCourierUpdateAt} />
          {isUnreachable && (
            <p className="text-muted-foreground text-sm">Could not reach {provider}. Press Refresh to try again.</p>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {shipment.remarks ? (
          <Alert
            variant="success"
            icon={<Clock className="size-4" />}
            title={shipment.remarks}
            description={`Shared by ${provider} when the pickup was booked.`}
          />
        ) : (
          shipment.status === 'PICKUP_PENDING' && (
            <Alert
              icon={<Clock className="size-4" />}
              title="Pickup time not shared yet"
              description={`${provider} shares it when a rider is assigned. It shows here then.`}
            />
          )
        )}
        <div className="grid gap-6 sm:grid-cols-3">
          <DetailField
            label={isMultiPackage ? 'Master AWB' : 'AWB'}
            type="string"
            mono
            value={
              shipment.awbNumber ? (
                <span className="flex items-center gap-1">
                  {shipment.awbNumber}
                  <CopyButton value={shipment.awbNumber} label="Copy AWB" />
                </span>
              ) : null
            }
          />
          <DetailField
            label="Client Order ID"
            type="string"
            mono
            value={
              shipment.clientOrderId ? (
                <span className="flex items-center gap-1">
                  {shipment.clientOrderId}
                  <CopyButton value={shipment.clientOrderId} label="Copy client delivery ID" />
                </span>
              ) : null
            }
          />
          <DetailField label="Booked At" type="dateTime" value={shipment.bookedAt} />
          <DetailField label="Expected Delivery" type="date" value={shipment.expectedDeliveryAt} />
          <DetailField
            label="Weight"
            type="string"
            value={
              shipment.packages.length > 0
                ? `${kgText(fmt, chargedGrams)} in ${pluralize('package', shipment.packages.length, true)}`
                : kgText(fmt, shipment.weightGrams)
            }
          />
          <DetailField
            label="Payment"
            type="string"
            value={
              shipment.paymentMode === 'COD' && delivery.sale ? (
                <span>
                  COD, <OrderAmount minor={shipment.codAmount} currencyCode={delivery.sale.total.currency} /> to collect
                </span>
              ) : (
                'Prepaid'
              )
            }
          />
          <DetailField label="Estimated Charge" type="currency" value={shipment.charge} />
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <DetailField
            label={`Pickup from ${shipment.pickupAddress.name}`}
            type="address"
            value={shipment.pickupAddress.address}
          />
          <DetailField
            label={`Deliver to ${shipment.deliveryAddress.name}`}
            type="address"
            value={shipment.deliveryAddress.address}
          />
        </div>
        {shipment.packages.length > 0 && (
          <DataTable
            table={packagesTable}
            mode="compact"
            enableViews={false}
            permission={SITE_OUTBOUND_DELIVERIES.view}
          />
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {isCancellable && (
            <span className="mr-auto text-muted-foreground text-sm">
              The outbound delivery moves to Shipped when {provider} reports the pickup.
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            className="text-destructive-ink"
            permission={SITE_OUTBOUND_DELIVERIES.pickup.cancel}
            disabled={readOnly || !isCancellable || cancelMutation.isPending}
            disabledTip={
              !isCancellable
                ? `${provider} has already collected this shipment.`
                : readOnly
                  ? 'The outbound delivery is not on this step.'
                  : undefined
            }
            onClick={cancel}
          >
            Cancel Pickup
          </Button>
          {shipment.trackingUrl && (
            <Button variant="outline" size="sm" asChild>
              <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" /> Tracking Page
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
