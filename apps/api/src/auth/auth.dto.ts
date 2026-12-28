import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MESSAGE = `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;

export class LoginDto {
  @ApiProperty({ example: 'moi@exemple.ca' })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: "L'adresse courriel n'est pas valide." })
  @MaxLength(254)
  email: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Le mot de passe est obligatoire.' })
  @MaxLength(200)
  password: string;
}

export class SetupDto {
  @ApiProperty({ maxLength: 80 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Le nom est obligatoire.' })
  @MaxLength(80, { message: 'Le nom ne peut pas dépasser 80 caractères.' })
  displayName: string;

  @ApiProperty({ example: 'moi@exemple.ca' })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: "L'adresse courriel n'est pas valide." })
  @MaxLength(254)
  email: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, { message: PASSWORD_MESSAGE })
  @MaxLength(200)
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Le mot de passe actuel est obligatoire.' })
  @MaxLength(200)
  currentPassword: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, { message: PASSWORD_MESSAGE })
  @MaxLength(200)
  newPassword: string;
}

export class UserDto {
  @ApiProperty() displayName: string;
  @ApiProperty() email: string;
}

export class AuthStatusDto {
  @ApiProperty({ description: "Vrai tant qu'aucun compte n'existe sur cette instance." })
  setupRequired: boolean;

  @ApiProperty({ type: UserDto, nullable: true })
  user: UserDto | null;
}
