import { supportsModalCheckout } from '@domain/gateway-configs/gateway-credential-fields';
import { GatewayRegistry } from '@domain/gateways/gateway-registry';
import type { GatewayAccountLookup, GatewayDescriptor } from '@domain/gateways/gateway-transport';
import { Injectable, Logger } from '@nestjs/common';

export interface GatewayOption extends GatewayDescriptor {
  supportsModalCheckout: boolean;
}

export interface GatewayListResult {
  gateways: GatewayOption[];
}

@Injectable()
export class GatewaysService {
  private readonly logger = new Logger(GatewaysService.name);

  constructor(private readonly registry: GatewayRegistry) {}

  // Has the gateway accept a key pair before it is stored and answers when the check passed
  async verifyCredentials(gatewayCode: string, credentials: Record<string, string>): Promise<Date> {
    await this.registry.resolve(gatewayCode).verifyCredentials(credentials);
    this.logger.log(`Verified ${gatewayCode} credentials`);
    return new Date();
  }

  // Lists every gateway with a transport, and whether its checkout can open as a window on the store's page
  list(): GatewayListResult {
    return {
      gateways: this.registry
        .available()
        .map((gateway) => ({ ...gateway, supportsModalCheckout: supportsModalCheckout(gateway.code) })),
    };
  }

  // Reports whether a gateway can split a payment across linked accounts
  supportsSplit(gatewayCode: string): boolean {
    return this.registry.available().some((gateway) => gateway.code === gatewayCode && gateway.supportsSplit);
  }

  // Looks a seller's account up at the gateway under a config's keys; null when the gateway has none
  async lookupAccount(
    gatewayCode: string,
    credentials: Record<string, string>,
    providerAccountId: string,
  ): Promise<GatewayAccountLookup | null> {
    const account = await this.registry.resolveSplit(gatewayCode).lookupAccount(credentials, providerAccountId);
    this.logger.log(`Looked up ${gatewayCode} account ${providerAccountId}: ${account?.status ?? 'missing'}`);
    return account;
  }
}
