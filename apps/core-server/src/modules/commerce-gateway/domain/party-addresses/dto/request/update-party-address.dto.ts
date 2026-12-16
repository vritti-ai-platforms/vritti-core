import { PartyFunctionAssignmentDto } from '@commerce/party-functions/dto/request/party-function-assignment.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, ValidateNested } from 'class-validator';

export class UpdatePartyAddressDto {
  @ApiPropertyOptional({ type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  @ApiPropertyOptional({
    type: [PartyFunctionAssignmentDto],
    description: 'Address functions assigned to this address',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PartyFunctionAssignmentDto)
  functions?: PartyFunctionAssignmentDto[];
}
