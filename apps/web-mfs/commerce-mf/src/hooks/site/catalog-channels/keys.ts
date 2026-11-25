import type { CurrencyCode } from '@vritti/quantum-ui/currency';
export const CATALOG_CHANNELS_KEY = ['commerce', 'site', 'catalog-channels'] as const;
export const CHANNEL_ITEMS_KEY = (channelId: string) =>
  ['commerce', 'site', 'catalog-channels', channelId, 'items'] as const;
export const CHANNEL_CURRENCIES_KEY = (channelId: string) =>
  ['commerce', 'site', 'catalog-channels', channelId, 'currencies'] as const;
export const CHANNEL_PRICES_KEY = (channelId: string, currencyCode: CurrencyCode) =>
  [...CHANNEL_CURRENCIES_KEY(channelId), currencyCode, 'prices'] as const;
export const CHANNEL_COUNTS_KEY = (channelId: string) => [...CATALOG_CHANNELS_KEY, channelId, 'counts'] as const;
