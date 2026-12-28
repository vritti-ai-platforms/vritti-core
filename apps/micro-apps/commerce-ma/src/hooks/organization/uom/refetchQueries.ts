import { UOMS_QUERY } from '../../../graphql/uom';
import { UOM_MEASURES_QUERY } from '../../../graphql/uom-measures';

// What a change to a unit can alter: the lists of units, and how many of each measure are on
export const UOM_REFETCH_QUERIES = [UOMS_QUERY, UOM_MEASURES_QUERY];
