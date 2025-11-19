// src/ai/ai.controller.ts
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-return */

import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('productivity')
  getProductivity(@Req() req: any) {
    return this.aiService.getProductivityTrends(req.user.sub, req.user.role);
  }

  @Get('bottlenecks')
  getBottlenecks(@Req() req: any) {
    return this.aiService.detectBottlenecks(req.user.sub, req.user.role);
  }

  @Get('workload')
  getWorkload(@Req() req: any) {
    return this.aiService.getWorkload(req.user.sub, req.user.role);
  }

  @Get('forecast')
  getForecast(@Req() req: any) {
    return this.aiService.getForecast(req.user.sub, req.user.role);
  }

  @Get('risk-map')
  getRiskMap(@Req() req: any) {
    return this.aiService.getRiskMap(req.user.sub, req.user.role);
  }

  @Get('activity')
  getActivity(@Req() req: any) {
    return this.aiService.getActivitySummary(req.user.sub, req.user.role);
  }

  // Per-project AI summary (already scoped by ProjectsService & IssuesService)
  @Get('project/:projectId/summary')
  getProjectSummary(@Param('projectId') projectId: string, @Req() req: any) {
    return this.aiService.projectSummary(
      projectId,
      req.user.sub,
      req.user.role,
    );
  }
}
