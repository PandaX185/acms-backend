import {
  Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req, ParseUUIDPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RescheduleRequestsService } from './reschedule-requests.service';
import { CreateRescheduleRequestDto, ResolveRescheduleDto } from './dto/reschedule-request.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';

@Controller('reschedule-requests')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class RescheduleRequestsController {
  constructor(private service: RescheduleRequestsService) {}

  @Get()
  findAll(
    @Req() req: any,
    @Query('status') status?: string,
  ) {
    // Instructors only see their own requests
    if (req.user.role === 'instructor') {
      return this.service.getMyRequests(req.user.id);
    }
    return this.service.findAll({ status });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles('instructor')
  create(@Body() dto: CreateRescheduleRequestDto, @Req() req: any) {
    return this.service.create(dto, req.user.id);
  }

  @Patch(':id/resolve')
  @Roles('admin')
  resolve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveRescheduleDto, @Req() req: any) {
    return this.service.resolve(id, dto, req.user.id);
  }
}
