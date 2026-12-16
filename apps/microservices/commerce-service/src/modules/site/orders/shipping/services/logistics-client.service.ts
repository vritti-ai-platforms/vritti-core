import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { NatsMicroserviceClientService } from '@vritti/api-sdk/nats';
import { type NatsHeaders, workspaceNatsCodec } from '@vritti/platform/tenancy';

@Injectable()
export class LogisticsClientService {
  constructor(private readonly nats: NatsMicroserviceClientService) {}

  // Sends one request to logistics-service in the given context, passing a refusal on with its own status and wording
  async send<T>(cmd: string, headers: NatsHeaders, data: object): Promise<T> {
    try {
      return await this.nats.send<T>('logistics', cmd, workspaceNatsCodec.encode(headers), data);
    } catch (error: unknown) {
      if (error instanceof Error) throw error;
      throw new RpcException(typeof error === 'object' && error !== null ? error : String(error));
    }
  }
}
