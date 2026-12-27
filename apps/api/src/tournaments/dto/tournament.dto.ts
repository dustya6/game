import { IsArray, IsIn, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateTournamentDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsUUID()
  gameId!: string;

  @IsIn(['single_elimination', 'round_robin'])
  format!: 'single_elimination' | 'round_robin';

  @IsArray()
  @IsUUID('4', { each: true })
  playerIds!: string[];
}

export class MatchResultDto {
  score1!: number;
  score2!: number;
}
