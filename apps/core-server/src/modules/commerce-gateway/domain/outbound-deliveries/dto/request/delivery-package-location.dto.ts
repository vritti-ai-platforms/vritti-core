import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class DeliveryPackageLocationDto {
  @ApiProperty({ description: 'A package of the order' })
  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @ApiProperty({ description: 'The shipping location the package waits in for its courier' })
  @IsUUID('7')
  @IsNotEmpty()
  shippingLocationId: string;
}
