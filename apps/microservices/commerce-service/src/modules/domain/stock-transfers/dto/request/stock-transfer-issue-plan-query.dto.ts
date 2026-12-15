import { Type } from 'class-transformer';
import { IsUUID, ValidateNested } from 'class-validator';
import { TransferSiteContextDto } from './transfer-site-context.dto';

export class StockTransferIssuePlanQueryDto {
  // The transfer
  @IsUUID('7')
  id: string;

  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  supplyingSite: TransferSiteContextDto;
}
