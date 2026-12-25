import { IsIn } from 'class-validator';
import { type PriceSearchWhat, PriceSearchWhatValues, type PriceSearchWho, PriceSearchWhoValues } from '@/db/schema';

export class PriceSearchStepInputDto {
  @IsIn(Object.values(PriceSearchWhoValues))
  who: PriceSearchWho;

  @IsIn(Object.values(PriceSearchWhatValues))
  what: PriceSearchWhat;
}
