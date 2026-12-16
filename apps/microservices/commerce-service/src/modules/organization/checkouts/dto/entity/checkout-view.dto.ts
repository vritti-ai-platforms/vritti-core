import type { CheckoutStatusDto } from '@domain/checkouts/dto/entity/checkout.dto';
import type { PaymentIntentDto } from '@/common/clients/payments.types';

export const CheckoutDeliveryStatusValues = {
  DELIVERABLE: 'DELIVERABLE',
  NOT_DELIVERABLE: 'NOT_DELIVERABLE',
  UNKNOWN: 'UNKNOWN',
} as const;
export type CheckoutDeliveryStatus = (typeof CheckoutDeliveryStatusValues)[keyof typeof CheckoutDeliveryStatusValues];

export class CheckoutDeliveryDto {
  postalCode: string | null;
  deliveryStatus: CheckoutDeliveryStatus;
}

export class CheckoutViewDto {
  checkout: CheckoutStatusDto;
  paymentIntent: PaymentIntentDto | null;
  delivery: CheckoutDeliveryDto;

  // Shapes a checkout with the payment opened for it and whether its stores deliver to its address
  static from(
    checkout: CheckoutStatusDto,
    paymentIntent: PaymentIntentDto | null,
    delivery: CheckoutDeliveryDto,
  ): CheckoutViewDto {
    const dto = new CheckoutViewDto();
    dto.checkout = checkout;
    dto.paymentIntent = paymentIntent;
    dto.delivery = delivery;
    return dto;
  }
}
