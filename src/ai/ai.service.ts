// src/ai/ai.service.ts
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoogleGenerativeAI } from '@google/generative-ai';

import { Issue, IssueDocument } from '../issues/schemas/issue.schema';
import { Project, ProjectDocument } from '../projects/schemas/project.schema';
import { User, UserDocument } from '../users/schemas/user.schema/user.schema';

import { ProjectsService } from '../projects/projects.service';
import { IssuesService } from '../issues/issues.service';

@Injectable()
export class AiService {
  private model: any;

  constructor(
    @InjectModel(Issue.name) private issueModel: Model<IssueDocument>,
    @InjectModel(Project.name) private projectModel: Model<ProjectDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,

    private readonly projectsService: ProjectsService,
    private readonly issuesService: IssuesService,
  ) {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    this.model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  }

  // ---------------------------------------------------
  // 🔹 Helper: projects visible to this user
  // ---------------------------------------------------
  private async getUserProjects(userId: string, role: string): Promise<any[]> {
    // Re-use your existing access logic in ProjectsService
    return (await this.projectsService.findAllByUser(
      userId,
      role,
    )) as unknown as any[];
  }

  // ---------------------------------------------------
  // 📊 PRODUCTIVITY TRENDS (scoped by user)
  // ---------------------------------------------------
  async getProductivityTrends(userId: string, role: string) {
    const now = new Date();
    const lastWeek = new Date(now);
    lastWeek.setDate(now.getDate() - 7);

    const projects = await this.getUserProjects(userId, role);

    const results: {
      project: string;
      thisWeekHours: number;
      lastWeekHours: number;
      change: number;
      summary: string;
    }[] = [];

    for (const project of projects) {
      const thisWeek = await this.issueModel.find({
        projectId: project._id,
        updatedAt: { $gte: lastWeek },
      });

      const lastWeekIssues = await this.issueModel.find({
        projectId: project._id,
        updatedAt: { $lt: lastWeek },
      });

      const t1 = thisWeek.reduce((sum, i) => sum + (i.totalTracked ?? 0), 0);
      const t2 = lastWeekIssues.reduce(
        (sum, i) => sum + (i.totalTracked ?? 0),
        0,
      );

      const change = t2 > 0 ? ((t1 - t2) / t2) * 100 : t1 > 0 ? 100 : 0;

      const prompt = `
      Productivity report for project "${project.name}":
      - This week: ${(t1 / 60).toFixed(1)} hours
      - Last week: ${(t2 / 60).toFixed(1)} hours
      - Change: ${change.toFixed(1)}%

      Write a short 2–3 sentence analysis.
      `;

      try {
        const result = await this.model.generateContent(prompt);
        results.push({
          project: project.name,
          thisWeekHours: +(t1 / 60).toFixed(1),
          lastWeekHours: +(t2 / 60).toFixed(1),
          change: +change.toFixed(1),
          summary: result.response.text().trim(),
        });
      } catch {
        results.push({
          project: project.name,
          thisWeekHours: +(t1 / 60).toFixed(1),
          lastWeekHours: +(t2 / 60).toFixed(1),
          change: +change.toFixed(1),
          summary: '[AI unavailable] Could not generate summary.',
        });
      }
    }

    return { projects: results };
  }

  // ---------------------------------------------------
  // 🚨 BOTTLENECKS (scoped)
  // ---------------------------------------------------
  async detectBottlenecks(userId: string, role: string) {
    const projects = await this.getUserProjects(userId, role);
    const projectIds = projects.map((p: any) => p._id);

    if (projectIds.length === 0) {
      return { total: 0, bottlenecks: [], summary: 'No projects found.' };
    }

    const issues = await this.issueModel
      .find({
        status: { $ne: 'done' },
        projectId: { $in: projectIds },
      })
      .populate('projectId', 'name')
      .populate('assignee', 'email')
      .lean();

    const bottlenecks = issues
      .filter((i: any) => {
        const created = new Date(i.createdAt ?? new Date());
        const age = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);

        return age > 5 || (i.priority === 'high' && age > 2);
      })
      .map((i: any) => {
        const created = new Date(i.createdAt ?? new Date());
        return {
          project: i.projectId?.name ?? 'Unknown',
          issue: i.title,
          assignee: i.assignee?.email ?? 'Unassigned',
          priority: i.priority,
          ageDays: Math.round(
            (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24),
          ),
          status: i.status,
        };
      });

    const prompt = `
Analyze these bottlenecks and provide a short summary with concrete recommendations:

${JSON.stringify(bottlenecks, null, 2)}
    `;

