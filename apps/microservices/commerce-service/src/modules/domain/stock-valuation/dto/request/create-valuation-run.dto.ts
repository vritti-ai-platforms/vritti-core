import { IsEnum, IsUUID } from 'class-validator';
import { type ValuationRunMethod, ValuationRunMethodValues } from '@/db/schema';

export class CreateValuationRunDto {
  @IsUUID('7')
  siteId: string;

  @IsEnum(ValuationRunMethodValues)
  method: ValuationRunMethod;
}
