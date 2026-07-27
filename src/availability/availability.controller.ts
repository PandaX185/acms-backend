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
import { AvailabilityService } from './availability.service';
import { CreateAvailabilityDto, UpdateAvailabilityDto } from './dto/availability.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';
import type { Request } from 'express';

@Controller('availability')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class AvailabilityController {
  constructor(private availabilityService: AvailabilityService) {}

  @Get()
  findAll(
    @Req() req: Request,
    @Query('instructorId') instructorId?: string,
    @Query('dayOfWeek') dayOfWeek?: string,
  ) {
    const user = (req as any).user;
    // Instructors only see their own availability
    const effectiveInstructorId =
      user.role === 'instructor' ? user.id : instructorId;

    return this.availabilityService.findAll({
      instructorId: effectiveInstructorId,
      dayOfWeek,
    });
  }

  @Get('instructor/:instructorId')
  findByInstructor(@Param('instructorId', ParseUUIDPipe) instructorId: string) {
    return this.availabilityService.findByInstructor(instructorId);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateAvailabilityDto) {
    return this.availabilityService.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAvailabilityDto) {
    return this.availabilityService.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.availabilityService.remove(id);
  }
}
