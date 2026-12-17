import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { GamesModule } from './games/games.module';

@Module({
  imports: [DatabaseModule, AuthModule, GamesModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
