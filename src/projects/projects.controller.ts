/* eslint-disable ... */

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
import { ProjectsService } from './projects.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/guards/roles.guard';
import { Types } from 'mongoose';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  // --------------------
  // CRUD
  // --------------------
  @Roles('admin', 'manager')
  @Post()
  async create(@Body() body: any, @Req() req: any) {
    return this.projectsService.create({
      name: body.name,
      description: body.description,
      owner: new Types.ObjectId(req.user.sub),
    });
  }

  @Get()
  async findAll(@Req() req: any) {
    return this.projectsService.findAllByUser(req.user.sub, req.user.role);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: any) {
    return this.projectsService.findOne(id, req.user.sub, req.user.role);
  }

  @Roles('admin', 'manager')
  @Put(':id')
  async update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.projectsService.update(id, req.user.sub, body, req.user.role);
  }

  @Roles('admin', 'manager')
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    return this.projectsService.remove(id, req.user.sub, req.user.role);
  }

  // --------------------
  // MEMBER MANAGEMENT
  // --------------------
  @Roles('admin', 'manager')
  @Post(':id/members')
  async addMember(@Param('id') id: string, @Body() body: any) {
    return this.projectsService.addMember(id, body.memberId);
  }

  @Roles('admin', 'manager')
  @Delete(':id/members/:memberId')
  async removeMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
  ) {
    return this.projectsService.removeMember(id, memberId);
  }

  // --------------------
  // NEW — INVITATIONS
  // --------------------
  @Roles('admin', 'manager')
  @Post(':id/invite')
  async invite(
    @Param('id') projectId: string,
    @Body('email') email: string,
    @Req() req: any,
  ) {
    return this.projectsService.inviteUser(projectId, email, req.user.sub);
  }

  @Get('/invitations/me')
  async myInvitations(@Req() req: any) {
    return this.projectsService.myInvitations(req.user.email);
  }

  @Post('/invitations/:invId/accept')
  async accept(@Param('invId') invId: string, @Req() req: any) {
    return this.projectsService.acceptInvite(invId, req.user.sub);
  }

  @Post('/invitations/:invId/reject')
  async reject(@Param('invId') invId: string) {
    return this.projectsService.rejectInvite(invId);
  }
}
