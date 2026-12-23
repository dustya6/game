import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Platform } from '@gamers-hub/shared-types';

export class DetectedGameDto {
  @IsEnum(Platform)
  platform!: Platform;

  @IsOptional()
  @IsString()
  externalId?: string;

  @IsString()
  name!: string;
}

export class DetectDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => DetectedGameDto)
  detected!: DetectedGameDto[];
}
