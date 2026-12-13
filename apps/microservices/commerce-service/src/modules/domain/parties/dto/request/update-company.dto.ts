import { IsUUID } from 'class-validator';
import { UpdateCompanyFieldsDto } from './update-company-fields.dto';

export class UpdateCompanyDto extends UpdateCompanyFieldsDto {
  @IsUUID('7')
  id: string;
}
