import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import type { OrderCourierEstimate, OrderDetail, ShipmentAddress } from '@/schemas/orders';
import { courierMoney } from '../CourierEstimate';
import { OrderAmount } from '../OrderAmount';
import { kgText } from '../order-packing';

interface ShipmentBookingSummaryProps {
  order: OrderDetail;
  estimate: OrderCourierEstimate;
  pickupAddress: ShipmentAddress;
}

// Shows what a booking carries whichever courier takes it: the packages, their weight, the payment, the estimate and
// the two addresses
export const ShipmentBookingSummary: React.FC<ShipmentBookingSummaryProps> = ({ order, estimate, pickupAddress }) => {
  const fmt = useFormatters();
  const isCod = order.paymentStatus === 'COD';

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
          value={
            isCod ? (
              <>
                COD, <OrderAmount minor={order.totalAmount} currencyCode={order.currencyCode} /> to collect
              </>
            ) : (
              'Prepaid'
            )
          }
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
          label={order.customerName ? `Deliver to ${order.customerName}` : 'Deliver to'}
          type="address"
          value={order.shipmentAddress}
        />
      </div>
    </>
  );
};
