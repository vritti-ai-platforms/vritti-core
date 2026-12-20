import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class MoveDeliveryPackageDto {
  @ApiProperty({ description: 'The shipping location the package moves to, to wait for its courier' })
  @IsUUID('7')
  @IsNotEmpty()
  shippingLocationId: string;
}
