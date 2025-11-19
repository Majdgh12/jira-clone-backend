/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-return */

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Project, ProjectDocument } from './schemas/project.schema';
import {
  ProjectInvitation,
  ProjectInvitationDocument,
} from './schemas/project-invitation.schema';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project.name)
    private projectModel: Model<ProjectDocument>,

    @InjectModel(ProjectInvitation.name)
    private invitationModel: Model<ProjectInvitationDocument>,
  ) {}

  // --------------------
  // CREATE
  // --------------------
  async create(data: any) {
    return new this.projectModel({
      ...data,
      projectRoles: [{ userId: data.owner, role: 'manager' }],
      members: [],
    }).save();
  }

  // --------------------
  // LIST PROJECTS FOR USER
  // --------------------
  async findAllByUser(userId: string, role?: string) {
    const uid = new Types.ObjectId(userId);

    const filter =
      role === 'admin'
        ? {}
        : {
            $or: [
              { owner: uid },
              { members: uid },
              { 'projectRoles.userId': uid },
            ],
          };

    return this.projectModel
      .find(filter)
      .populate('owner', 'name email role') // ✅ FIX
      .populate('members', 'name email role') // ✅ FIX
      .populate('projectRoles.userId', 'name email role') // ✅ FIX
      .lean();
  }

  // --------------------
  // FIND ONE PROJECT
  // --------------------
  async findOne(id: string, userId: string, role?: string) {
    const pr = await this.projectModel
      .findById(id)
      .populate('owner', 'name email role') // ✅ FIX
      .populate('members', 'name email role') // ✅ FIX
      .populate('projectRoles.userId', 'name email role') // ✅ FIX
      .lean();

    if (!pr) throw new NotFoundException('Project not found');

    const isOwner = pr.owner._id.toString() === userId;
    const isMember = pr.members.some((m: any) => m._id.toString() === userId);
    const inRoles = pr.projectRoles.some(
      (r: any) => r.userId._id.toString() === userId,
    );

    if (!isOwner && !isMember && !inRoles && role !== 'admin') {
      throw new ForbiddenException();
    }

    return pr;
  }

  // --------------------
  // UPDATE & DELETE
  // --------------------
  async update(id: string, userId: string, body: any, role: string) {
    const pr = await this.projectModel.findById(id);
    if (!pr) throw new NotFoundException();

    if (role !== 'admin' && pr.owner.toString() !== userId) {
      throw new ForbiddenException();
    }

    Object.assign(pr, body);
    return pr.save();
  }

  async remove(id: string, userId: string, role: string) {
    const pr = await this.projectModel.findById(id);
    if (!pr) throw new NotFoundException();

    if (role !== 'admin' && pr.owner.toString() !== userId) {
      throw new ForbiddenException();
    }

    await pr.deleteOne();
    return { message: 'Project deleted' };
  }

  // --------------------
  // MEMBERS
  // --------------------
  async addMember(projectId: string, memberId: string, p0?: string) {
    const pr = await this.projectModel.findById(projectId);
    if (!pr) throw new NotFoundException();

    const exists = pr.members.some((x) => x.toString() === memberId);
    if (!exists) pr.members.push(new Types.ObjectId(memberId));

    return pr.save();
  }

  async removeMember(projectId: string, memberId: string) {
    const pr = await this.projectModel.findById(projectId);
    if (!pr) throw new NotFoundException();

    pr.members = pr.members.filter((x) => x.toString() !== memberId);
    return pr.save();
  }

  // --------------------
  // INVITATIONS
  // --------------------
  async inviteUser(projectId: string, email: string, inviterId: string) {
    return this.invitationModel.create({
      email,
      projectId,
      invitedBy: inviterId,
      status: 'pending',
    });
  }

  async myInvitations(email: string) {
    return this.invitationModel
      .find({ email, status: 'pending' })
      .populate('projectId', 'name')
      .populate('invitedBy', 'name email')
      .lean();
  }

  async acceptInvite(invId: string, userId: string) {
    const inv = await this.invitationModel.findById(invId);
    if (!inv) throw new NotFoundException('Invitation not found');

    inv.status = 'accepted';
    await inv.save();

    const pr = await this.projectModel.findById(inv.projectId);
    if (!pr) throw new NotFoundException('Project not found');

    const exists = pr.members.some((m) => m.toString() === userId);
    if (!exists) {
      pr.members.push(new Types.ObjectId(userId));
    }

    return pr.save();
  }

  async rejectInvite(invId: string) {
    return this.invitationModel.findByIdAndUpdate(invId, {
      status: 'declined',
    });
  }
}
