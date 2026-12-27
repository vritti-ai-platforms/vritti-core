import { IsBoolean, IsEnum } from 'class-validator';
import { type PriceControl, PriceControlValues } from '@/db/schema';

export class UpdateValuationSettingsDto {
  // The price control an item starts with when a site of the legal entity begins to carry it
  @IsEnum(PriceControlValues)
  defaultPriceControl: PriceControl;

  // Whether the legal entity reports its stock first in, first out
  @IsBoolean()
  reportsFifo: boolean;
}
