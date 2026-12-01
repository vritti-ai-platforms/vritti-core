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
}
