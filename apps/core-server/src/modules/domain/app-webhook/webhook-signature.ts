import { ed25519Sign, ed25519Verify } from '@vritti/api-sdk/crypto';

// The exact bytes a receiver re-builds and verifies: the unix-seconds timestamp, a dot, then the raw body
export function webhookSignatureBase(timestamp: string, rawBody: string): string {
  return `${timestamp}.${rawBody}`;
}

// Signs a delivery with the app's Ed25519 private key (base64 pkcs8 DER); returns the base64 signature
export function signWebhookPayload(privateKeyBase64: string, timestamp: string, rawBody: string): string {
  return ed25519Sign(privateKeyBase64, webhookSignatureBase(timestamp, rawBody));
}

// Verifies a delivery signature against the app's public key (base64 spki DER); malformed input is false
export function verifyWebhookSignature(
  publicKeyBase64: string,
  timestamp: string,
  rawBody: string,
  signatureBase64: string,
): boolean {
  return ed25519Verify(publicKeyBase64, webhookSignatureBase(timestamp, rawBody), signatureBase64);
}
