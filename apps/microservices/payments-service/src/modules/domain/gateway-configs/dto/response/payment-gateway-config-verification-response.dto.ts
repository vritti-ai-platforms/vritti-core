export class PaymentGatewayConfigVerificationDto {
  verifiedAt: string;
  gatewayAccountId: string;
}

export class PaymentGatewayConfigVerificationResponseDto {
  success: boolean;
  message: string;
  data: PaymentGatewayConfigVerificationDto;
}
