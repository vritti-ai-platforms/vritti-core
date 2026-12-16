import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { TransferSiteContextDto } from './transfer-site-context.dto';

export class ReverseStockTransferIssueDto {
  // The issue
  @IsUUID('7')
  issueId: string;

  // Why the stock is taken back: sent by mistake, wrong items
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;

  // The supplying site's tax context, as the gateway reads it
  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  supplyingSite: TransferSiteContextDto;
}
