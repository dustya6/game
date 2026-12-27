import { IsInt, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateUserGameDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  platformAccount?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  level?: number;

  @IsOptional()
  @IsObject()
  stats?: Record<string, number | string | boolean>;
}
