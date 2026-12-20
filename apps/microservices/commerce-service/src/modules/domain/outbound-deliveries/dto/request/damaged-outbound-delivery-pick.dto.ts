import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

// One pick that does not go out with the order because its stock is damaged, written off instead of freed
export class DamagedOutboundDeliveryPickDto {
  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;

  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(500)
  note?: string;
}
