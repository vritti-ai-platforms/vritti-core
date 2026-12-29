import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsISO31661Alpha2,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  IMPORT_DELIVERY_TERMS,
  type ImportConsignmentStatus,
  ImportConsignmentStatusValues,
  type ImportDeliveryTerms,
} from '../../import-consignment-values';

const SETTABLE_STATUSES = [
  ImportConsignmentStatusValues.PLANNED,
  ImportConsignmentStatusValues.IN_TRANSIT,
  ImportConsignmentStatusValues.AT_CUSTOMS,
];

export class UpdateImportConsignmentDto {
  @ApiProperty({
    enum: IMPORT_DELIVERY_TERMS,
    description: 'The Incoterm the goods were bought under, which says whether their price holds freight and insurance',
  })
  @IsIn(IMPORT_DELIVERY_TERMS)
  deliveryTerms: ImportDeliveryTerms;

  @Trim()
  @ApiPropertyOptional({ description: 'The place the terms name', example: 'Hamburg', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  deliveryTermsPlace?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description: 'Number of the bill of lading, air waybill or road consignment note',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  transportDocumentNumber?: string | null;

  @ApiProperty({ description: 'The day it is expected in the country (ISO date)', example: '2027-01-15' })
  @IsDateString()
  expectedArrivalDate: string;

  @Trim()
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class AddImportDeliveriesDto {
  @ApiProperty({ type: [String], description: 'Inbound deliveries to put on the consignment, whole' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  inboundDeliveryIds: string[];
}

export class CreateImportConsignmentDto extends UpdateImportConsignmentDto {
  @ApiProperty({ description: "One of the legal entity's sites", format: 'uuid' })
  @IsUUID('7')
  siteId: string;

  @ApiProperty({ type: [String], description: 'Inbound deliveries of the site it carries, whole' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  inboundDeliveryIds: string[];
}

export class SetImportConsignmentStatusDto {
  @ApiProperty({ enum: SETTABLE_STATUSES, description: 'Cleared follows from its customs declaration' })
  @IsIn(SETTABLE_STATUSES)
  status: Exclude<ImportConsignmentStatus, typeof ImportConsignmentStatusValues.CLEARED>;
}

export class UpdateImportLineDto {
  @Trim()
  @ApiPropertyOptional({
    description: 'Commodity code the goods are declared under',
    example: '84131190',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;

  @ApiPropertyOptional({
    description: 'Country the goods are from (ISO 3166-1 alpha-2)',
    example: 'DE',
    nullable: true,
  })
  @IsOptional()
  @IsISO31661Alpha2()
  originCountryCode?: string | null;
}
