import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LecturesService } from './lectures.service';
import { CreateLectureDto, UpdateLectureDto, BulkGenerateDto } from './dto/lecture.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';
import type { Request } from 'express';

@Controller('lectures')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class LecturesController {
  constructor(private lecturesService: LecturesService) {}

  @Get()
  findAll(
    @Req() req: Request,
    @Query('courseOfferingId') courseOfferingId?: string,
    @Query('instructorId') instructorId?: string,
    @Query('status') status?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('month') month?: string,
  ) {
    const user = (req as any).user;
    // Instructors only see their own lectures
    const effectiveInstructorId =
      user.role === 'instructor' ? user.id : instructorId;

    return this.lecturesService.findAll({
      courseOfferingId,
      instructorId: effectiveInstructorId,
      status,
      startDate,
      endDate,
      month,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.lecturesService.findOne(id);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateLectureDto) {
    return this.lecturesService.create(dto);
  }

  @Post('bulk-generate')
  @Roles('admin')
  bulkGenerate(@Body() dto: BulkGenerateDto) {
    return this.lecturesService.bulkGenerate(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLectureDto) {
    return this.lecturesService.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.lecturesService.remove(id);
  }
}
