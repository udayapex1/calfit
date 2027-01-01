import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiExcludeEndpoint, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { checkoutSchema } from './billing.schemas.js';
import { BillingService } from './billing.service.js';

// The gym owner pays CALFIT (dashboard only). Every route needs sign-in and the owner role.
@ApiTags('Billing')
@ApiBearerAuth()
@Controller('gyms/:gymId/billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  @ApiOperation({ summary: 'Plan, prices and payment history (owner)' })
  summary(@Param('gymId') gymId: string, @CurrentUser() user: AuthUser) {
    return this.billing.summary(user.id, gymId);
  }

  @Post('checkout')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Start an online payment (owner)',
    description: 'Returns a Cashfree payment session for the hosted checkout. Works for read-only gyms too.',
  })
  @ApiBody({ schema: { type: 'object', required: ['plan', 'phone'], properties: { plan: { enum: ['MONTHLY', 'YEARLY'] }, phone: { type: 'string', example: '9876543210' } } } })
  @ApiResponse({ status: 503, description: 'PAYMENTS_UNAVAILABLE' })
  checkout(@Param('gymId') gymId: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.billing.checkout(user.id, gymId, parseWith(checkoutSchema, body));
  }

  @Post('orders/:orderId/check')
  @HttpCode(200)
  @ApiOperation({ summary: 'Ask Cashfree whether a payment went through (owner)', description: 'Called when Cashfree sends the owner back.' })
  check(@Param('gymId') gymId: string, @Param('orderId') orderId: string, @CurrentUser() user: AuthUser) {
    return this.billing.check(user.id, gymId, orderId);
  }
}

// Cashfree calls this. Public on purpose: it is trusted only through the signature on the raw body.
@Controller('billing/cashfree')
export class CashfreeWebhookController {
  constructor(private readonly billing: BillingService) {}

  @Post('webhook')
  @Public()
  @HttpCode(200)
  @ApiExcludeEndpoint()
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-webhook-timestamp') timestamp: string | undefined,
    @Headers('x-webhook-signature') signature: string | undefined,
  ) {
    return this.billing.webhook(req.rawBody, timestamp, signature);
  }
}
