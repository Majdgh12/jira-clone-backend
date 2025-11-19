import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

export type Role = 'admin' | 'manager' | 'member';

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, select: false }) // exclude by default for safety
  password: string;

  @Prop({ enum: ['admin', 'manager', 'member'], default: 'member' })
  role: Role;
}

export const UserSchema = SchemaFactory.createForClass(User);
