import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { EXERCISES, EXERCISE_KEYS } from './workouts.constants.js';
import { exerciseKeySchema, workoutListQuerySchema, workoutSchema } from './workouts.schemas.js';
import type { WorkoutDto } from './workouts.schemas.js';
import { WorkoutsService } from './workouts.service.js';

// The signed-in person's own training. Nothing here shows anyone else.
@ApiTags('Workouts and records')
@ApiBearerAuth()
@Controller('users/me')
export class MyWorkoutsController {
  constructor(private readonly workouts: WorkoutsService) {}

  @Get('exercises')
  @ApiOperation({ summary: 'Exercises with personal records and a leaderboard' })
  @ApiResponse({ status: 200, description: '{ items: [{ key, name }] }' })
  exercises() {
    return { items: EXERCISES };
  }

  @Get('fitness')
  @ApiOperation({ summary: 'My totals, volume per week and current records' })
  @ApiResponse({ status: 200, description: '{ totalWorkouts, totalVolumeKg, weeks (8, oldest first), records: (Lift & { previous })[] }' })
  async fitness(@CurrentUser() user: AuthUser) {
    return this.workouts.fitness(user.id);
  }

  @Get('records/:exercise')
  @ApiOperation({ summary: 'How my record in one exercise went up, newest first' })
  @ApiResponse({ status: 200, description: '{ exercise, name, timesLogged, history: Lift[] }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED (unknown exercise)' })
  async record(@Param('exercise') exercise: string, @CurrentUser() user: AuthUser) {
    return this.workouts.record(user.id, parseWith(exerciseKeySchema, { exercise }).exercise);
  }

  @Post('workouts')
  @ApiOperation({
    summary: 'Log a workout',
    description:
      'Each exercise has either "exercise" (a key from GET /users/me/exercises) or a "name" of your own, which counts ' +
      'towards volume only. weightKg 0 is a bodyweight set. loggedOn is today by default, at most one year ago. Send an ' +
      '"id" (UUID made by the app): the same id again returns the saved workout instead of adding a second one.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['exercises'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        gymId: { type: 'string', format: 'uuid' },
        loggedOn: { type: 'string', format: 'date' },
        title: { type: 'string' },
        durationMin: { type: 'integer' },
        exercises: {
          type: 'array',
          items: {
            type: 'object',
            required: ['sets'],
            properties: {
              exercise: { type: 'string', enum: [...EXERCISE_KEYS] },
              name: { type: 'string' },
              sets: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['reps', 'weightKg'],
                  properties: { reps: { type: 'integer', example: 5 }, weightKg: { type: 'number', example: 82.5 } },
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: '{ workout, newRecords: (Lift & { previous })[] }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'TOO_MANY_WORKOUTS' })
  async log(@Body({ schema: workoutSchema }) body: WorkoutDto, @CurrentUser() user: AuthUser) {
    return this.workouts.log(user.id, body);
  }

  @Get('workouts')
  @ApiOperation({ summary: 'My workouts, newest first' })
  @ApiQuery({ name: 'limit', required: false, example: 30 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: Workout[], nextCursor }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  async list(
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.workouts.list(user.id, parseWith(workoutListQuerySchema, { limit, cursor }));
  }

  @Get('workouts/:workoutId')
  @ApiOperation({ summary: 'One of my workouts' })
  @ApiResponse({ status: 200, description: 'Workout' })
  @ApiResponse({ status: 404, description: 'WORKOUT_NOT_FOUND' })
  async get(@Param('workoutId') workoutId: string, @CurrentUser() user: AuthUser) {
    return this.workouts.get(user.id, workoutId);
  }

  @Delete('workouts/:workoutId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a workout', description: 'Its lifts go too, so records fall back to the next best.' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'WORKOUT_NOT_FOUND' })
  async remove(@Param('workoutId') workoutId: string, @CurrentUser() user: AuthUser): Promise<void> {
    await this.workouts.remove(user.id, workoutId);
  }

  @Post('lifts/:liftId/request-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ask my gym to confirm a lift', description: 'Asking again while it waits changes nothing.' })
  @ApiResponse({ status: 200, description: 'Lift, with status PENDING' })
  @ApiResponse({ status: 403, description: 'GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'LIFT_NOT_FOUND or GYM_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'LIFT_ALREADY_REVIEWED or LIFT_HAS_NO_GYM' })
  async requestVerification(@Param('liftId') liftId: string, @CurrentUser() user: AuthUser) {
    return this.workouts.requestVerification(user.id, liftId);
  }
}
