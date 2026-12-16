import type { OrderShippingPackageDto } from '@domain/order-packages/dto/entity/order-shipping-packing.dto';

export type LogisticsEstimate = {
  serviceable: boolean;
  unserviceable?: 'PICKUP' | 'DELIVERY' | null;
  amount: number | null;
  taxAmount: number | null;
  currency: string;
};

export type OrderCourierEstimateLineDto = {
  packageId: string | null;
  sequence: number | null;
  chargedWeightGrams: number;
  amount: number | null;
};

export type OrderCourierEstimateDto = {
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
  lines: OrderCourierEstimateLineDto[];
};

export type OrderShippingEstimatesDto = {
  pickupPostalCode: string | null;
  deliveryPostalCode: string | null;
  paymentMode: string;
  packages: OrderShippingPackageDto[];
  unsealedCount: number;
  estimates: OrderCourierEstimateDto[];
};
