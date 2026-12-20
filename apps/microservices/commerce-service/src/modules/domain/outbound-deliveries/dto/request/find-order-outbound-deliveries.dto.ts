import { IsUUID } from 'class-validator';

export class FindOrderOutboundDeliveriesDto {
  @IsUUID('7')
  orderId: string;
}
