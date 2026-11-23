import { IsUUID } from 'class-validator';

export class DirectReceiptOpenLinesQueryDto {
  @IsUUID('7')
  supplierId: string;
}
