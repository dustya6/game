import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import { Request } from 'express';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch('me')
  updateMe(@Req() req: Request & { user: JwtPayload }, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateMe(req.user.sub, dto);
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        cb(null, IMAGE_EXT.includes(extname(file.originalname).toLowerCase()));
      },
      storage: diskStorage({
        destination: join(__dirname, '..', '..', '..', 'uploads'),
        filename: (_req, file, cb) => cb(null, randomUUID() + extname(file.originalname).toLowerCase()),
      }),
    }),
  )
  async uploadAvatar(@Req() req: Request & { user: JwtPayload }, @UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Image requise (png, jpg, gif, webp — max 5 Mo)');
    }
    return this.usersService.setAvatar(req.user.sub, `/uploads/${file.filename}`);
  }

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
