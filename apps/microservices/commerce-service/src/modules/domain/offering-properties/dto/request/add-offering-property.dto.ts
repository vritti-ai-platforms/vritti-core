import { IsUUID } from 'class-validator';

export class AddOfferingPropertyDto {
  @IsUUID('7')
  offeringId: string;

  @IsUUID('7')
  propertyId: string;
}
