import { Type } from 'class-transformer';
import { IsUUID, ValidateNested } from 'class-validator';
import { TransferSiteContextDto } from './transfer-site-context.dto';

export class RequestStockTransferDto {
  @IsUUID('7')
  id: string;

  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  supplyingSite: TransferSiteContextDto;

  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  receivingSite: TransferSiteContextDto;
}
