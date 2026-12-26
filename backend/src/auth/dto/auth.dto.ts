import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class SignupCoachDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password!: string;

  @IsString()
  @IsNotEmpty({ message: 'Coach full name is required' })
  fullName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Academy name is required' })
  academyName!: string;
}

export class JoinRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'Invite code is required' })
  inviteCode!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  fullName!: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password!: string;
}
