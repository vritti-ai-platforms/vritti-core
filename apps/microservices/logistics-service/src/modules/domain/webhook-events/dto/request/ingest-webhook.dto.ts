import { IsNotEmpty, IsObject, IsString, IsUUID, MaxLength } from 'class-validator';

export class IngestWebhookDto {
  @IsUUID()
  organizationId: string;

  // The organization's account the webhook URL belongs to, resolved by core from the URL's code
  @IsUUID()
  accountId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  providerCode: string;

  // The body exactly as the provider sent it
  @IsString()
  @IsNotEmpty()
  rawBody: string;

  @IsObject()
  headers: Record<string, string>;
}
