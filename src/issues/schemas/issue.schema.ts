import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Issue {
  @Prop({ required: true })
  title: string;

  @Prop()
  description: string;

  @Prop({ enum: ['open', 'in-progress', 'on_hold', 'done'], default: 'open' })
  status: 'open' | 'in-progress' | 'on_hold' | 'done';

  @Prop({ enum: ['low', 'medium', 'high'], default: 'medium' })
  priority: 'low' | 'medium' | 'high';

  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  assignee: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  totalTracked: number;

  @Prop({ type: Boolean, default: false })
  isRunning: boolean;

  @Prop({ type: Date, default: null })
  startedAt: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type IssueDocument = Issue & Document;
export const IssueSchema = SchemaFactory.createForClass(Issue);
