import { STAFF_ORDER_TYPES, type StaffOrderType } from '@domain/orders/dto/request/create-order.dto';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateOrderDto {
  @IsIn(STAFF_ORDER_TYPES)
  type: StaffOrderType;

  @IsUUID('7')
  partyId: string;

  @IsUUID('7')
  partyCommunicationId: string;

  // Required for a delivery order, refused for a pickup
  @IsOptional()
  @IsUUID('7')
  partyAddressId?: string;

  @Trim()
  @IsOptional()
  @IsString()
  notes?: string | null;
}
