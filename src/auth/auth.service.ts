/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/prefer-as-const */
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    private users: UsersService,
    private jwt: JwtService,
  ) {}

  async register(
    name: string,
    email: string,
    password: string,
    _role?: 'admin' | 'manager' | 'member', // we ignore whatever user sends
  ) {
    // 👇 Force everyone to register as member
    const defaultRole: 'member' = 'member';
    const user = await this.users.create(name, email, password, defaultRole);
    return user;
  }

  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email, true);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const payload = {
      sub: (user as any)._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    };

    const token = await this.jwt.signAsync(payload);
    return {
      token,
      user: {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        name: payload.name,
      },
    };
  }
}
