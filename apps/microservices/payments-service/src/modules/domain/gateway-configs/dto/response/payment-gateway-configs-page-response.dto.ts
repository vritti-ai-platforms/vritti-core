import type { PaymentGatewayConfigDto } from '../entity/payment-gateway-config.dto';

export class PaymentGatewayConfigsPageResponseDto {
  result: PaymentGatewayConfigDto[];
  count: number;
}
