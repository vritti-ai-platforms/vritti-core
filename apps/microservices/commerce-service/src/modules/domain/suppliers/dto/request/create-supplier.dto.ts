import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSupplierDto {
  @IsUUID('7')
  partyId: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @IsCode()
  code: string;

  @Trim({ nullify: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @IsBoolean()
  purchasingBlocked: boolean;

  @IsBoolean()
  postingBlocked: boolean;

  @IsBoolean()
  isActive: boolean;

  @IsBoolean()
  isCarrier: boolean;

  @IsBoolean()
  isCustomsAgent: boolean;

  @IsBoolean()
  isInsurer: boolean;
}
