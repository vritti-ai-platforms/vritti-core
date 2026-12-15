import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { PROVIDER_HTTP_TIMEOUT_DEFAULT_MS } from '@/config/env.validation';
import type { ProviderAccountMode } from '@/modules/domain/providers/provider-transport';
import { rethrowShadowfaxError, type ShadowfaxErrorContext } from '../shadowfax-error.util';

export interface ShadowfaxAuth {
  apiToken: string;
  // Shadowfax runs its test and live systems on separate hosts, each with tokens of its own
  mode: ProviderAccountMode;
}

export interface ShadowfaxRequestOptions {
  credentialField?: string;
}

export const SHADOWFAX_API_HOSTS: Record<ProviderAccountMode, string> = {
  TEST: 'https://dale.staging.shadowfax.in/api',
  LIVE: 'https://dale.shadowfax.in/api',
};
const UNREACHABLE_DETAIL = 'Unable to reach Shadowfax. Please try again later.';

// HTTP client for Shadowfax's forward logistics API. Owns transport concerns only — which host, how long to wait,
// how a failure maps to a problem — and stores no merchant credentials: the token arrives per call and is bound to
// that one request's Authorization header, never to an interceptor, never to a log line.
@Injectable()
export class ShadowfaxHttpService {
  private readonly client: AxiosInstance;

  constructor(configService: ConfigService) {
    this.client = axios.create({
      timeout: configService.get<number>('PROVIDER_HTTP_TIMEOUT_MS') ?? PROVIDER_HTTP_TIMEOUT_DEFAULT_MS,
    });
  }

  // Issues a GET against the account's host
  async get<T>(
    auth: ShadowfaxAuth,
    path: string,
    params?: Record<string, unknown>,
    options?: ShadowfaxRequestOptions,
  ): Promise<T> {
    try {
      const response = await this.client.get<T>(path, this.requestConfig(auth, { params }));
      return response.data;
    } catch (error) {
      this.rethrow(error, options);
    }
  }

  // Issues a POST against the account's host
  async post<T>(
    auth: ShadowfaxAuth,
    path: string,
    data?: Record<string, unknown>,
    options?: ShadowfaxRequestOptions,
  ): Promise<T> {
    try {
      const response = await this.client.post<T>(path, data, this.requestConfig(auth, {}));
      return response.data;
    } catch (error) {
      this.rethrow(error, options);
    }
  }

  // Points this one request at the account's host and binds its token as the Authorization header
  private requestConfig(auth: ShadowfaxAuth, extra: AxiosRequestConfig): AxiosRequestConfig {
    return {
      ...extra,
      baseURL: SHADOWFAX_API_HOSTS[auth.mode],
      headers: { Authorization: `Token ${auth.apiToken}` },
    };
  }

  // Maps a failed call to an RFC 9457 problem
  private rethrow(error: unknown, options?: ShadowfaxRequestOptions): never {
    const context: ShadowfaxErrorContext = { detail: UNREACHABLE_DETAIL, credentialField: options?.credentialField };
    rethrowShadowfaxError(error, context);
  }
}
