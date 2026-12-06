import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  username!: string;

  // bcrypt only reads the first 72 bytes; the cap also bounds the hashing work.
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}
