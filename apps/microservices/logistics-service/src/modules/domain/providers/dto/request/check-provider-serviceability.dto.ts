import { IsIn, IsNotEmpty, IsObject, IsString, MaxLength } from 'class-validator';
import { type ProviderAccountMode, ProviderAccountModeValues } from '../../provider-transport';

export class CheckProviderServiceabilityDto {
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
}
