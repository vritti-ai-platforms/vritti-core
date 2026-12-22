import { IsUUID } from 'class-validator';

export class PurchaseRefDto {
  @IsUUID('7')
  id: string;
}
