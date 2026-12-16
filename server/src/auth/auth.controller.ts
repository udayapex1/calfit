import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { googleSignInSchema } from './auth.schemas.js';
import type { GoogleSignInDto } from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { ClientInfo } from './client-info.decorator.js';
import type { ClientDetails } from './client-info.decorator.js';
import { Public } from './public.decorator.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in with Google (creates the account for a new Google account)',
    description:
      'The only way to register or log in. Send the ID token from Google Sign-In. ' +
      'user.profileCompleted tells the app whether to show profile setup. A phone number is optional: ' +
      'user.phoneVerified is false until it is added with POST /auth/phone/otp/request and /auth/phone/verify.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['idToken', 'acceptedTerms'],
      properties: {
        idToken: { type: 'string', description: 'Google ID token (a JWT) from Google Sign-In' },
        acceptedTerms: { type: 'boolean', example: true, description: 'Terms and Privacy Policy accepted' },
        device: {
          type: 'object',
          properties: {
            name: { type: 'string', example: 'Pixel 8' },
            platform: { type: 'string', enum: ['ios', 'android', 'web'] },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Signed in.',
    schema: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' },
        tokenType: { type: 'string', example: 'Bearer' },
        expiresIn: { type: 'number', example: 900 },
        refreshExpiresAt: { type: 'string', format: 'date-time' },
        isNewUser: { type: 'boolean' },
        user: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            username: { type: 'string', nullable: true },
            name: { type: 'string', nullable: true },
            avatarUrl: { type: 'string', nullable: true },
            phoneVerified: { type: 'boolean' },
            profileCompleted: { type: 'boolean' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 401, description: 'GOOGLE_TOKEN_INVALID' })
  @ApiResponse({ status: 403, description: 'ACCOUNT_SUSPENDED or ACCOUNT_DELETED' })
  @ApiResponse({ status: 503, description: 'GOOGLE_UNAVAILABLE' })
  async google(@Body({ schema: googleSignInSchema }) body: GoogleSignInDto, @ClientInfo() client: ClientDetails) {
    return this.auth.signInWithGoogle(
      { idToken: body.idToken, acceptedTerms: body.acceptedTerms, device: body.device },
      client,
    );
  }
}
