import {
  type LegalEntityPartyOutcome,
  LegalEntityPartyOutcomeValues,
} from '@commerce/legal-entity-parties/dto/response/ensure-legal-entity-party-response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class EnsuredLegalEntityPartyDto {
  @ApiProperty() legalEntityId: string;
  @ApiProperty({ example: 'Acme Retail' }) name: string;
  @ApiProperty({ description: "The legal entity's party in commerce" }) partyId: string;

  @ApiProperty({ enum: Object.values(LegalEntityPartyOutcomeValues), example: 'UNCHANGED' })
  outcome: LegalEntityPartyOutcome;
}

export class EnsureLegalEntityPartiesResponseDto {
  @ApiProperty({ type: [EnsuredLegalEntityPartyDto] })
  legalEntities: EnsuredLegalEntityPartyDto[];

  @ApiProperty({ description: 'Parties created by this run' }) created: number;
  @ApiProperty({ description: 'Parties whose name or country was brought in line' }) updated: number;
  @ApiProperty({ description: 'Parties already in line' }) unchanged: number;
}
