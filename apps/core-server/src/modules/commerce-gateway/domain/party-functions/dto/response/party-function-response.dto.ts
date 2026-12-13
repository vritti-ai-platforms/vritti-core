import { ApiProperty } from '@nestjs/swagger';
import { PARTY_FUNCTION_TYPES, type PartyFunctionType } from '../request/party-function-assignment.dto';

export class PartyFunctionResponseDto {
  @ApiProperty({
    description:
      'Party function: ACCOUNTS, LOGISTICS or ESCALATION for a contact; REGISTERED, BILLING or SHIPPING for an address',
    enum: PARTY_FUNCTION_TYPES,
  })
  function: PartyFunctionType;

  @ApiProperty({ description: 'Whether this record is the primary target for the function' })
  isPrimary: boolean;
}
