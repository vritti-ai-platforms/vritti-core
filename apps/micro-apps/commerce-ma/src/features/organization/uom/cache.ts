import { registerRecordQueries, registerTypePolicies } from '@vritti/quantum-ui-native/apollo';
import { UOMS_QUERY } from '../../../graphql/uom';
import { UOM_MEASURES_QUERY } from '../../../graphql/uom-measures';

// A measure is known by its key, as a listed one with no unit added has no id. A unit of the standard list is known by its
// code for the same reason: it stays the same unit when it is switched on and off
registerTypePolicies({
  UomMeasure: { keyFields: ['key'] },
  Uom: { keyFields: ({ isStandard, unCode, id }) => `Uom:${isStandard ? unCode : id}` },
});

// What is read again when someone else changes a unit or a measure. A measure shows how many of its units are on
registerRecordQueries({
  UOM: [UOMS_QUERY, UOM_MEASURES_QUERY],
  UOM_MEASURE: [UOM_MEASURES_QUERY],
});
