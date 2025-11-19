import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProjectDocument = Project & Document;

@Schema({ timestamps: true })
export class Project {
  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  owner: Types.ObjectId;

  // ⭐ NEW: Admin can assign members
  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  members: Types.ObjectId[];

  // ⭐ PROJECT ROLES LIST
  @Prop([
    {
      userId: { type: Types.ObjectId, ref: 'User', required: true },
      role: { type: String, enum: ['manager', 'member'], required: true },
    },
  ])
  projectRoles: Array<{ userId: Types.ObjectId; role: string }>;

  @Prop([
    {
      email: { type: String, required: true },
      status: {
        type: String,
        enum: ['pending', 'accepted'],
        default: 'pending',
      },
      invitedBy: { type: Types.ObjectId, ref: 'User' },
    },
  ])
  invitations: Array<{
    email: string;
    status: string;
    invitedBy: Types.ObjectId;
  }>;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);
