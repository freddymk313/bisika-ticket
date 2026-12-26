import "server-only";

export interface PasswordResetEmailPayload {
  to: string;
  organizationDisplayName: string;
  resetUrl: string;
  expiresAt: Date;
}

export interface EmailDeliveryResult {
  delivered: boolean;
}

/**
 * Provider-independent outbound email contract for transactional auth messages.
 * No external provider is coupled here; plug in an adapter (SMTP, Resend, SES, etc.)
 * via dependency injection or `setEmailDeliveryAdapter` once configured.
 */
export interface EmailDeliveryPort {
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<EmailDeliveryResult>;
}

/**
 * Safe default adapter when no email provider is configured.
 * Deliberately never logs or exposes reset URLs or raw tokens.
 */
export class UnconfiguredEmailDeliveryAdapter implements EmailDeliveryPort {
  async sendPasswordResetEmail(
    _payload: PasswordResetEmailPayload,
  ): Promise<EmailDeliveryResult> {
    return { delivered: false };
  }
}

declare global {
  var __bisikaEmailDeliveryAdapter: EmailDeliveryPort | undefined;
}

export function getEmailDeliveryAdapter(): EmailDeliveryPort {
  if (!globalThis.__bisikaEmailDeliveryAdapter) {
    globalThis.__bisikaEmailDeliveryAdapter = new UnconfiguredEmailDeliveryAdapter();
  }
  return globalThis.__bisikaEmailDeliveryAdapter;
}

export function setEmailDeliveryAdapter(adapter: EmailDeliveryPort): void {
  globalThis.__bisikaEmailDeliveryAdapter = adapter;
}
