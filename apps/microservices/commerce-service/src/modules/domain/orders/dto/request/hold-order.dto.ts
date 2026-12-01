import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class HoldOrderDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  // Why the order is paused, for whoever lifts the hold
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
