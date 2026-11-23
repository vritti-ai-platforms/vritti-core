import { DirectReceiptOpenLinesQueryDto } from '@domain/purchases/dto/request/direct-receipt-open-lines-query.dto';
import { IsUUID } from 'class-validator';

export class LeDirectReceiptOpenLinesQueryDto extends DirectReceiptOpenLinesQueryDto {
  @IsUUID('7')
  siteId: string;
}
