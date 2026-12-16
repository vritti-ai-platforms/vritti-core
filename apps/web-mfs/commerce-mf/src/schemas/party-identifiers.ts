import {
  identifierFormat,
  identifierFormats,
  type NumberFormat,
  type NumberHolder,
  NumberHolderValues,
} from '@vritti/country-rules/identifiers';
import type { SelectOption } from '@vritti/quantum-ui/Select';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';

// Identifier types no country format covers, kept as typed; every other type is a format of the party's country in
// @vritti/country-rules that identifies a person or a company (PAN, AADHAAR, EIN, LEI, …). The server checks the same
export const GeneralIdentifierTypeValues = {
  PASSPORT: 'PASSPORT',
  DRIVING_LICENSE: 'DRIVING_LICENSE',
  NATIONAL_ID: 'NATIONAL_ID',
  OTHER: 'OTHER',
} as const;

export type GeneralIdentifierType = (typeof GeneralIdentifierTypeValues)[keyof typeof GeneralIdentifierTypeValues];

const GENERAL_TYPE_LABELS: Record<GeneralIdentifierType, string> = {
  PASSPORT: 'Passport',
  DRIVING_LICENSE: 'Driving License',
  NATIONAL_ID: 'National ID',
  OTHER: 'Other',
};

function isGeneralType(idType: string): idType is GeneralIdentifierType {
  return idType in GENERAL_TYPE_LABELS;
}

// The general types a holder may record: a person any of them, a company only Other
function generalTypes(holder: NumberHolder): GeneralIdentifierType[] {
  return holder === NumberHolderValues.PERSON
    ? Object.values(GeneralIdentifierTypeValues)
    : [GeneralIdentifierTypeValues.OTHER];
}

// The country's format of an identifier type, for its name, example and check; none for a general type
export function identifierTypeFormat(
  countryCode: string,
  holder: NumberHolder,
  idType: string,
): NumberFormat | undefined {
  return isGeneralType(idType) ? undefined : identifierFormat(countryCode, holder, idType);
}

// The identifier types a holder in a country picks from: the country's formats, then the general types
export function identifierTypeOptions(countryCode: string, holder: NumberHolder): SelectOption[] {
  return [
    ...identifierFormats(countryCode, holder).map((format) => ({
      value: format.code,
      label: format.name,
      description: format.localName,
    })),
    ...generalTypes(holder).map((value) => ({
      value,
      label: GENERAL_TYPE_LABELS[value],
      description: 'Kept as typed',
    })),
  ];
}

// The name an identifier type is shown under: its format's name, or the general type's label
export function identifierTypeLabel(countryCode: string, holder: NumberHolder, idType: string): string {
  if (isGeneralType(idType)) return GENERAL_TYPE_LABELS[idType];
  return identifierFormat(countryCode, holder, idType)?.name ?? idType;
}

// A stored identifier in its format's grouping (ABCDE1234F, 12-3456789); a general type as stored
export function displayIdentifierValue(countryCode: string, holder: NumberHolder, idType: string, idValue: string) {
  const format = identifierTypeFormat(countryCode, holder, idType);
  return format ? format.format(idValue) : idValue;
}

// Adds an issue on the value field when it fails the format of its type in the country
export function checkIdentifierValue(
  ctx: z.RefinementCtx,
  path: string,
  identifier: { countryCode: string; holder: NumberHolder; idType: string | undefined; idValue: string | undefined },
) {
  if (!identifier.idType || !identifier.idValue) return;
  const check = identifierTypeFormat(identifier.countryCode, identifier.holder, identifier.idType)?.validate(
    identifier.idValue,
  );
  if (check && !check.valid) ctx.addIssue({ code: 'custom', path: [path], message: check.message });
}

export function buildAddIdentifierSchema(countryCode: string, holder: NumberHolder) {
  return z
    .object({
      idType: z.string({ error: 'Type is required' }).min(1, 'Type is required'),
      idValue: z
        .string({ error: 'Number is required' })
        .min(1, 'Number is required')
        .max(100, 'Number must be at most 100 characters'),
      isPrimary: z.boolean(),
    })
    .superRefine((data, ctx) => checkIdentifierValue(ctx, 'idValue', { countryCode, holder, ...data }));
}

export type AddIdentifierFormData = z.infer<ReturnType<typeof buildAddIdentifierSchema>>;

export interface AddIdentifierPayload {
  idType: string;
  idValue: string;
  isPrimary?: boolean;
}

export interface PartyIdentifierRow {
  id: string;
  partyId: string;
  idType: string;
  idValue: string;
  isPrimary: boolean;
  isActive: boolean;
  verifiedAt: string | null;
  createdAt: string;
}

export type PartyIdentifiersTableResponse = TableResponse<PartyIdentifierRow>;
