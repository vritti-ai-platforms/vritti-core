import { Type } from 'class-transformer';
import { IsEmail, IsOptional, IsString, IsUrl, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class WebhookCheckPayerDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

export class StartWebhookCheckDto {
  @IsUUID()
  id: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(1024)
  checkoutCallbackBase?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => WebhookCheckPayerDto)
  payer?: WebhookCheckPayerDto;
}
