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
import { CourseOfferingsService } from './course-offerings.service';
import { CreateCourseOfferingDto, UpdateCourseOfferingDto } from './dto/course-offering.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';
import type { Request } from 'express';

@Controller('course-offerings')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class CourseOfferingsController {
  constructor(private offeringsService: CourseOfferingsService) {}

  @Get('my')
  findMine(@Req() req: Request) {
    const user = (req as any).user;
    return this.offeringsService.findMine(user.id);
  }

  @Get()
  @Roles('admin')
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('subjectId') subjectId?: string,
    @Query('programType') programType?: string,
    @Query('language') language?: string,
    @Query('deliveryType') deliveryType?: string,
    @Query('instructorId') instructorId?: string,
    @Query('search') search?: string,
  ) {
    return this.offeringsService.findAll({
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 50,
      subjectId,
      programType,
      language,
      deliveryType,
      instructorId,
      search,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.offeringsService.findOne(id);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateCourseOfferingDto) {
    return this.offeringsService.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCourseOfferingDto) {
    return this.offeringsService.update(id, dto);
  }

  @Patch(':id/instructor')
  @Roles('admin')
  assignInstructor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('instructorId') instructorId: string | null,
  ) {
    return this.offeringsService.assignInstructor(id, instructorId);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.offeringsService.remove(id);
  }
}
