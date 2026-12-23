import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { AddFriendDto } from './dto/add-friend.dto';
import { FriendsService } from './friends.service';

@UseGuards(JwtAuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get()
  list(@Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.listFriends(req.user.sub);
  }

  @Get('pending')
  pending(@Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.listPending(req.user.sub);
  }

  @Get('activity')
  activity(@Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.activity(req.user.sub);
  }

  @Post()
  add(@Req() req: Request & { user: JwtPayload }, @Body() dto: AddFriendDto) {
    return this.friendsService.sendRequest(req.user.sub, dto.username);
  }

  @Post(':id/accept')
  accept(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.friendsService.accept(req.user.sub, id);
  }

  @Post(':id/block')
  block(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.friendsService.block(req.user.sub, id);
  }

  @Delete(':id')
  remove(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.friendsService.remove(req.user.sub, id);
  }
}