    const result =
      bottlenecks.length > 0 ? await this.model.generateContent(prompt) : null;

    return {
      total: bottlenecks.length,
      bottlenecks,
      summary:
        result?.response?.text()?.trim() ??
        'No major bottlenecks detected for your projects.',
    };
  }

  // ---------------------------------------------------
  // 🧠 PROJECT SUMMARY (per project, already scoped)
  // ---------------------------------------------------
  async projectSummary(projectId: string, userId: string, role: string) {
    const project: any = await this.projectsService.findOne(
      projectId,
      userId,
      role,
    );
    const issues: any[] = await this.issuesService.findAll(
      projectId,
      userId,
      role,
    );

    const payload = {
      project: {
        id: project._id?.toString?.() ?? String(project._id),
        name: project.name,
        description: project.description,
        owner: project.owner?.name || project.owner?.email || 'Unknown',
      },
      issues: issues.map((i: any) => ({
        id: i._id?.toString?.() ?? String(i._id),
        title: i.title,
        status: i.status,
        priority: i.priority,
        assignee: i.assignee?.name || i.assignee?.email || 'Unassigned',
        totalTrackedMinutes: i.totalTracked ?? 0,
      })),
    };

    const prompt = `
You are an AI assistant inside a Jira-like tool.

Given this JSON about a single project and its issues, write a short, clear summary for the project owner.

Focus on:
- What this project is about (1 sentence)
- Issue overview (counts of open / in-progress / done)
- Any high priority or risky issues
- Short suggestion (1 line)

Return 3–6 sentences maximum, no bullet points.

JSON:
${JSON.stringify(payload, null, 2)}
    `;

    const result = await this.model.generateContent(prompt);

    return { summary: result.response.text().trim() };
  }

  // ---------------------------------------------------
  // 👥 WORKLOAD BALANCE (scoped)
  // ---------------------------------------------------
  async getWorkload(userId: string, role: string) {
    const projects = await this.getUserProjects(userId, role);
    const projectIds = projects.map((p: any) => p._id);

    if (projectIds.length === 0) {
      return { members: [], aiSummary: 'No workload: no projects found.' };
    }

    const issues: any[] = await this.issueModel
      .find({
        status: { $ne: 'done' },
        projectId: { $in: projectIds },
      })
      .populate('assignee', 'name email role')
      .lean();

    const map = new Map<
      string,
      {
        id: string;
        name: string;
        email: string;
        totalIssues: number;
        highPriority: number;
        openIssues: number;
      }
    >();

    for (const i of issues) {
      const assignee = i.assignee;
      const key = assignee?._id?.toString?.() ?? 'unassigned';

      if (!map.has(key)) {
        map.set(key, {
          id: key,
          name: assignee?.name ?? 'Unassigned',
          email: assignee?.email ?? '',
          totalIssues: 0,
          highPriority: 0,
          openIssues: 0,
        });
      }

      const entry = map.get(key)!;
      entry.totalIssues++;
      if (i.priority === 'high') entry.highPriority++;
      if (i.status !== 'done') entry.openIssues++;
    }

    const members = Array.from(map.values());

    const prompt = `
You are an AI project manager. Here is workload data per member:

${JSON.stringify(members, null, 2)}

Explain:
- Who is overloaded
- Who is underutilized
- One concrete suggestion to rebalance work

Write 3–5 sentences.
    `;

    const result =
      members.length > 0 ? await this.model.generateContent(prompt) : null;

    return {
      members,
      aiSummary:
        result?.response?.text()?.trim() ??
        'No workload detected: no active issues in your projects.',
    };
  }

  // ---------------------------------------------------
  // 🔮 GLOBAL FORECAST (scoped)
  // ---------------------------------------------------
  async getForecast(userId: string, role: string) {
    const projects = await this.getUserProjects(userId, role);
    const projectIds = projects.map((p: any) => p._id);

    if (projectIds.length === 0) {
      return {
        totalOpenIssues: 0,
        totalDoneIssues: 0,
        avgCycleTimeDays: 0,
        etaDays: 0,
        aiSummary: 'No projects found for forecast.',
      };
    }

    const issues: any[] = await this.issueModel
      .find({ projectId: { $in: projectIds } })
      .lean();

    const done = issues.filter(
      (i) => i.status === 'done' && i.createdAt && i.updatedAt,
    );
    const open = issues.filter((i) => i.status !== 'done');

    let avgCycle = 0;
    if (done.length > 0) {
      const totalDays = done.reduce((sum, i) => {
        const created = new Date(i.createdAt);
        const updated = new Date(i.updatedAt);
        const days =
          (updated.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
        return sum + days;
      }, 0);
      avgCycle = totalDays / done.length;
    }

    const etaDays =
      avgCycle > 0 ? Math.round(open.length * avgCycle) : open.length * 2;

    const payload = {
      totalOpenIssues: open.length,
      totalDoneIssues: done.length,
      avgCycleTimeDays: +avgCycle.toFixed(1),
      etaDays,
    };

    const prompt = `
You are an AI project planner.

Given this global data:
${JSON.stringify(payload, null, 2)}

Explain in 3–5 sentences:
- How healthy is the current pace
- Rough estimate when most work will be completed
- One recommendation to improve predictability.
    `;

    const result =
      issues.length > 0 ? await this.model.generateContent(prompt) : null;

    return {
      ...payload,
      aiSummary:
        result?.response?.text()?.trim() ??
        'Not enough data yet to build a strong forecast.',
    };
  }

  // ---------------------------------------------------
  // ⚠️ RISK MAP (scoped)
  // ---------------------------------------------------
  async getRiskMap(userId: string, role: string) {
    const projects = await this.getUserProjects(userId, role);
    const projectIds = projects.map((p: any) => p._id);

    if (projectIds.length === 0) {
      return {
        critical: [],
        risky: [],
        stale: [],
        ok: [],
        aiSummary: 'No projects found to analyse risk.',
      };
    }

    const issues: any[] = await this.issueModel
      .find({
        status: { $ne: 'done' },
        projectId: { $in: projectIds },
      })
      .populate('projectId', 'name')
      .populate('assignee', 'email')
      .lean();

    const critical: any[] = [];
    const risky: any[] = [];
    const stale: any[] = [];
    const ok: any[] = [];

    for (const i of issues) {
      const created = new Date(i.createdAt ?? new Date());
      const ageDays = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);

      const base = {
        id: i._id?.toString?.() ?? String(i._id),
        title: i.title,
        project: i.projectId?.name ?? 'Unknown',
        assignee: i.assignee?.email ?? 'Unassigned',
        priority: i.priority,
        status: i.status,
        ageDays: Math.round(ageDays),
      };

      if (i.priority === 'high' && ageDays > 5) critical.push(base);
      else if (i.priority === 'high' && ageDays > 2) risky.push(base);
      else if (ageDays > 10) stale.push(base);
      else ok.push(base);
    }

    const payload = { critical, risky, stale, ok };

    const prompt = `
You are an AI risk analyst.

Here is a risk map:
${JSON.stringify(payload, null, 2)}

Summarize in 3–5 sentences:
- Where the biggest risks are
- Which kind of issues need attention first
- One concrete next step.
    `;

    const result =
      issues.length > 0 ? await this.model.generateContent(prompt) : null;

    return {
      ...payload,
      aiSummary:
        result?.response?.text()?.trim() ??
        'No significant risks found for your visible projects.',
    };
  }

  // ---------------------------------------------------
  // 📅 7-DAY ACTIVITY SUMMARY (scoped)
  // ---------------------------------------------------
  async getActivitySummary(userId: string, role: string) {
    const projects = await this.getUserProjects(userId, role);
    const projectIds = projects.map((p: any) => p._id);

    if (projectIds.length === 0) {
      return {
        issuesCreated: 0,
        issuesCompleted: 0,
        hoursTracked: 0,
        aiSummary: 'No recent activity: no projects found.',
      };
    }

    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);

    const recentIssues: any[] = await this.issueModel
      .find({
        createdAt: { $gte: weekAgo },
        projectId: { $in: projectIds },
      })
      .lean();

    const completedRecently: any[] = await this.issueModel
      .find({
        status: 'done',
        updatedAt: { $gte: weekAgo },
        projectId: { $in: projectIds },
      })
      .lean();

    const trackedMinutes = recentIssues.reduce(
      (sum, i) => sum + (i.totalTracked ?? 0),
      0,
    );

    const payload = {
      issuesCreated: recentIssues.length,
      issuesCompleted: completedRecently.length,
      hoursTracked: +(trackedMinutes / 60).toFixed(1),
    };

    const prompt = `
You are an AI project analyst.

Here is the last 7-day activity:
${JSON.stringify(payload, null, 2)}

Write a 3–4 sentence weekly summary: are we speeding up, slowing down, or stable?
    `;

    const result =
      recentIssues.length > 0 || completedRecently.length > 0
        ? await this.model.generateContent(prompt)
        : null;

    return {
      ...payload,
      aiSummary:
        result?.response?.text()?.trim() ??
        'Very low activity in the last 7 days on your projects.',
    };
  }
}
