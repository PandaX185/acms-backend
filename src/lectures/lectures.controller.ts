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
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LecturesService } from './lectures.service';
import { CreateLectureDto, UpdateLectureDto, BulkGenerateDto } from './dto/lecture.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';

@Controller('lectures')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('admin')
export class LecturesController {
  constructor(private lecturesService: LecturesService) {}

  @Get()
  findAll(
    @Query('courseOfferingId') courseOfferingId?: string,
    @Query('instructorId') instructorId?: string,
    @Query('status') status?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.lecturesService.findAll({
      courseOfferingId,
      instructorId,
      status,
      startDate,
      endDate,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.lecturesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateLectureDto) {
    return this.lecturesService.create(dto);
  }

  @Post('bulk-generate')
  bulkGenerate(@Body() dto: BulkGenerateDto) {
    return this.lecturesService.bulkGenerate(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLectureDto) {
    return this.lecturesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.lecturesService.remove(id);
  }
}
