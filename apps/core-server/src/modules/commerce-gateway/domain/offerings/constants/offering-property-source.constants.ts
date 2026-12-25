export const OFFERING_PROPERTY_SOURCES = ['CATEGORY', 'OFFERING'] as const;
export type OfferingPropertySource = (typeof OFFERING_PROPERTY_SOURCES)[number];
