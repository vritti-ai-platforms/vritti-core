import { ApiProperty } from '@nestjs/swagger';

export const LegalEntityPartyOutcomeValues = {
  CREATED: 'CREATED',
  UPDATED: 'UPDATED',
  UNCHANGED: 'UNCHANGED',
} as const;
export type LegalEntityPartyOutcome =
  (typeof LegalEntityPartyOutcomeValues)[keyof typeof LegalEntityPartyOutcomeValues];

export class EnsureLegalEntityPartyResponseDto {
  @ApiProperty({ description: "The legal entity's party in commerce" })
  partyId: string;

  @ApiProperty({ enum: Object.values(LegalEntityPartyOutcomeValues), example: 'CREATED' })
  outcome: LegalEntityPartyOutcome;
}
