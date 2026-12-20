import { Module } from '@nestjs/common';
import { PostWriterService } from './post-writer.service.js';

// On its own, so that check-ins and workouts can post without depending on the rest of the social module.
@Module({ providers: [PostWriterService], exports: [PostWriterService] })
export class PostWriterModule {}
