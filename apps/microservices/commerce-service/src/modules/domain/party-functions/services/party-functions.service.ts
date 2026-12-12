import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { type PartyFunctionType, PartyFunctionTypeValues } from '@/db/schema';
import type { PartyFunctionAssignmentInput } from '../dto/request/party-function-assignment-input.dto';
import { PartyFunctionsDomainRepository } from '../repositories/party-functions.repository';

export interface SyncEntityFunctionsInput {
  partyId: string;
  target: { addressId?: string; relationshipId?: string };
  functions: PartyFunctionAssignmentInput[];
}

const ADDRESS_FUNCTIONS = new Set<PartyFunctionType>([
  PartyFunctionTypeValues.REGISTERED,
  PartyFunctionTypeValues.BILLING,
  PartyFunctionTypeValues.SHIPPING,
]);

const CONTACT_FUNCTIONS = new Set<PartyFunctionType>([
  PartyFunctionTypeValues.ACCOUNTS,
  PartyFunctionTypeValues.LOGISTICS,
  PartyFunctionTypeValues.ESCALATION,
]);

@Injectable()
export class PartyFunctionsDomainService {
  private readonly logger = new Logger(PartyFunctionsDomainService.name);

  constructor(private readonly repository: PartyFunctionsDomainRepository) {}

  // Upserts the function rows of one address or relationship: inserts new, deletes removed, and applies
  // single-primary-per-function via clear-then-set
  async syncEntityFunctions(input: SyncEntityFunctionsInput): Promise<void> {
    const { partyId, target, functions } = input;
    const { addressId, relationshipId } = target;
    if (Boolean(addressId) === Boolean(relationshipId)) {
      throw new BadRequestException({
        label: 'Invalid Target',
        detail: 'A function assignment must target exactly one address or relationship.',
      });
    }

    const kind = addressId ? 'address' : 'contact';
    const allowed = addressId ? ADDRESS_FUNCTIONS : CONTACT_FUNCTIONS;
    for (const assignment of functions) {
      if (!allowed.has(assignment.function)) {
        throw new BadRequestException({
          label: 'Invalid Function',
          detail: `"${assignment.function}" cannot be assigned to a ${kind}.`,
          errors: [{ field: 'function', message: 'Function not valid for this target' }],
        });
      }
    }

    const existing = addressId
      ? await this.repository.findByAddress(addressId)
      : await this.repository.findByRelationship(relationshipId as string);
    const desired = new Set(functions.map((assignment) => assignment.function));

    for (const row of existing) {
      if (!desired.has(row.function)) await this.repository.delete(row.id);
    }

    for (const assignment of functions) {
      const current = existing.find((row) => row.function === assignment.function);
      const isPrimary = assignment.isPrimary ?? false;
      if (current) {
        if (isPrimary) await this.repository.clearPrimary(partyId, assignment.function, current.id);
        await this.repository.update(current.id, { isPrimary });
      } else {
        if (isPrimary) await this.repository.clearPrimary(partyId, assignment.function);
        await this.repository.create({
          partyId,
          function: assignment.function,
          partyAddressId: addressId ?? null,
          partyRelationshipId: relationshipId ?? null,
          isPrimary,
        });
      }
    }
    this.logger.log(`Synced functions for party ${partyId} ${kind}`);
  }
}
