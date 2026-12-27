import { Module } from '@nestjs/common';
import { RealtimeModule } from '../realtime/realtime.module';
import { MatchesController, TournamentsController } from './tournaments.controller';
import { TournamentsService } from './tournaments.service';

@Module({
  imports: [RealtimeModule],
  controllers: [TournamentsController, MatchesController],
  providers: [TournamentsService],
})
export class TournamentsModule {}
