import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CreateTournamentDto, MatchResultDto } from './dto/tournament.dto';
import { TournamentsService } from './tournaments.service';

@UseGuards(JwtAuthGuard)
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Post()
  create(@Req() req: Request & { user: JwtPayload }, @Body() dto: CreateTournamentDto) {
    return this.tournamentsService.create(req.user.sub, dto);
  }

  @Get()
  mine(@Req() req: Request & { user: JwtPayload }) {
    return this.tournamentsService.listMine(req.user.sub);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.tournamentsService.get(id);
  }

  @Post(':id/start')
  start(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.tournamentsService.start(req.user.sub, id);
  }
}

@UseGuards(JwtAuthGuard)
@Controller('matches')
export class MatchesController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Post(':id/result')
  result(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: MatchResultDto) {
    return this.tournamentsService.setResult(req.user.sub, id, Number(dto.score1), Number(dto.score2));
  }
}
