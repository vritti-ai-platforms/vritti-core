export const EXCHANGE_RATES_KEY = ['commerce', 'exchange-rates'] as const;
export const EXCHANGE_RATES_TABLE_KEY = [...EXCHANGE_RATES_KEY, 'table'] as const;
export const EXCHANGE_RATE_TYPES_TABLE_KEY = [...EXCHANGE_RATES_KEY, 'types', 'table'] as const;
export const EXCHANGE_RATE_SETTINGS_KEY = [...EXCHANGE_RATES_KEY, 'settings'] as const;
