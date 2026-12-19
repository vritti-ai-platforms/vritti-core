import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateInternalSupplierDto {
  @IsUUID('7')
  siteId: string;

  @IsString()
  @MaxLength(100)
  @IsCode()
  siteCode: string;

  @IsUUID('7')
  legalEntityId: string;

  @IsUUID('7')
  partyId: string;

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
}
