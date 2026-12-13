import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsOptional, IsString, IsUUID, ValidateIf } from 'class-validator';
import { STAFF_ORDER_TYPES, type StaffOrderTypeValue } from '../../order-statuses';

export class CreateOrderDto {
  @ApiProperty({ description: 'Delivered to the customer, or picked up at the store', enum: STAFF_ORDER_TYPES })
  @IsIn(STAFF_ORDER_TYPES)
  type: StaffOrderTypeValue;

  @ApiProperty({ description: "The customer's person party; the order keeps their display name", format: 'uuid' })
  @IsUUID('7')
  partyId: string;

  @ApiProperty({
    description: "One of the customer's active phones; the order keeps its number",
    format: 'uuid',
  })
  @IsUUID('7')
  partyCommunicationId: string;

  @ApiPropertyOptional({
    description:
      "One of the customer's active addresses, with a 6-digit pincode; required for a DELIVERY order, refused for a TAKEAWAY (pickup) order. The order keeps the address as it is now",
    format: 'uuid',
  })
  @ValidateIf((dto: CreateOrderDto) => dto.type === 'DELIVERY' || dto.partyAddressId !== undefined)
  @IsUUID('7')
  partyAddressId?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Order notes', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}
