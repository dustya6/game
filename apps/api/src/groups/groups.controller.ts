import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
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

  @Patch(':id')
  update(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: { name?: string }) {
    return this.groupsService.updateGroup(req.user.sub, id, dto.name);
  }

  @Post(':id/photo')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        cb(null, ['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(extname(file.originalname).toLowerCase()));
      },
      storage: diskStorage({
        destination: join(__dirname, '..', '..', '..', 'uploads'),
        filename: (_req, file, cb) => cb(null, randomUUID() + extname(file.originalname).toLowerCase()),
      }),
    }),
  )
  async uploadGroupPhoto(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Image requise (max 5 Mo)');
    }
    return this.groupsService.setGroupPhoto(req.user.sub, id, `/uploads/${file.filename}`);
  }

  @Post('polls/:pollId/vote')
  vote(@Req() req: Request & { user: JwtPayload }, @Param('pollId') pollId: string, @Body() dto: { optionId: string }) {
    return this.groupsService.vote(pollId, req.user.sub, dto.optionId);
  }

  @Post(':id/polls')
  createPoll(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: { question: string; options: string[] }) {
    return this.groupsService.createPoll(id, req.user.sub, dto.question ?? '', dto.options ?? []);
  }

  @Get(':id/polls')
  listPolls(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.groupsService.listPolls(id, req.user.sub);
  }

  @Get(':id/messages')
  messages(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.groupsService.listMessages(id, req.user.sub);
  }

  @Post(':id/messages')
  sendMessage(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string, @Body() dto: { content: string }) {
    return this.groupsService.addMessage(id, req.user.sub, dto.content ?? '');
  }

  @Post(':id/messages/file')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
      storage: diskStorage({
        destination: join(__dirname, '..', '..', '..', 'uploads'),
        filename: (_req, file, cb) => cb(null, randomUUID() + extname(file.originalname)),
      }),
    }),
  )
  async uploadFile(
    @Req() req: Request & { user: JwtPayload },
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Fichier manquant ou trop gros (max 10 Mo)');
    }
    const url = `/uploads/${file.filename}`;
    await this.groupsService.addFileMessage(id, req.user.sub, url, file.originalname);
    return { url, name: file.originalname };
  }

  @Delete(':id')
  remove(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.groupsService.remove(req.user.sub, id);
  }
}
