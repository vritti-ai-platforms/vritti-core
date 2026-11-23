import { CreateDirectReceiptDto } from '@domain/purchases/dto/request/create-direct-receipt.dto';
import { IsUUID } from 'class-validator';

export class LeCreateDirectReceiptDto extends CreateDirectReceiptDto {
  @IsUUID('7')
  siteId: string;
}
