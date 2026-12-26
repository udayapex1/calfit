import { Body, Controller, Get, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { auraSettingsSchema, boardSchema } from './aura.schemas.js';
import { AuraService } from './aura.service.js';

@ApiTags('Aura')
@ApiBearerAuth()
@Controller('users/me')
export class AuraController {
  constructor(private readonly aura: AuraService) {}

  @Get('aura')
  @ApiOperation({
    summary: 'An Aura board',
    description:
      'board STREAK (gym check-ins in a row; longest=true for the best ever), STRENGTH (DOTS points of the heaviest verified set in exercise), ' +
      'VOLUME (reps × weight on days with a check-in, in tonnes, for period) or CONSISTENCY (days with a check-in, for period). ' +
      'scope GYM, CITY (gyms in the same city; only people who joined the city board) or FRIENDS (people I follow). ' +
      'Strength and volume list only people who joined those boards; weightClass=true keeps my weight class. Equal scores share a rank.',
  })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  board(@CurrentUser() user: AuthUser, @Query() query: Record<string, string>) {
    return this.aura.board(user.id, parseWith(boardSchema, query));
  }

  @Get('aura-settings')
  @ApiOperation({ summary: 'My Aura boards, body weight and strength formula', description: 'Body weight is never shown to others.' })
  settings(@CurrentUser() user: AuthUser) {
    return this.aura.settings(user.id);
  }

  @Patch('aura-settings')
  @ApiOperation({ summary: 'Join or leave Aura boards, or set my body weight and strength formula' })
  @ApiBody({ schema: { type: 'object', example: { strengthBoard: true, bodyWeightKg: 78.5, strengthFormula: 'MEN' } } })
  setSettings(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.aura.setSettings(user.id, parseWith(auraSettingsSchema, body));
  }
}
