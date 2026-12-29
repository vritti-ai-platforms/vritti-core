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
  type ImportConsignmentStatus,
  ImportConsignmentStatusValues,
  type ImportDeliveryTerms,
  ImportDeliveryTermsValues,
} from '@/db/schema';

export class ImportConsignmentFieldsDto {
  @IsIn(Object.values(ImportDeliveryTermsValues))
  deliveryTerms: ImportDeliveryTerms;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  deliveryTermsPlace?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  transportDocumentNumber?: string | null;

  @IsDateString()
  expectedArrivalDate: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class CreateImportConsignmentDto extends ImportConsignmentFieldsDto {
  @IsUUID('7')
  siteId: string;

  // The country the goods are imported into: the site's
  @IsISO31661Alpha2()
  countryCode: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  inboundDeliveryIds: string[];
}

export class UpdateImportConsignmentDto extends ImportConsignmentFieldsDto {
  @IsUUID('7')
  id: string;
}

export class SetImportConsignmentStatusDto {
  @IsUUID('7')
  id: string;

  // Cleared follows from its customs declaration
  @IsIn([
    ImportConsignmentStatusValues.PLANNED,
    ImportConsignmentStatusValues.IN_TRANSIT,
    ImportConsignmentStatusValues.AT_CUSTOMS,
  ])
  status: Exclude<ImportConsignmentStatus, typeof ImportConsignmentStatusValues.CLEARED>;
}

export class AddImportDeliveriesDto {
  @IsUUID('7')
  consignmentId: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  inboundDeliveryIds: string[];
}

export class RemoveImportDeliveryDto {
  @IsUUID('7')
  consignmentId: string;

  @IsUUID('7')
  inboundDeliveryId: string;
}

export class UpdateImportLineDto {
  @IsUUID('7')
  consignmentId: string;

  @IsUUID('7')
  id: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;

  @IsOptional()
  @IsISO31661Alpha2()
  originCountryCode?: string | null;
}
