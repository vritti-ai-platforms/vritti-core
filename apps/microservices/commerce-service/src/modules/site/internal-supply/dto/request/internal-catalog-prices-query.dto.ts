import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  ValidateNested,
} from 'class-validator';

// What one unit of an item costs the receiving site from each of our sites that may supply it
export class InternalCatalogPricesQueryDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  uomId: string;

  // How much is to be ordered, in the unit: the price then also says what one unit costs at this quantity
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity?: number;

  // The day the price is read on; today when left out
  @IsOptional()
  @IsDateString()
  onDate?: string;

  @ValidateNested()
  @Type(() => SiteTaxContextDto)
  receivingSite: SiteTaxContextDto;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  supplyingSites: SiteTaxContextDto[];
}
