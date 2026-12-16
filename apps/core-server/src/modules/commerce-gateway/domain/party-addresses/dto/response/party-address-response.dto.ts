import { PartyFunctionResponseDto } from '@commerce/party-functions/dto/response/party-function-response.dto';
import { ApiProperty } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';

export class PartyAddressResponseDto {
  @ApiProperty({ description: 'Address ID' })
  id: string;

  @ApiProperty({ description: 'The party ID the address belongs to' })
  partyId: string;

  @ApiProperty({ type: AddressDto })
  address: AddressDto;

  @ApiProperty({ description: 'Whether the address is active' })
  isActive: boolean;

  @ApiProperty({ type: [PartyFunctionResponseDto], description: 'Address functions assigned to this address' })
  functions: PartyFunctionResponseDto[];

  @ApiProperty({
    description:
      "How many purchasing organizations' supplier terms pick this as their order address; always 0 for a person's address",
  })
  orderingPurchasingOrgCount: number;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
