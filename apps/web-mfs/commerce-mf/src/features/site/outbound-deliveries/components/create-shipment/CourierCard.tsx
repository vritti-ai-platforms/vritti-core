import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { CurrencyCell } from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { CircleCheck, CircleX, Truck } from 'lucide-react';
import type React from 'react';
import type {
  OutboundDeliveryCourierEstimate,
  OutboundDeliveryCourierEstimateLine,
  OutboundDeliveryCourierOption,
  OutboundDeliveryShipment,
  OutboundDeliveryShippingEstimates,
} from '@/schemas/outbound-deliveries';
import { CourierLogo, courierAccountLabel, courierMoney, courierName } from '../CourierEstimate';
import { kgText } from '../outbound-delivery-packing';

interface CourierCardProps {
  courier: OutboundDeliveryCourierOption;
  estimate: OutboundDeliveryCourierEstimate | undefined;
  estimates: OutboundDeliveryShippingEstimates;
  isCheapest: boolean;
  booked: OutboundDeliveryShipment | null;
  isCancelling: boolean;
  readOnly: boolean;
  onBook: () => void;
  onCancel: () => void;
}

// What a freight line is charged for: one package, or all of them priced together
function lineLabel(line: OutboundDeliveryCourierEstimateLine): string {
  return line.sequence === null ? 'Freight, all packages' : `Freight, Package ${line.sequence}`;
}

