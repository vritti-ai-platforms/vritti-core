import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdatePriceElementDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsUUID('7')
  priceSearchSequenceId?: string;
}
