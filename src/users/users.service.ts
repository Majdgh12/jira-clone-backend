/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { User, UserDocument } from './schemas/user.schema/user.schema';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  // 🟢 Register new user (default role = member)
  async create(
    name: string,
    email: string,
    password: string,
    role: 'admin' | 'manager' | 'member' = 'member',
  ) {
    const exists = await this.userModel.findOne({ email });
    if (exists) throw new ConflictException('Email already in use');

    const hash = await bcrypt.hash(password, 10);
    const user = new this.userModel({ name, email, password: hash, role });
    await user.save();

    const obj = user.toObject();
    delete (obj as any).password; // never return password
    return obj;
  }

  // 🔍 Find user by email
  async findByEmail(email: string, withPassword = false) {
    const query = this.userModel.findOne({ email });
    if (withPassword) query.select('+password');
    return query.exec();
  }

  // 🔍 Find user by ID
  async findById(id: string) {
    const user = await this.userModel.findById(id).lean();
    if (!user) throw new NotFoundException('User not found');

    delete (user as any).password;
    return user;
  }

  // 🧩 NEW: Update user role (admin only)
  async updateUserRole(id: string, newRole: 'admin' | 'manager' | 'member') {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('User not found');

    user.role = newRole;
    await user.save();

    const updated = user.toObject();
    delete (updated as any).password;

    return {
      message: `Role updated to ${newRole}`,
      user: {
        id: updated._id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
      },
    };
  }

  // (Optional) 🧾 Get all users — useful for admin dashboard
  async findAll() {
    const users = await this.userModel.find().select('-password').lean();
    return users;
  }
}
