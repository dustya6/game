import { IsString, MinLength } from 'class-validator';

export class AddFriendDto {
  @IsString()
  @MinLength(3)
  username!: string;
}