// One of the site's couriers with what it would charge for the delivery's packages; Create Pickup opens the booking
export const CourierCard: React.FC<CourierCardProps> = ({
  courier,
  estimate,
  estimates,
  isCheapest,
  booked,
  isCancelling,
  readOnly,
  onBook,
  onCancel,
}) => {
  const fmt = useFormatters();
  const provider = courierName(courier.providerCode);
  const isEstimated = estimate?.status === 'ESTIMATED' && estimate.amount !== null;
  const isNotServiceable = estimate?.status === 'NOT_SERVICEABLE';
  const isBookedHere = booked?.accountId === courier.accountId;
  const bookedProvider = booked ? courierName(booked.providerCode) : null;
  const isCollected = !!booked && booked.status !== 'PICKUP_PENDING';
  const bookedCharge = isBookedHere ? (booked?.charge ?? null) : null;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <CourierLogo courier={courier} className="h-12 w-20" />
          <div className="flex flex-col gap-1.5">
            <CardTitle>{provider}</CardTitle>
            <CardDescription>{courierAccountLabel(courier)}</CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isCheapest && !booked && <Badge variant="success">Cheapest</Badge>}
          {isBookedHere && <Badge>Booked</Badge>}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-6">
        <div>
          <p className="text-muted-foreground text-sm">{bookedCharge ? 'Estimate at Booking' : 'Estimate'}</p>
          {bookedCharge ? (
            <p className="mt-1 font-semibold text-2xl tracking-tight">{fmt.currency(bookedCharge).primary}</p>
          ) : isEstimated ? (
            <>
              <p className="mt-1 font-semibold text-2xl tracking-tight">
                {fmt.currency(courierMoney(estimate.amount, estimate.currencyCode)).primary}
              </p>
              {estimate.taxAmount !== null && <p className="text-muted-foreground text-xs">incl. tax</p>}
            </>
          ) : isNotServiceable ? (
            <p className="mt-1 text-destructive-ink text-sm">Not serviceable to {estimates.deliveryPostalCode}</p>
          ) : !estimates.deliveryPostalCode ? (
            <p className="mt-1 text-muted-foreground text-sm">Add the shipment postal code to see an estimate</p>
          ) : (
            <p className="mt-1 text-muted-foreground text-sm">Estimate not available</p>
          )}
        </div>
        {estimate && (
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            <DetailField
              label="Charged Weight"
              type="string"
              value={`${kgText(fmt, estimate.chargedWeightGrams)} in ${pluralize('package', estimate.packageCount, true)}`}
            />
            <DetailField
              label="Priced"
              type="string"
              value={estimate.pricingBasis === 'PER_PACKAGE' ? 'Per package' : 'On total weight'}
            />
            <div className="col-span-2">
              <DetailField
                label="Booked As"
                type="string"
                value={
                  estimate.bookingKind === 'MULTI_PACKAGE' ? 'Multi-package, an AWB per package' : 'Single package'
                }
              />
            </div>
          </div>
        )}
        {isBookedHere && booked && (
          <DetailField
            label={booked.packages.length > 1 ? 'Master AWB' : 'AWB'}
            type="string"
            mono
            value={booked.awbNumber}
          />
        )}
        {estimate && isEstimated && estimate.lines.length > 0 && (
          <div className="overflow-hidden rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b">
                  <th className="px-3 py-2 text-left font-medium">Charge</th>
                  <th className="px-3 py-2 text-right font-medium">Weight</th>
                  <th className="px-3 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {estimate.lines.map((line) => (
                  <tr key={line.packageId ?? 'all'} className="border-b">
                    <td className="px-3 py-2">{lineLabel(line)}</td>
                    <td className="px-3 py-2 text-right font-mono">{kgText(fmt, line.chargedWeightGrams)}</td>
                    <td className="px-3 py-2 text-right">
                      <CurrencyCell value={courierMoney(line.amount, estimate.currencyCode)} />
                    </td>
                  </tr>
                ))}
                {estimate.taxAmount !== null && (
                  <tr className="border-b">
                    <td className="px-3 py-2">Tax</td>
                    <td className="px-3 py-2" />
                    <td className="px-3 py-2 text-right">
                      <CurrencyCell value={courierMoney(estimate.taxAmount, estimate.currencyCode)} />
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-muted/40 font-medium">
                <tr>
                  <td className="px-3 py-2.5">Total</td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5 text-right">
                    <CurrencyCell value={courierMoney(estimate.amount, estimate.currencyCode)} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground text-xs">
          {isNotServiceable ? (
            <span className="flex items-center gap-1">
              <CircleX className="size-3.5 text-destructive-ink" />
              {estimates.pickupPostalCode} to {estimates.deliveryPostalCode} not serviceable
            </span>
          ) : isEstimated ? (
            <>
              <span className="flex items-center gap-1">
                <CircleCheck className="size-3.5 text-success-ink" />
                Pickup {estimates.pickupPostalCode} serviceable
              </span>
              <span className="flex items-center gap-1">
                <CircleCheck className="size-3.5 text-success-ink" />
                Delivery {estimates.deliveryPostalCode} serviceable
              </span>
            </>
          ) : (
            estimates.pickupPostalCode &&
            estimates.deliveryPostalCode && (
              <span>
                Pickup {estimates.pickupPostalCode}, delivery {estimates.deliveryPostalCode}
              </span>
            )
          )}
          <span className="flex items-center gap-1">
            <CircleCheck className="size-3.5 text-success-ink" />
            {estimates.paymentMode === 'COD' ? 'COD' : 'Prepaid'}
          </span>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t pt-6">
          <span className="text-muted-foreground text-xs">Rates from {provider}</span>
          {isBookedHere ? (
            <Button
              variant="outline"
              className="text-destructive-ink"
              permission={SITE_OUTBOUND_DELIVERIES.pickup.cancel}
              disabled={isCollected || isCancelling}
              disabledTip={
                isCollected
                  ? `${bookedProvider} has picked up this outbound delivery. The pickup can no longer be cancelled.`
                  : undefined
              }
              isLoading={isCancelling}
              onClick={onCancel}
            >
              <CircleX className="size-4" /> Cancel Pickup
            </Button>
          ) : (
            <Button
              permission={SITE_OUTBOUND_DELIVERIES.pickup.book}
              disabled={!!booked || readOnly || !estimate?.bookable}
              disabledTip={
                isCollected
                  ? `${bookedProvider} has picked up this outbound delivery. It can no longer be booked with another courier.`
                  : booked
                    ? `Cancel the pickup with ${bookedProvider} to create one with this courier.`
                    : readOnly
                      ? 'The outbound delivery is not on this step.'
                      : estimate
                        ? (estimate.notBookableReason ?? undefined)
                        : `${provider} gave no answer for this outbound delivery.`
              }
              onClick={onBook}
            >
              <Truck className="size-4" /> Create Pickup
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
