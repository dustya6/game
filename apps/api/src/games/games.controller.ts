import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { AddUserGameDto } from './dto/add-user-game.dto';
import { DetectDto } from './dto/detect.dto';
import { UpdateUserGameDto } from './dto/update-user-game.dto';
import { GamesService } from './games.service';

@UseGuards(JwtAuthGuard)
@Controller()
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get('games')
  listGames(@Query('q') q?: string, @Query('platform') platform?: string) {
    return this.gamesService.listGames(q, platform);
  }

  @Post('games/detect')
  detect(@Req() req: Request & { user: JwtPayload }, @Body() dto: DetectDto) {
    return this.gamesService.detect(req.user.sub, dto);
  }

  @Get('games/:id')
  getGame(@Param('id') id: string) {
    return this.gamesService.getGame(id);
  }

  @Get('users/me/games')
  getMyGames(@Req() req: Request & { user: JwtPayload }) {
    return this.gamesService.getMyGames(req.user.sub);
  }

  @Post('users/me/games')
  addMyGame(@Req() req: Request & { user: JwtPayload }, @Body() dto: AddUserGameDto) {
    return this.gamesService.addMyGame(req.user.sub, dto);
  }

  @Patch('users/me/games/:gameId')
  updateMyGame(
    @Req() req: Request & { user: JwtPayload },
    @Param('gameId') gameId: string,
    @Body() dto: UpdateUserGameDto,
  ) {
    return this.gamesService.updateMyGame(req.user.sub, gameId, dto);
  }

  @Delete('users/me/games/:gameId')
  removeMyGame(@Req() req: Request & { user: JwtPayload }, @Param('gameId') gameId: string) {
    return this.gamesService.removeMyGame(req.user.sub, gameId);
  }
}
