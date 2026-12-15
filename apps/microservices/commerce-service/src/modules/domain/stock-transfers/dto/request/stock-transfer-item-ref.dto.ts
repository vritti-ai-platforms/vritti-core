import { IsUUID } from 'class-validator';

export class StockTransferItemRefDto {
  // The transfer
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  itemId: string;
}
