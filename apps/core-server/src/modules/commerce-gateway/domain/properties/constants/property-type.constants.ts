export const PROPERTY_TYPES = ['TEXT', 'NUMBER', 'BOOLEAN', 'DATE', 'VALUE_LIST'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
export const PropertyTypeValues = {
  TEXT: 'TEXT',
  NUMBER: 'NUMBER',
  BOOLEAN: 'BOOLEAN',
  DATE: 'DATE',
  VALUE_LIST: 'VALUE_LIST',
} as const satisfies Record<PropertyType, PropertyType>;

export const MAX_PROPERTY_DECIMAL_PLACES = 6;
