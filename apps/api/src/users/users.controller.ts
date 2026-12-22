import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@Req() req: Request & { user: JwtPayload }) {
    return this.usersService.getProfile(req.user.sub);
  }

  @Get(':id')
  profile(@Param('id') id: string) {
    return this.usersService.getProfile(id);
  }

  @Get(':id/compare')
  compare(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Query('with') withId?: string) {
    return this.usersService.compare(withId === 'me' ? req.user.sub : id, id === 'me' ? req.user.sub : id);
  }
}
