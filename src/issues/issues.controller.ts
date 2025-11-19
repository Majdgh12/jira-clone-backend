/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/guards/roles.guard';
import { IssuesService } from './issues.service';
import { Types } from 'mongoose';

@Controller('issues')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Roles('admin', 'manager')
  @Post()
  async create(
    @Body()
    body: {
      title: string;
      description?: string;
      projectId: string;
      assignee?: string;
      priority?: 'low' | 'medium' | 'high';
    },
    @Req() req: any,
  ) {
    return this.issuesService.create(
      {
        title: body.title,
        description: body.description,
        projectId: new Types.ObjectId(body.projectId),
        assignee: body.assignee ? new Types.ObjectId(body.assignee) : undefined,
        priority: body.priority,
      },
      req.user.role,
    );
  }

  // ⛔ FIXED: More explicit route so it does not conflict with "view/:id"
  // ⛔ FIXED: This is the route frontend must call to list issues
  @Get('project/:projectId')
  async findAll(@Param('projectId') projectId: string, @Req() req: any) {
    return this.issuesService.findAll(projectId, req.user.sub, req.user.role);
  }

  @Get('view/:id')
  async findOne(@Param('id') id: string) {
    return this.issuesService.findOne(id);
  }

  @Roles('admin', 'manager', 'member')
  @Put(':id')
  async update(@Param('id') id: string, @Body() body, @Req() req: any) {
    return this.issuesService.update(id, body, req.user.sub, req.user.role);
  }

  @Roles('admin', 'manager')
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    return this.issuesService.remove(id, req.user.sub, req.user.role);
  }

  @Roles('admin', 'manager', 'member')
  @Post(':id/start')
  async start(@Param('id') id: string, @Req() req: any) {
    return this.issuesService.startTimer(id, req.user.sub, req.user.role);
  }

  @Roles('admin', 'manager', 'member')
  @Post(':id/stop')
  async stop(@Param('id') id: string, @Req() req: any) {
    return this.issuesService.stopTimer(id, req.user.sub, req.user.role);
  }
}
