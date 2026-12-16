import { IsIn, IsInt, IsNotEmpty, IsObject, IsString, Max, MaxLength, Min } from 'class-validator';
import { type ShipmentPaymentMode, ShipmentPaymentModeValues } from '@/db/schema';
import { type ProviderAccountMode, ProviderAccountModeValues } from '../../provider-transport';

export class EstimateProviderChargeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  providerCode: string;

  // The provider's test system or its live one; each has hosts and credentials of its own
  @IsIn(ProviderAccountModeValues)
  mode: ProviderAccountMode;

  // Decrypted by core for this one call — the shape is owned by the transport, never stored here
  @IsObject()
  credentials: Record<string, string>;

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
