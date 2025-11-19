/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema/user.schema';
import { Project, ProjectDocument } from '../projects/schemas/project.schema';
import { Issue, IssueDocument } from '../issues/schemas/issue.schema';

interface ProjectSummary {
  name: string;
  issues: number;
  totalTrackedHours: number;
}

interface ManagerSummary {
  manager: string;
  projectCount: number;
  projects: ProjectSummary[];
}

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Project.name) private projectModel: Model<ProjectDocument>,
    @InjectModel(Issue.name) private issueModel: Model<IssueDocument>,
  ) {}

  async getSystemSummary() {
    // 🧮 Users summary
    const users = await this.userModel.find();
    const totalUsers = users.length;

    const roles = users.reduce(
      (acc, u) => {
        acc[u.role] = (acc[u.role] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    // 🧱 Projects grouped by manager
    const managers = await this.userModel.find({ role: 'manager' });
    const projects: ManagerSummary[] = [];

    for (const m of managers) {
      const mgrProjects = await this.projectModel.find({ owner: m._id });
      const mgrSummary: ProjectSummary[] = [];

      for (const p of mgrProjects) {
        const issues = await this.issueModel.find({ projectId: p._id });
        const totalTracked = issues.reduce(
          (sum, i) => sum + (i.totalTracked || 0),
          0,
        );

        mgrSummary.push({
          name: p.name,
          issues: issues.length,
          totalTrackedHours: +(totalTracked / 60).toFixed(2),
        });
      }

      projects.push({
        manager: m.email,
        projectCount: mgrProjects.length,
        projects: mgrSummary,
      });
    }

    // 🕒 Active timers overview
    const activeIssues = await this.issueModel
      .find({ isRunning: true })
      .populate('assignee', 'email name')
      .populate('projectId', 'name')
      .lean();

    const activeTimers = activeIssues.map((issue: any) => {
      const now = new Date();
      const startedAt = issue.startedAt ? new Date(issue.startedAt) : now;
      const minutesRunning = Math.floor(
        (now.getTime() - startedAt.getTime()) / 60000,
      );

      return {
        issueTitle: issue.title,
        project: issue.projectId?.name ?? 'Unknown',
        assignee: issue.assignee?.email ?? 'Unassigned',
        startedAt: issue.startedAt,
        minutesRunning,
      };
    });
    // 📊 Member productivity
    const members = await this.userModel.find({ role: 'member' });
    const membersProductivity: { member: string; totalTrackedHours: number }[] = [];


    for (const m of members) {
      const memberIssues = await this.issueModel.find({ assignee: m._id });
      const totalTracked = memberIssues.reduce(
        (sum, i) => sum + (i.totalTracked || 0),
        0,
      );

      membersProductivity.push({
        member: m.email,
        totalTrackedHours: +(totalTracked / 60).toFixed(2),
      });
    }

    return {
      totalUsers,
      roles,
      projects,
      activeTimers,
      membersProductivity, // 🆕 included here
    };
  }
}
