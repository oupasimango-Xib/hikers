import { Injectable, Logger } from '@nestjs/common';
import { ISmsProvider } from './sms.interface';

@Injectable()
export class MockSmsProvider implements ISmsProvider {
  private readonly logger = new Logger('MockSmsProvider');

  async sendSms(to: string, message: string): Promise<boolean> {
    this.logger.log(`📱 [MOCK SMS] To: ${to} | Message: "${message}"`);
    return true;
  }
}
