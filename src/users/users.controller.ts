/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/guards/roles.guard';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // 👤 Get logged-in user info
  @Get('me')
  async me(@Req() req: any) {
    // req.user is populated by JwtStrategy
    return this.usersService.findById(req.user.sub);
  }

  // 🧾 Get all users — admin only
  @Roles('admin')
  @Get()
  async findAll() {
    return this.usersService.findAll();
  }

  // ⚙️ Update user role — admin only
  @Roles('admin')
  @Put(':id/role')
  async updateUserRole(
    @Param('id') id: string,
    @Body() body: { role: 'admin' | 'manager' | 'member' },
  ) {
    return this.usersService.updateUserRole(id, body.role);
  }
}
