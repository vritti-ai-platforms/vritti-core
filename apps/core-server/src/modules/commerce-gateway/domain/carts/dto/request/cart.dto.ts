import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class OpenCartDto {
  @ApiProperty({ description: 'The customer the cart is for' })
  @IsUUID('7')
  partyId: string;

  @ApiProperty({ description: 'The channel of the sales organization the cart buys through' })
  @IsUUID('7')
  distributionChannelId: string;
}

export class AddCartLineDto {
  @ApiProperty({ description: 'The product to add' })
  @IsUUID('7')
  offeringVariantId: string;

  @ApiProperty({ description: 'How many, 1–99', example: 1 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

export class UpdateCartLineDto {
  @ApiProperty({ description: 'The exact quantity to set, 1–99', example: 2 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}
