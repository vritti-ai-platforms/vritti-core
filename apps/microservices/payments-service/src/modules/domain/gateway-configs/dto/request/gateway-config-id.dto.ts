import { IsUUID } from 'class-validator';

export class GatewayConfigIdDto {
  @IsUUID()
  id: string;
}
