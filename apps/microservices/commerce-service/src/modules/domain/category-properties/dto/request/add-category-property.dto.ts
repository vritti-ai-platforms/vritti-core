import { IsUUID } from 'class-validator';

export class AddCategoryPropertyDto {
  @IsUUID('7')
  categoryId: string;

  @IsUUID('7')
  propertyId: string;
}
