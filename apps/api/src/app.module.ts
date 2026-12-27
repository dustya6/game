import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { FriendsModule } from './friends/friends.module';
import { GamesModule } from './games/games.module';
import { GroupsModule } from './groups/groups.module';
import { RealtimeModule } from './realtime/realtime.module';
import { SessionsModule } from './sessions/sessions.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [DatabaseModule, RealtimeModule, AuthModule, GamesModule, FriendsModule, UsersModule, SessionsModule, GroupsModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
