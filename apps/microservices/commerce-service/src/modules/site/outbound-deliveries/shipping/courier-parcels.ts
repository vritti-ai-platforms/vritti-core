import type { OrderShippingPackageDto } from '@domain/delivery-packages/dto/entity/delivery-shipping-packing.dto';
import { type Order, OrderPaymentStatusValues } from '@/db/schema';
import type { OutboundDeliveryShipmentDto } from './dto/entity/outbound-delivery-shipment.dto';
import type { LogisticsCourierAccount } from './dto/entity/outbound-delivery-shipping.dto';

export const ShipmentPaymentModeValues = { COD: 'COD', PREPAID: 'PREPAID' } as const;
export type ShipmentPaymentMode = (typeof ShipmentPaymentModeValues)[keyof typeof ShipmentPaymentModeValues];

export interface EstimateRoute {
  pickupPostalCode: string;
  deliveryPostalCode: string;
  paymentMode: ShipmentPaymentMode;
}

export const OUTBOUND_DELIVERY_REFERENCE_TYPE = 'outbound-delivery';

const SHIPMENT_CANCELLED = 'CANCELLED';

const MULTI_PACKAGE_COD_PROVIDERS = ['delhivery'];

const MULTI_PACKAGE_NOT_ENABLED = 'Multi-package booking is not enabled for this courier yet.';
const MULTI_PACKAGE_PREPAID_ONLY = 'Multi-package booking with this courier takes prepaid orders only for now.';

// Returns COD for a sale paid in cash at the door, PREPAID for any other and for stock to one of our sites
export function paymentModeOf(order: Pick<Order, 'paymentStatus'> | null): ShipmentPaymentMode {
  return order !== null && order.paymentStatus === OrderPaymentStatusValues.COD
    ? ShipmentPaymentModeValues.COD
    : ShipmentPaymentModeValues.PREPAID;
}

// Returns a postal code trimmed, or null when there is none; its format is the courier's to check
export function postalCodeOf(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

// Returns the greater of a package's weight and its volumetric weight (L × W × H in cm over the divisor, in kg)
export function chargedWeightOf(parcel: OrderShippingPackageDto, divisor: number): number {
  const { lengthCm, widthCm, heightCm } = parcel;
  const volumetricGrams =
    lengthCm && widthCm && heightCm ? Math.ceil(((lengthCm * widthCm * heightCm) / divisor) * 1000) : 0;
  return Math.max(parcel.weightGrams, volumetricGrams);
}

// Returns why a delivery of several packages cannot be booked on an account, or null when it can
export function multiPackageRefusal(account: LogisticsCourierAccount, isCod: boolean): string | null {
  if (!account.multiPackageEnabled) return MULTI_PACKAGE_NOT_ENABLED;
  if (isCod && !MULTI_PACKAGE_COD_PROVIDERS.includes(account.providerCode)) return MULTI_PACKAGE_PREPAID_ONLY;
  return null;
}

// Returns the delivery's booking that still stands, the newest shipment not called off; none when every one was
export function currentShipmentOf<T extends Pick<OutboundDeliveryShipmentDto, 'status'>>(
  shipments: T[],
): T | undefined {
  return shipments.find((shipment) => shipment.status !== SHIPMENT_CANCELLED);
}
