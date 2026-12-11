import { IsBoolean } from 'class-validator';
import { SiteItemRefDto } from './site-item-ref.dto';

export class SetSourcingRulesRequiredDto extends SiteItemRefDto {
  @IsBoolean()
  required: boolean;
}
