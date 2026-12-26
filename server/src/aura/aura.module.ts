import { Module } from '@nestjs/common';
import { CheckInsModule } from '../check-ins/check-ins.module.js';
import { AuraController } from './aura.controller.js';
import { AuraService } from './aura.service.js';

// Aura boards: streak, strength, volume and consistency, at the gym, in the city or among friends.
@Module({ imports: [CheckInsModule], controllers: [AuraController], providers: [AuraService] })
export class AuraModule {}
