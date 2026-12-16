import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { requestPhoneOtpSchema, verifyPhoneSchema } from './auth.schemas.js';
import type { RequestPhoneOtpDto, VerifyPhoneDto } from './auth.schemas.js';
import type { AuthUser } from './auth.types.js';
import { ClientInfo } from './client-info.decorator.js';
import type { ClientDetails } from './client-info.decorator.js';
import { CurrentUser } from './current-user.decorator.js';
import { PhoneVerificationService } from './phone-verification.service.js';

const PHONE_BODY = {
  phone: {
    type: 'string',
    example: '+919876543210',
    description: 'International format (E.164)',
  },
};

// Adding a phone number is optional and can happen any time after sign-in. It is set once.
@ApiTags('Auth')
@ApiBearerAuth()
@Controller('auth/phone')
export class PhoneVerificationController {
  constructor(private readonly phones: PhoneVerificationService) {}

  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a code to verify the signed-in user’s phone number',
    description:
      'In development the code is printed to the server log (and equals OTP_DEV_FIXED_CODE if set).',
  })
  @ApiBody({
    schema: { type: 'object', required: ['phone'], properties: PHONE_BODY },
  })
  @ApiResponse({
    status: 200,
    description: 'Code sent.',
    schema: {
      type: 'object',
      properties: {
        expiresInSeconds: { type: 'number', example: 300 },
        resendAfterSeconds: { type: 'number', example: 30 },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({
    status: 409,
    description: 'PHONE_ALREADY_VERIFIED or PHONE_ALREADY_IN_USE',
  })
  @ApiResponse({
    status: 429,
    description:
      'OTP_RESEND_TOO_SOON, OTP_PHONE_LIMIT_REACHED or OTP_IP_LIMIT_REACHED',
  })
  @ApiResponse({ status: 503, description: 'OTP_SEND_FAILED, or SMS_UNAVAILABLE when text messages are off' })
  async requestCode(
    @CurrentUser() user: AuthUser,
    @Body({ schema: requestPhoneOtpSchema }) body: RequestPhoneOtpDto,
    @ClientInfo() client: ClientDetails,
  ) {
    return this.phones.requestCode(user.id, body.phone, client.ip);
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify the code and save the phone number on the account',
    description:
      'Opens the rest of the API to the user and links gym memberships that were set up in advance for this number.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['phone', 'code'],
      properties: {
        ...PHONE_BODY,
        code: { type: 'string', example: '123456' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Phone verified.',
    schema: {
      type: 'object',
      properties: {
        phoneVerified: { type: 'boolean', example: true },
        phoneMasked: { type: 'string', example: '+91******3210' },
        linkedGyms: { type: 'number', example: 1 },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'VALIDATION_FAILED, OTP_INVALID or OTP_EXPIRED',
  })
  @ApiResponse({
    status: 409,
    description: 'PHONE_ALREADY_VERIFIED or PHONE_ALREADY_IN_USE',
  })
  @ApiResponse({ status: 429, description: 'OTP_ATTEMPTS_EXCEEDED' })
  async verify(
    @CurrentUser() user: AuthUser,
    @Body({ schema: verifyPhoneSchema }) body: VerifyPhoneDto,
    @ClientInfo() client: ClientDetails,
  ) {
    return this.phones.verify(user.id, body.phone, body.code, client.ip);
  }
}
