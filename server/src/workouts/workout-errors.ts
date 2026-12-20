import { NotFoundException } from '@nestjs/common';

export const workoutNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'WORKOUT_NOT_FOUND', message: 'Workout not found.' });

export const liftNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'LIFT_NOT_FOUND', message: 'This lift was not found.' });
