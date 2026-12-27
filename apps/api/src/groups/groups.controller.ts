import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { AddMemberDto, CreateGroupDto } from './dto/group.dto';
import { GroupsService } from './groups.service';

@UseGuards(JwtAuthGuard)
@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  @Post()
  create(@Req() req: Request & { user: JwtPayload }, @Body() dto: CreateGroupDto) {
    return this.groupsService.create(req.user.sub, dto.name);
  }

  @Get()
  mine(@Req() req: Request & { user: JwtPayload }) {
    return this.groupsService.listMine(req.user.sub);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.groupsService.get(id);
  }

  @Post(':id/members')
  addMember(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: AddMemberDto) {
    return this.groupsService.addMember(req.user.sub, id, dto.userId);
  }

  @Delete(':id/members/:userId')
  removeMember(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Param('userId') userId: string) {
    return this.groupsService.removeMember(req.user.sub, id, userId);
  }

  @Get(':id/messages')
  messages(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.groupsService.listMessages(id, req.user.sub);
  }

  @Post(':id/messages')
  sendMessage(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: { content: string }) {
    return this.groupsService.addMessage(id, req.user.sub, dto.content ?? '');
  }

  @Delete(':id')
  remove(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.groupsService.remove(req.user.sub, id);
  }
}
