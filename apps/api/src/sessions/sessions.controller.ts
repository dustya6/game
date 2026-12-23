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
import { CreateSessionDto, InviteDto, UpdateSessionDto } from './dto/session.dto';
import { SessionsService } from './sessions.service';

@UseGuards(JwtAuthGuard)
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  create(@Req() req: Request & { user: JwtPayload }, @Body() dto: CreateSessionDto) {
    return this.sessionsService.create(req.user.sub, dto);
  }

  @Get()
  list(@Req() req: Request & { user: JwtPayload }, @Query('gameId') gameId?: string, @Query('status') status?: string) {
    return this.sessionsService.list(req.user.sub, gameId, status);
  }

  @Get('mine')
  mine(@Req() req: Request & { user: JwtPayload }) {
    return this.sessionsService.listMine(req.user.sub);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.sessionsService.get(id);
  }

  @Post(':id/join')
  join(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.sessionsService.join(req.user.sub, id);
  }

  @Post(':id/leave')
  leave(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.sessionsService.leave(req.user.sub, id);
  }

  @Patch(':id')
  update(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: UpdateSessionDto) {
    return this.sessionsService.update(req.user.sub, id, dto);
  }

  @Post(':id/start')
  start(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.sessionsService.setStatus(req.user.sub, id, 'in_progress');
  }

  @Post(':id/finish')
  finish(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.sessionsService.setStatus(req.user.sub, id, 'finished');
  }

  @Post(':id/invite')
  invite(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: InviteDto) {
    return this.sessionsService.invite(req.user.sub, id, dto.userIds);
  }

  @Delete(':id')
  remove(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.sessionsService.remove(req.user.sub, id);
  }
}
