import { IsBoolean, IsUUID } from 'class-validator';

export class SetOfferingPropertyVariantDto {
  @IsUUID('7')
  offeringId: string;

  @IsUUID('7')
  propertyId: string;

  @IsBoolean()
  isVariant: boolean;
}
