/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Issue, IssueDocument } from './schemas/issue.schema';
import { ProjectsService } from '../projects/projects.service';

@Injectable()
export class IssuesService {
  constructor(
    @InjectModel(Issue.name) private issueModel: Model<IssueDocument>,
    private readonly projectsService: ProjectsService,
  ) {}

  // CREATE ISSUE
  async create(data: Partial<Issue>, userRole: string) {
    // Auto-attach assignee to project members (admin-level)
    if (data.assignee && data.projectId) {
      await this.projectsService.addMember(
        data.projectId.toString(),
        data.assignee.toString(),
        'admin',
      );
    }

    const issue = new this.issueModel(data);
    return issue.save();
  }

  async findAll(projectId: string, userId: string, role: string) {
    const pid = new Types.ObjectId(projectId);

    await this.projectsService.findOne(projectId, userId, role);

    if (role === 'admin' || role === 'manager') {
      return this.issueModel
        .find({ projectId: pid })
        .populate('assignee', 'name email role')
        .lean();
    }

    return this.issueModel
      .find({ projectId: pid, assignee: userId })
      .populate('assignee', 'name email role')
      .lean();
  }

  async findOne(id: string) {
    const issue = await this.issueModel
      .findById(id)
      .populate('assignee', 'name email role')
      .lean();

    if (!issue) throw new NotFoundException('Issue not found');
    return issue;
  }

  async update(
    id: string,
    updateData: Partial<Issue>,
    userId: string,
    role: string,
  ) {
    const issue = await this.issueModel.findById(id);
    if (!issue) throw new NotFoundException('Issue not found');

    if (role === 'member' && issue.assignee?.toString() !== userId) {
      throw new ForbiddenException(
        'You can only update issues assigned to you',
      );
    }

    Object.assign(issue, updateData);
    return issue.save();
  }

  async remove(id: string, userId: string, role: string) {
    const issue = await this.issueModel.findById(id);
    if (!issue) throw new NotFoundException('Issue not found');

    if (role !== 'admin' && role !== 'manager') {
      throw new ForbiddenException('You cannot delete issues');
    }

    await this.issueModel.findByIdAndDelete(id);
    return { message: 'Issue deleted successfully' };
  }

  async startTimer(id: string, userId: string, role: string) {
    const issue = await this.issueModel.findById(id);
    if (!issue) throw new NotFoundException('Issue not found');

    if (role === 'member' && issue.assignee?.toString() !== userId) {
      throw new ForbiddenException('You are not assigned to this issue');
    }

    if (issue.isRunning) return issue;

    issue.isRunning = true;
    issue.startedAt = new Date();
    return issue.save();
  }

  async stopTimer(id: string, userId: string, role: string) {
    const issue = await this.issueModel.findById(id);
    if (!issue) throw new NotFoundException('Issue not found');

    if (role === 'member' && issue.assignee?.toString() !== userId) {
      throw new ForbiddenException('You are not assigned to this issue');
    }

    if (!issue.isRunning || !issue.startedAt) return issue;

    const now = new Date();
    const minutes = (now.getTime() - issue.startedAt.getTime()) / 60000;

    issue.totalTracked += minutes;
    issue.isRunning = false;
    issue.startedAt = null;

    return issue.save();
  }
}
