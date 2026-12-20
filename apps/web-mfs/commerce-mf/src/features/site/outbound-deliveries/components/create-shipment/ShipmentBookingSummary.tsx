import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import type {
  OutboundDeliveryCourierEstimate,
  OutboundDeliveryDetail,
  ShipmentAddress,
} from '@/schemas/outbound-deliveries';
import { courierMoney } from '../CourierEstimate';
import { kgText } from '../outbound-delivery-packing';

interface ShipmentBookingSummaryProps {
  delivery: OutboundDeliveryDetail;
  estimate: OutboundDeliveryCourierEstimate;
  pickupAddress: ShipmentAddress;
}

// Shows what a booking carries whichever courier takes it: the packages, their weight, the payment, the estimate and
// the two addresses
export const ShipmentBookingSummary: React.FC<ShipmentBookingSummaryProps> = ({
  delivery,
  estimate,
  pickupAddress,
}) => {
  const fmt = useFormatters();
  // What the courier collects: the order's total, on a sale paid on delivery
  const codTotal = delivery.sale && delivery.sale.paymentStatus === 'COD' ? delivery.sale.total : null;

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <DetailField
          label="Packages"
          type="string"
          value={`${fmt.number(estimate.packageCount).primary}, ${
            estimate.bookingKind === 'MULTI_PACKAGE' ? 'multi-package shipment' : 'single package'
          }`}
        />
        <DetailField label="Charged Weight" type="string" value={kgText(fmt, estimate.chargedWeightGrams)} />
        <DetailField
          label="Payment"
          type="string"
          value={codTotal ? `COD, ${fmt.currency(codTotal).primary} to collect` : 'Prepaid'}
        />
        <DetailField
          label="Estimate"
          type="currency"
          value={courierMoney(estimate.status === 'ESTIMATED' ? estimate.amount : null, estimate.currencyCode)}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <DetailField label={`Pickup from ${pickupAddress.name}`} type="address" value={pickupAddress.address} />
        <DetailField
          label={delivery.shipToName ? `Deliver to ${delivery.shipToName}` : 'Deliver to'}
          type="address"
          value={delivery.shipToAddress}
        />
      </div>
    </>
  );
};
