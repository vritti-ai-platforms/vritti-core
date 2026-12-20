import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ChangeDeliveryAllocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;

  // The quant to pick from instead
  @IsUUID('7')
  @IsNotEmpty()
  quantId: string;

  // The unit to pick instead, for an item tracked by serial number
  @IsOptional()
  @IsUUID('7')
  serialId?: string;

  // True when the stock picked before is damaged: it is written off rather than freed
  @IsOptional()
  @IsBoolean()
  damaged?: boolean;

  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(500)
  note?: string;
}
