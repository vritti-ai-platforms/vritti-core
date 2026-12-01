import { IsIn, IsNotEmpty, IsObject, IsString, MaxLength } from 'class-validator';
import { type ProviderAccountMode, ProviderAccountModeValues } from '../../provider-transport';

export class SendProviderWebhookTestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  providerCode: string;

  // The provider's test system or its live one; a transport decides which of them a test may run on
  @IsIn(ProviderAccountModeValues)
  mode: ProviderAccountMode;

  // Decrypted by core for this one call — the shape is owned by the transport, never stored here
  @IsObject()
  credentials: Record<string, string>;
}
