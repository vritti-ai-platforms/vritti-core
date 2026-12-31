import { type INestMicroservice, ValidationPipe } from '@nestjs/common';
import { RpcProblemExceptionFilter } from '@vritti/api-sdk/nats';

// What every message passes through before and after its handler, in the running service and in its tests alike
export function configureApp(app: INestMicroservice): void {
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new RpcProblemExceptionFilter());
}
