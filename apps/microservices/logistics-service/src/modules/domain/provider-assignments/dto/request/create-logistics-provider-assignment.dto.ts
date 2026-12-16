import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateLogisticsProviderAssignmentDto {
  @IsOptional()
  @IsUUID()
  legalEntityId?: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  providerCode: string;

  @IsOptional()
  @IsUUID()
  logisticsProviderAccountId?: string | null;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}
