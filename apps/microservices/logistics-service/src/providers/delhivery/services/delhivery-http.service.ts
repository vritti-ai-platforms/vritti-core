import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { PROVIDER_HTTP_TIMEOUT_DEFAULT_MS } from '@/config/env.validation';
import type { ProviderAccountMode } from '@/modules/domain/providers/provider-transport';
import { type DelhiveryErrorContext, rethrowDelhiveryError } from '../delhivery-error.util';

export interface DelhiveryAuth {
  apiToken: string;
  // Delhivery runs its test and live systems on separate hosts, each with tokens of its own
  mode: ProviderAccountMode;
}

export interface DelhiveryRequestOptions {
  credentialField?: string;
}

const DELHIVERY_API_HOSTS: Record<ProviderAccountMode, string> = {
  TEST: 'https://staging-express.delhivery.com',
  LIVE: 'https://track.delhivery.com',
};
const UNREACHABLE_DETAIL = 'Unable to reach Delhivery. Please try again later.';

// HTTP client for Delhivery's B2C API. Owns transport concerns only — which host, how long to wait, how a failure
// maps to a problem — and stores no merchant credentials: the token arrives per call and is bound to that one
// request's Authorization header, never to an interceptor, never to a log line.
@Injectable()
export class DelhiveryHttpService {
  private readonly client: AxiosInstance;

  constructor(configService: ConfigService) {
    this.client = axios.create({
      timeout: configService.get<number>('PROVIDER_HTTP_TIMEOUT_MS') ?? PROVIDER_HTTP_TIMEOUT_DEFAULT_MS,
    });
  }

  // Issues a GET against the account's host
  async get<T>(
    auth: DelhiveryAuth,
    path: string,
    params?: Record<string, unknown>,
    options?: DelhiveryRequestOptions,
  ): Promise<T> {
    try {
      const response = await this.client.get<T>(path, this.requestConfig(auth, { params }));
      return response.data;
    } catch (error) {
      this.rethrow(error, options);
    }
  }

  // Issues a GET that also carries the token in its query, which only the error mapper sees and it blanks it out
  async getWithTokenQuery<T>(auth: DelhiveryAuth, path: string, params: Record<string, unknown>): Promise<T> {
    try {
      const config = this.requestConfig(auth, { params: { ...params, token: auth.apiToken } });
      const response = await this.client.get<T>(path, config);
      return response.data;
    } catch (error) {
      rethrowDelhiveryError(error, { detail: UNREACHABLE_DETAIL, secret: auth.apiToken });
    }
  }

  // Issues a POST with a JSON body against the account's host
  async post<T>(
    auth: DelhiveryAuth,
    path: string,
    data?: Record<string, unknown>,
    options?: DelhiveryRequestOptions,
  ): Promise<T> {
    try {
      const response = await this.client.post<T>(path, data, this.requestConfig(auth, {}));
      return response.data;
    } catch (error) {
      this.rethrow(error, options);
    }
  }

  // Issues a POST in the form Delhivery's shipment creation takes: `format=json&data=<the JSON>`, URL-encoded, which
  // is the one way its parser accepts characters such as & and %
  async postForm<T>(
    auth: DelhiveryAuth,
    path: string,
    data: Record<string, unknown>,
    options?: DelhiveryRequestOptions,
  ): Promise<T> {
    try {
      const body = new URLSearchParams({ format: 'json', data: JSON.stringify(data) }).toString();
      const config = this.requestConfig(auth, {});
      const response = await this.client.post<T>(path, body, {
        ...config,
        headers: { ...config.headers, 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      return response.data;
    } catch (error) {
      this.rethrow(error, options);
    }
  }

  // Points this one request at the account's host and binds its token as the Authorization header
  private requestConfig(auth: DelhiveryAuth, extra: AxiosRequestConfig): AxiosRequestConfig {
    return {
      ...extra,
      baseURL: DELHIVERY_API_HOSTS[auth.mode],
      headers: { Authorization: `Token ${auth.apiToken}`, Accept: 'application/json' },
    };
  }

  // Maps a failed call to an RFC 9457 problem
  private rethrow(error: unknown, options?: DelhiveryRequestOptions): never {
    const context: DelhiveryErrorContext = { detail: UNREACHABLE_DETAIL, credentialField: options?.credentialField };
    rethrowDelhiveryError(error, context);
  }
}
