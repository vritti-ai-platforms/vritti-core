import type { DeliveryStatusValue } from '@/modules/logistics-gateway/delivery-check/dto/response/delivery-check-response.dto';
import type { PaymentIntentResponseDto, PaymentMoneyResponseDto } from './payment-intent-response.dto';

export type CheckoutStatusValue = 'OPEN' | 'PAID' | 'CONVERTED' | 'EXPIRED' | 'CANCELLED';

export interface CheckoutStoreShareResponseDto {
  siteId: string;
  legalEntityId: string;
  subtotalMinor: string;
}

export interface CheckoutStoreOrderResponseDto {
  siteId: string;
  orderId: string;
  orderNumber: string;
  paymentIntentId: string | null;
}

export interface CheckoutStatusResponseDto {
  checkoutId: string;
  status: CheckoutStatusValue;
  currencyCode: string;
  total: PaymentMoneyResponseDto;
  totalMinor: string;
  expiresAt: string;
  paidAt: string | null;
  customer: { name: string | null; phone: string | null; email: string | null };
  partyAddressId: string | null;
  sites: CheckoutStoreShareResponseDto[];
  orders: CheckoutStoreOrderResponseDto[];
}

export interface CheckoutViewResponseDto {
  checkout: CheckoutStatusResponseDto;
  paymentIntent: PaymentIntentResponseDto | null;
  delivery: { postalCode: string | null; deliveryStatus: DeliveryStatusValue };
}
