import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { LogisticsProviderTransport, ProviderDescriptor } from './provider-transport';

// Resolves a provider code to its transport. The registry is the only honest answer to "which providers can be
// connected?" — a static list duplicated across layers drifts the moment a transport is added.
@Injectable()
export class ProviderRegistry {
  private readonly transports: Map<string, LogisticsProviderTransport>;

  constructor(transports: LogisticsProviderTransport[]) {
    this.transports = new Map(transports.map((transport) => [transport.code, transport]));
  }

  resolve(code: string): LogisticsProviderTransport {
    const transport = this.transports.get(code);
    if (!transport) {
      throw new BadRequestException({
        label: 'Unsupported Provider',
        detail: `No logistics provider is registered under "${code}". Pick one of the available providers.`,
        errors: [{ field: 'providerCode', message: 'Not available yet' }],
      });
    }
    return transport;
  }

  // Every provider that actually has a transport behind it, and the credential fields each one takes
  available(): ProviderDescriptor[] {
    return [...this.transports.values()].map((transport) => ({
      code: transport.code,
      credentialFields: [...transport.credentialFields],
    }));
  }

  // Checks a credential set holds exactly the provider's fields, each filled, and returns it trimmed
  checkCredentials(code: string, credentials: Record<string, string>): Record<string, string> {
    const expected = this.resolve(code).credentialFields;
    const clean: Record<string, string> = {};
    const errors: { field: string; message: string }[] = [];

    for (const field of expected) {
      const value = credentials[field];
      if (typeof value !== 'string' || value.trim() === '') {
        errors.push({ field: `credentials.${field}`, message: 'Required' });
      } else {
        clean[field] = value.trim();
      }
    }
    for (const field of Object.keys(credentials)) {
      if (!expected.includes(field)) {
        errors.push({ field: `credentials.${field}`, message: 'Not a field of this provider' });
      }
    }

    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Invalid Credentials',
        detail: `${code} needs exactly these fields: ${expected.join(', ')}.`,
        errors,
      });
    }
    return clean;
  }
}
