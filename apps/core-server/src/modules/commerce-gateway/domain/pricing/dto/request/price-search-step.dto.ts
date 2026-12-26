import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsBoolean, IsIn } from 'class-validator';

export const PRICE_KEY_FIELDS = [
  'CUSTOMER',
  'SITE',
  'PRICE_LIST',
  'ITEM',
  'CATEGORY',
  'ITEM_TAX_CLASS',
  'DEPARTURE_COUNTRY',
  'DEPARTURE_REGION',
  'DESTINATION_COUNTRY',
  'DESTINATION_REGION',
] as const;

export class PriceSearchStepDto {
  @ApiProperty({
    enum: PRICE_KEY_FIELDS,
    isArray: true,
    description:
      'The fields a price record must be keyed by to be found at this step, all of them matching the buyer and the line; none looks for a record that is for everyone and everything',
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(PRICE_KEY_FIELDS, { each: true })
  keyFields: (typeof PRICE_KEY_FIELDS)[number][];

  @ApiProperty({
    description:
      'True ends the search when this step finds a record; false also searches the later steps, and every record found applies',
  })
  @IsBoolean()
  isExclusive: boolean;
}
