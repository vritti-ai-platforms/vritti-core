// The credential fields each logistics provider's API takes. Add a provider here when the logistics service gains it
export const PROVIDER_CREDENTIAL_FIELDS = {
  shadowfax: { fields: ['api_token'] },
  delhivery: { fields: ['api_token'] },
  // Shiprocket signs in with an API user rather than a fixed token
  shiprocket: { fields: ['email', 'password'] },
} as const;

export type LogisticsProviderCode = keyof typeof PROVIDER_CREDENTIAL_FIELDS;

// Narrows an arbitrary code to one of the supported providers
export function isSupportedProvider(code: string): code is LogisticsProviderCode {
  return Object.hasOwn(PROVIDER_CREDENTIAL_FIELDS, code);
}
