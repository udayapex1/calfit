import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ClientInfo } from '../auth/client-info.decorator.js';
import type { ClientDetails } from '../auth/client-info.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { demoRequestSchema } from './demo-requests.schemas.js';
import { DemoRequestsService } from './demo-requests.service.js';

// The website's "Book a demo" form. Public on purpose: the person has no CALFIT account yet.
@ApiTags('Website')
@Controller('demo-requests')
export class DemoRequestsController {
  constructor(private readonly demos: DemoRequestsService) {}

  @Post()
  @Public()
  @HttpCode(201)
  @ApiOperation({
    summary: 'Ask for a demo (website form)',
    description: 'No sign-in. CALFIT admins get an email. At most 5 requests an hour from one visitor. Leave "website" empty: it is a trap for bots.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'gymName', 'phone'],
      properties: {
        name: { type: 'string', example: 'Rahul Sharma' },
        gymName: { type: 'string', example: 'Iron Den Fitness' },
        phone: { type: 'string', example: '9876543210', description: '10-digit Indian mobile, or +country code' },
        email: { type: 'string', example: 'rahul@example.com' },
        city: { type: 'string', example: 'Jabalpur' },
        members: { type: 'string', example: '50-100' },
        message: { type: 'string', example: 'We have 2 branches.' },
        source: { type: 'string', example: 'pricing-page' },
        website: { type: 'string', description: 'Leave empty (bot trap)' },
      },
    },
  })
  @ApiResponse({ status: 201, description: '{ ok: true }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED, with the field errors' })
  @ApiResponse({ status: 429, description: 'DEMO_REQUESTS_LIMIT' })
  create(@Body() body: unknown, @ClientInfo() client: ClientDetails) {
    return this.demos.create(parseWith(demoRequestSchema, body), client.ip);
  }
}
