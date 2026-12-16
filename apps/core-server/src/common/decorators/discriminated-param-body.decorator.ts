import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { type DiscriminatedSubTypes, DiscriminatorPipe } from '@vritti/api-sdk/decorators';
import type { FastifyRequest } from 'fastify';

// Reads the body with the named route param added under the same name, so a discriminator pipe can pick the DTO by it
const BodyWithParam = createParamDecorator((param: string, ctx: ExecutionContext): unknown => {
  const request = ctx.switchToHttp().getRequest<FastifyRequest<{ Params: Record<string, string> }>>();
  const { body } = request;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return body;
  return { ...body, [param]: request.params[param] };
});

// Validates the body as the DTO the route param names, as api-sdk's DiscriminatedBody does for a body property
export function DiscriminatedParamBody(param: string, subTypes: DiscriminatedSubTypes): ParameterDecorator {
  return BodyWithParam(
    param,
    new DiscriminatorPipe({ property: param, subTypes, convertTypes: true, label: 'Invalid Request' }),
  );
}
