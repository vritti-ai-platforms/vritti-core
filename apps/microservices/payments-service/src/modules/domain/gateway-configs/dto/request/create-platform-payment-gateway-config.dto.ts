import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CreatePaymentGatewayConfigDto } from './create-payment-gateway-config.dto';

export class CreatePlatformPaymentGatewayConfigDto extends CreatePaymentGatewayConfigDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  platformFeeBps?: number;
}
