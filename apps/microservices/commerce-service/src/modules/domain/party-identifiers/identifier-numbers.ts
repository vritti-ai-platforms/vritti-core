import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { identifierFormat, NumberHolderValues } from '@vritti/country-rules/identifiers';
import { GeneralIdentifierTypeValues, type PartyType, PartyTypeValues } from '@/db/schema';

const GENERAL_TYPES: readonly string[] = Object.values(GeneralIdentifierTypeValues);

// Checks an identifier against the format of its type in the party's country and returns it in its stored form
// (separators dropped, upper-cased); a general type with no format is kept as typed, and a company holds only Other
export function checkIdentifier(
  party: { partyType: PartyType; countryCode: string },
  idType: string,
  idValue: string,
): string {
  const holder = party.partyType === PartyTypeValues.PERSON ? NumberHolderValues.PERSON : NumberHolderValues.COMPANY;
  const holderName = holder === NumberHolderValues.PERSON ? 'person' : 'company';

  if (GENERAL_TYPES.includes(idType)) {
    if (holder === NumberHolderValues.COMPANY && idType !== GeneralIdentifierTypeValues.OTHER) {
      throw new BadRequestException({
        label: 'Invalid Identifier',
        detail: 'Only a person holds this type of identifier. Pick one of the company’s identifier types, or Other.',
        errors: [{ field: 'idType', message: 'Not valid for a company' }],
      });
    }
    return idValue.trim();
  }

  const format = identifierFormat(party.countryCode, holder, idType);
  if (!format) {
    throw new BadRequestException({
      label: 'Invalid Identifier',
      detail: `${idType} does not identify a ${holderName} in ${party.countryCode}. Pick one of its identifier types, or Other.`,
      errors: [{ field: 'idType', message: `Not valid for a ${holderName} in ${party.countryCode}` }],
    });
  }

  const check = format.validate(idValue);
  if (!check.valid) {
    throw new BadRequestException({
      label: 'Invalid Identifier',
      detail: check.message,
      errors: [{ field: 'idValue', message: check.message }],
    });
  }
  return check.value;
}
