import { IsUUID } from 'class-validator';

export class RemoveOfferingPropertyDto {
  @IsUUID('7')
  offeringId: string;

  @IsUUID('7')
  propertyId: string;
}
