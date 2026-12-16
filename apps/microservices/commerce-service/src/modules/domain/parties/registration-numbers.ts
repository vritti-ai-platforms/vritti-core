import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { isRegionalFormat, NumberKindValues, numberFormat } from '@vritti/country-rules/identifiers';
import { OTHER_TAX_REGISTRATION_TYPE } from '@/db/schema';

// A registration number as stored, with the format's name and the region the number names (its first-level region
// code, e.g. a GSTIN's state code 36); national numbers name none
export interface CheckedRegistrationNumber {
  registrationNumber: string;
  formatName: string;
  regionCode: string | null;
}

// Checks a registration number against its country's format of that type and returns it in its stored form (separators
// dropped, upper-cased, prefix kept, e.g. DE136695976); an OTHER number is kept as typed
export function checkRegistrationNumber(
  countryCode: string,
  registrationType: string,
  registrationNumber: string,
): CheckedRegistrationNumber {
  if (registrationType === OTHER_TAX_REGISTRATION_TYPE) {
    return { registrationNumber: registrationNumber.trim(), formatName: 'registration number', regionCode: null };
  }

  const format = numberFormat(countryCode, registrationType);
  if (!format || !format.kinds.includes(NumberKindValues.TAX_REGISTRATION)) {
    throw new BadRequestException({
      label: 'Unknown Registration Type',
      detail: `${registrationType} is not a tax registration in ${countryCode}. Pick one of its types, or Other.`,
      errors: [{ field: 'registrationType', message: `Not a tax registration in ${countryCode}` }],
    });
  }

  const check = format.validate(registrationNumber);
  if (!check.valid) {
    throw new BadRequestException({
      label: 'Invalid Registration Number',
      detail: check.message,
      errors: [{ field: 'registrationNumber', message: check.message }],
    });
  }

  return {
    registrationNumber: check.value,
    formatName: format.name,
    regionCode: isRegionalFormat(format) ? format.regionOf(check.value) : null,
  };
}
