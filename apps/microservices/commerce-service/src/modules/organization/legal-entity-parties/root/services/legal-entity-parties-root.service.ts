import { PartiesDomainRepository } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { Injectable } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LegalEntityPartiesService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly partiesRepository: PartiesDomainRepository,
    private readonly bankAccountsService: PartyBankAccountsDomainService,
  ) {}

  // Removes the party of a legal entity core is removing, refused while a payout still pays into its bank accounts
  async delete(legalEntityId: string): Promise<SuccessResponseDto> {
    const party = await this.partiesRepository.findByLegalEntityId(legalEntityId);
    if (party) {
      const holds = await this.bankAccountsService.countPayoutHolds(party.id);
      const blocking = [
        holds.payoutAccounts > 0 ? pluralize('payout account', holds.payoutAccounts, true) : null,
        holds.payoutChannels > 0 ? pluralize('payout channel bank account', holds.payoutChannels, true) : null,
      ].filter((item): item is string => item !== null);
      if (blocking.length > 0) {
        throw new ConflictException({
          label: 'Cannot Delete',
          detail: `This legal entity has ${listInWords(blocking)}. Remove them before deleting.`,
        });
      }
    }
    return this.partiesService.deleteLegalEntityParty(legalEntityId);
  }
}

// Joins items as "a", "a and b" or "a, b and c"
function listInWords(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
