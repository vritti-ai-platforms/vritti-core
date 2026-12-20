import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNumber, IsOptional, IsPositive, IsString, IsUUID, MaxLength } from 'class-validator';

export class VerifyDeliveryAllocationDto {
  @ApiPropertyOptional({
    description: 'The serial number, lot number or SKU read off the picked stock. Given when the pick is not named',
    example: 'SN0002',
  })
  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(100)
  code?: string;

  @ApiPropertyOptional({
    description: 'The pick to mark verified without a code. Refused for a unit tracked by serial number',
  })
  @IsOptional()
  @IsUUID('7')
  allocationId?: string;

  @ApiPropertyOptional({
    description:
      'The open package to pack the verified stock into. Left out, the pick is verified whole without a package, as before packages',
  })
  @IsOptional()
  @IsUUID('7')
  packageId?: string;

  @ApiPropertyOptional({
    description:
      'With a package: how much to pack, in the item’s stock unit, up to what is still unpacked. Left out, one line unit’s worth is packed (one for a serial-tracked unit)',
    example: 1,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity?: number;
}
