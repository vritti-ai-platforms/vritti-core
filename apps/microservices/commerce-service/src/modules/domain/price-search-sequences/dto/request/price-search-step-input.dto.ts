import { ArrayUnique, IsArray, IsBoolean, IsIn } from 'class-validator';
import { type PriceKeyField, PriceKeyFieldValues } from '@/db/schema';

export class PriceSearchStepInputDto {
  @IsArray()
  @ArrayUnique()
  @IsIn(Object.values(PriceKeyFieldValues), { each: true })
  keyFields: PriceKeyField[];

  @IsBoolean()
  isExclusive: boolean;
}
