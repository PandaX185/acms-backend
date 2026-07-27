import {
  Controller, Get, Post, Patch, Param, Query, UseGuards, Req, Body, ParseUUIDPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { NotificationsService } from './notifications.service';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class NotificationsController {
  constructor(private service: NotificationsService) {}

  @Get()
  findAll(@Req() req: any, @Query('unread') unread?: string) {
    return this.service.findAll(req.user.id, unread === 'true');
  }

  @Get('unread-count')
  getUnreadCount(@Req() req: any) {
    return this.service.getUnreadCount(req.user.id);
  }

  @Post()
  @Roles('admin')
  create(
    @Body() body: { userId: string; type: string; title: string; message: string; metadata?: any },
  ) {
    return this.service.create(body.userId, body.type, body.title, body.message, body.metadata);
  }

  @Patch(':id/read')
  markAsRead(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.markAsRead(id, req.user.id);
  }

  @Patch('read-all')
  markAllAsRead(@Req() req: any) {
    return this.service.markAllAsRead(req.user.id);
  }
}
