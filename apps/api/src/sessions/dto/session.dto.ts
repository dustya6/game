import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateSessionDto {
  @IsString()
  name!: string;

  @IsUUID()
  gameId!: string;

  @IsInt()
  @Min(2)
  @Max(64)
  maxPlayers!: number;

  @IsOptional()
  @IsString()
  scheduledAt?: string;
}

export class UpdateSessionDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(64)
  maxPlayers?: number;
}

export class InviteDto {
  @IsUUID('4', { each: true })
  userIds!: string[];
}
