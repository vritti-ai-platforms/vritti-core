import { IsNotEmpty, IsUUID, ValidateIf } from 'class-validator';

export class OutboundDeliveryMaterialReturnDto {
  @IsUUID('7')
  @IsNotEmpty()
  materialId: string;

  // The storage location the material goes back to; null when it was wasted
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  restockLocationId: string | null;
}
