import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

// A delivery address typed by staff for an order they place. City, state and pincode are what a courier needs, so
// they are taken whenever known; only line1 is required, as on a saved customer address
export class OrderAddressInputDto {
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  line1: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  line2?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  state?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Pincode must be 6 digits' })
  pincode?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string | null;
}
