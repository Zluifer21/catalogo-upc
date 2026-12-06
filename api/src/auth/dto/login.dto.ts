import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin@prueba.local',
    maxLength: 255,
    description: 'Correo del usuario.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  username!: string;

  // bcrypt only reads the first 72 bytes; the cap also bounds the hashing work.
  @ApiProperty({
    example: 'Admin123!',
    maxLength: 128,
    description: 'Contraseña de desarrollo del README.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}
