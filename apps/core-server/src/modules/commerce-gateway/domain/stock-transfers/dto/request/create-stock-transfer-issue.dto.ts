import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class StockTransferIssuePickDto {
  @ApiProperty({ description: 'A stock record (batch at a location) of the supplying site' })
  @IsUUID('7')
  quantId: string;

  @ApiProperty({ description: "Quantity taken from it, in the item's stock unit", example: 5 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  stockQty: number;
}

export class StockTransferIssueLineDto {
  @ApiProperty({ description: 'The transfer item issued' })
  @IsUUID('7')
  transferItemId: string;

  @ApiProperty({ type: [StockTransferIssuePickDto], description: 'The batches it is issued from' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferIssuePickDto)
  picks: StockTransferIssuePickDto[];
}

export class StockTransferEWayBillDto {
  @ApiProperty({ description: 'E-way bill number', maxLength: 20, example: '341012345678' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  number: string;

  @ApiProperty({ description: 'Date generated (YYYY-MM-DD)', example: '2026-12-15' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date: string;

  @ApiPropertyOptional({ description: 'Valid until (YYYY-MM-DD)', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'validUntil must be YYYY-MM-DD' })
  validUntil?: string | null;

  @ApiPropertyOptional({ description: 'Vehicle number', maxLength: 20, nullable: true, example: 'TS09EA1234' })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  vehicleNumber?: string | null;

  @ApiPropertyOptional({ description: 'Transporter name', maxLength: 255, nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  transporterName?: string | null;

  @ApiPropertyOptional({ description: 'Transporter ID (GSTIN or enrolment ID)', maxLength: 20, nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  transporterId?: string | null;

  @ApiPropertyOptional({ description: 'Approximate distance in km', nullable: true, example: 140 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  distanceKm?: number | null;
}

export class CreateStockTransferIssueDto {
  @ApiPropertyOptional({ description: 'Issue date (YYYY-MM-DD); today at the supplying site when left out' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'issueDate must be YYYY-MM-DD' })
  issueDate?: string | null;

  @ApiProperty({ type: [StockTransferIssueLineDto], description: 'The items issued and the batches each comes from' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferIssueLineDto)
  lines: StockTransferIssueLineDto[];

  @ApiPropertyOptional({
    type: StockTransferEWayBillDto,
    description: "Required once the consignment's value reaches the sending state's threshold",
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => StockTransferEWayBillDto)
  eWayBill?: StockTransferEWayBillDto | null;
}
