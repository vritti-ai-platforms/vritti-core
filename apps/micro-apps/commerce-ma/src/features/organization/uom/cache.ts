import { registerTypePolicies } from '@vritti/quantum-ui-native/apollo';

// A measure is known by its key, as a listed one with no unit added has no id
registerTypePolicies({
  UomMeasure: { keyFields: ['key'] },
});
