export const PROPERTIES_KEY = ['commerce', 'org', 'properties'] as const;
export const PROPERTIES_TABLE_KEY = [...PROPERTIES_KEY, 'table'] as const;
export const PROPERTY_KEY = (id: string) => [...PROPERTIES_KEY, id] as const;
export const PROPERTIES_ACTIVITY_KEY = [...PROPERTIES_KEY, 'activity'] as const;
