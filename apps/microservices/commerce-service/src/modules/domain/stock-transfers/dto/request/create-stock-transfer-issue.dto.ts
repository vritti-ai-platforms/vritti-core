import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TransferSiteContextDto } from './transfer-site-context.dto';

export class StockTransferIssuePickDto {
  @IsUUID('7')
  quantId: string;

  // In the item's stock unit
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  stockQty: number;
}

export class StockTransferIssueLineDto {
  @IsUUID('7')
  transferItemId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferIssuePickDto)
  picks: StockTransferIssuePickDto[];
}

export class StockTransferTransportDocumentDto {
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  number: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'validUntil must be YYYY-MM-DD' })
  validUntil?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  vehicleNumber?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  transporterName?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  transporterId?: string | null;

  @IsOptional()
  @IsInt()
  @IsPositive()
  distanceKm?: number | null;
}

export class CreateStockTransferIssueDto {
  // The transfer
  @IsUUID('7')
  id: string;

  // Today at the supplying site when left out
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'issueDate must be YYYY-MM-DD' })
  issueDate?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferIssueLineDto)
  lines: StockTransferIssueLineDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => StockTransferTransportDocumentDto)
  transportDocument?: StockTransferTransportDocumentDto | null;

  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  supplyingSite: TransferSiteContextDto;

  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  receivingSite: TransferSiteContextDto;
}
