export const LocationRoleValues = {
  STORAGE: 'STORAGE' as const,
  RESERVED_STORAGE: 'RESERVED_STORAGE' as const,
  ZONE: 'ZONE' as const,
  SHIPPING: 'SHIPPING' as const,
  TRANSIT: 'TRANSIT' as const,
};

// The roles a person gives a location; the transit location is the system's own
export const MANUAL_LOCATION_ROLES = Object.values(LocationRoleValues).filter(
  (role) => role !== LocationRoleValues.TRANSIT,
);

export type LocationRole = (typeof LocationRoleValues)[keyof typeof LocationRoleValues];
