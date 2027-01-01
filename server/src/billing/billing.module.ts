import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module.js';
import { GymsModule } from '../gyms/gyms.module.js';
import { BillingController, CashfreeWebhookController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { CashfreeClient } from './cashfree.client.js';

@Module({
  imports: [GymsModule, EmailModule],
  controllers: [BillingController, CashfreeWebhookController],
  providers: [BillingService, CashfreeClient],
})
export class BillingModule {}
