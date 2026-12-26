import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JoinRequestDto, LoginDto, SignupCoachDto } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup-coach')
  signupCoach(@Body() dto: SignupCoachDto) {
    return this.authService.signupCoach(dto);
  }

  @Post('join-request')
  joinRequest(@Body() dto: JoinRequestDto) {
    return this.authService.joinRequest(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout() {
    return { success: true, message: 'Logged out successfully' };
  }

  @Get('request-status')
  getRequestStatus(@Query('email') email: string) {
    return this.authService.getRequestStatus(email);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: AuthUserPayload) {
    return this.authService.getMe(user.userId);
  }
}
