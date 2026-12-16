import { IsIn, IsInt, IsNotEmpty, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { type ShipmentPaymentMode, ShipmentPaymentModeValues } from '@/db/schema';

export class EstimateProviderChargeDto {
  @IsUUID()
  accountId: string;

  @IsNotEmpty()
  @MaxLength(20)
  pickupPostalCode: string;

  @IsNotEmpty()
  @MaxLength(20)
  deliveryPostalCode: string;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  weightGrams: number;

  @IsIn(Object.values(ShipmentPaymentModeValues))
  paymentMode: ShipmentPaymentMode;
}
