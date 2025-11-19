import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class ProjectInvitation {
  @Prop({ required: true })
  email: string;

  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  invitedBy: Types.ObjectId;

  @Prop({
    enum: ['pending', 'accepted', 'declined'],
    default: 'pending',
  })
  status: string;
}

export type ProjectInvitationDocument = ProjectInvitation & Document;

export const ProjectInvitationSchema =
  SchemaFactory.createForClass(ProjectInvitation);
