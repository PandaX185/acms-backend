import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SchedulingService } from './scheduling.service';
import { ProposeScheduleDto, CheckConflictsDto } from './dto/scheduling.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';

@Controller('scheduling')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('admin')
export class SchedulingController {
  constructor(private schedulingService: SchedulingService) {}

  @Post('propose')
  proposeSchedule(@Body() dto: ProposeScheduleDto) {
    return this.schedulingService.proposeSchedule(dto);
  }

  @Post('conflicts')
  checkConflicts(@Body() dto: CheckConflictsDto) {
    return this.schedulingService.checkConflicts(dto);
  }

  @Get('instructor/:id')
  getInstructorSchedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('semesterStart') semesterStart?: string,
    @Query('semesterEnd') semesterEnd?: string,
  ) {
    return this.schedulingService.getInstructorSchedule(id, semesterStart, semesterEnd);
  }
}
