import type { OrderShippingPackageDto } from '@domain/delivery-packages/dto/entity/delivery-shipping-packing.dto';

export type LogisticsEstimate = {
  serviceable: boolean;
  unserviceable?: 'PICKUP' | 'DELIVERY' | null;
  amount: number | null;
  taxAmount: number | null;
  currency: string;
};

export type OutboundDeliveryCourierEstimateLineDto = {
  packageId: string | null;
  sequence: number | null;
  chargedWeightGrams: number;
  amount: number | null;
};

export type OutboundDeliveryCourierEstimateDto = {
  accountId: string;
  status: string;
  amount: number | null;
  taxAmount: number | null;
  currencyCode: string;
  pricingBasis: string;
  volumetricDivisor: number;
  packageCount: number;
  chargedWeightGrams: number;
  bookingKind: string;
  bookable: boolean;
  notBookableReason: string | null;
  lines: OutboundDeliveryCourierEstimateLineDto[];
};

export type OutboundDeliveryShippingEstimatesDto = {
  pickupPostalCode: string | null;
  deliveryPostalCode: string | null;
  paymentMode: string;
  packages: OrderShippingPackageDto[];
  unsealedCount: number;
  estimates: OutboundDeliveryCourierEstimateDto[];
};
