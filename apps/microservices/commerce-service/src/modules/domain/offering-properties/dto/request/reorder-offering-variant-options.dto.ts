import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class ReorderOfferingVariantOptionsDto {
  @IsUUID('7')
  offeringId: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  propertyIds: string[];
}
