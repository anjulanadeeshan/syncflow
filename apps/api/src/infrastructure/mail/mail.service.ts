import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type MailProvider = 'smtp' | 'brevo' | 'test';

/**
 * Generic transactional email sender (SMTP for local Mailpit, Brevo in hosted
 * environments). In the test environment messages are captured in memory.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly provider: MailProvider;
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly fromEmail: string;
  private readonly fromName: string;
  private readonly brevoApiKey: string | undefined;
  private readonly testMessages: MailMessage[] = [];

  constructor(configService: ConfigService) {
    const isTest = configService.getOrThrow<string>('NODE_ENV') === 'test';
    this.provider = isTest
      ? 'test'
      : configService.getOrThrow<'smtp' | 'brevo'>('MAIL_PROVIDER');
    this.from = configService.getOrThrow<string>('MAIL_FROM');
    this.fromEmail = configService.getOrThrow<string>('MAIL_FROM_EMAIL');
    this.fromName = configService.getOrThrow<string>('MAIL_FROM_NAME');
    this.brevoApiKey = configService.get<string>('BREVO_API_KEY');
    this.transporter =
      this.provider === 'smtp'
        ? nodemailer.createTransport({
            host: configService.getOrThrow<string>('SMTP_HOST'),
            port: configService.getOrThrow<number>('SMTP_PORT'),
            secure: false,
          })
        : null;
  }

  async send(message: MailMessage): Promise<void> {
    if (this.provider === 'test') {
      // Recorded synchronously so tests can read it right after the response.
      this.testMessages.push(message);
      return;
    }

    if (this.provider === 'brevo') {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': this.brevoApiKey ?? '',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { email: this.fromEmail, name: this.fromName },
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
          ...(message.html ? { htmlContent: message.html } : {}),
        }),
      });
      if (!response.ok) {
        throw new Error(`Brevo delivery failed with HTTP ${response.status}.`);
      }
      return;
    }

    await this.transporter?.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }

  /** Sends without awaiting and never throws; failures are logged only. */
  sendInBackground(message: MailMessage): void {
    this.send(message).catch((error: unknown) => {
      this.logger.error(
        `Email delivery failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  }

  getTestMessages(): readonly MailMessage[] {
    return this.testMessages;
  }

  clearTestMessages(): void {
    this.testMessages.length = 0;
  }
}
