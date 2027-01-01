import { ConflictException } from '@vritti/api-sdk/exceptions';
import { findStandardMeasure, type StandardUnit, type Uom, type UomMeasure } from '@/db/schema';

// The errors several actions on units and measures throw. Each action decides when; the wording is here

export function symbolInUseException(symbol: string, usedBy: string) {
  return new ConflictException({
    label: 'Symbol In Use',
    detail: `Your unit ${usedBy} already has the symbol "${symbol}".`,
    errors: [{ field: 'symbol', message: `Used by ${usedBy}` }],
  });
}

// The symbol of a listed unit, under any measure: that one could not be added any more
export function symbolOfListedUnitException(listed: StandardUnit) {
  const place = listed.measureCode === null ? 'Packing Units' : findStandardMeasure(listed.measureCode)?.name;
  return new ConflictException({
    label: 'Symbol Taken',
    detail: `"${listed.symbol}" is the symbol of ${listed.name}, under ${place}. Use another symbol, or add that unit from the list if it is the one you need.`,
    errors: [{ field: 'symbol', message: `Symbol of ${listed.name}, under ${place}` }],
  });
}

export function codeOfListedUnitException(listed: StandardUnit) {
  return new ConflictException({
    label: 'Code In Use',
    detail: `${listed.unCode} is the code of ${listed.name} in the standard list.`,
    errors: [{ field: 'unCode', message: `Code of ${listed.name}` }],
  });
}

export function unitInListException(listed: StandardUnit, field: 'name' | 'symbol') {
  return new ConflictException({
    label: 'Already In The List',
    detail: `${listed.name} (${listed.symbol}) is already in the list. Add it from the list instead.`,
    errors: [{ field, message: 'Already in the list' }],
  });
}

// The organization's own unit looks like a listed one, but is not its size
export function ownUnitHasAnotherSizeException(own: Uom) {
  return new ConflictException({
    label: 'Your Unit Has Another Size',
    detail: `You already have ${own.name} (${own.symbol}), and it is not the size of the standard one. Rename yours to keep both.`,
  });
}

// The organization's own measure has the name of a listed one, but another main unit
export function ownMeasureCountsDifferentlyException(own: UomMeasure, ownMain: Uom, listedMain: StandardUnit) {
  return new ConflictException({
    label: 'Your Measure Counts Differently',
    detail: `Your ${own.name} counts in ${ownMain.symbol}, while the standard one counts in ${listedMain.symbol}. Rename yours first.`,
  });
}

export function decimalsInUseException(unit: Uom, places: string[], itemNames: string[]) {
  const where = [
    ...(places.length > 0 ? [`quantities in ${places.join(', ')}`] : []),
    ...(itemNames.length > 0 ? [`the units of ${shortList(itemNames)}`] : []),
  ].join(' and ');
  return new ConflictException({
    label: 'More Decimals Are In Use',
    detail: `${unit.symbol} needs its decimals for ${where}.`,
    errors: [{ field: 'decimals', message: 'Recorded quantities need more' }],
  });
}

export function otherUnitsNeedItException(unit: Uom, symbols: string[]) {
  return new ConflictException({
    label: 'Other Units Need It',
    detail: `${shortList(symbols)} are sized in ${unit.symbol}, so it can't be removed.`,
  });
}

export function measureInListException(name: string) {
  return new ConflictException({
    label: 'Already In The List',
    detail: `${name} is already in the list. Add the units you need there.`,
    errors: [{ field: 'name', message: 'Already in the list' }],
  });
}

export function measureNameInUseException(name: string) {
  return new ConflictException({
    label: 'Duplicate Name',
    detail: `A measure named "${name}" already exists.`,
    errors: [{ field: 'name', message: 'Already exists' }],
  });
}

export function standardMeasureIsFixedException(name: string) {
  return new ConflictException({
    label: 'Standard Measure',
    detail: `${name} comes from the standard list, so its name can't change and it can't be removed.`,
  });
}

// Up to three names, then how many more
function shortList(names: string[]): string {
  const shown = names.slice(0, 3).join(', ');
  return names.length > 3 ? `${shown} and ${names.length - 3} more` : shown;
}
