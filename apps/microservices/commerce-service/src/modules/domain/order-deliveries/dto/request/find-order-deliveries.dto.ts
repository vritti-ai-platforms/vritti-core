import { IsUUID } from 'class-validator';

export class FindOrderDeliveriesDto {
  @IsUUID('7')
  orderId: string;
}
