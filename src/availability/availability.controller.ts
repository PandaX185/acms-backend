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
import { AvailabilityService } from './availability.service';
import { CreateAvailabilityDto, UpdateAvailabilityDto } from './dto/availability.dto';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';

@Controller('availability')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('admin')
export class AvailabilityController {
  constructor(private availabilityService: AvailabilityService) {}

  @Get()
  findAll(
    @Query('instructorId') instructorId?: string,
    @Query('dayOfWeek') dayOfWeek?: string,
  ) {
    return this.availabilityService.findAll({ instructorId, dayOfWeek });
  }

  @Get('instructor/:instructorId')
  findByInstructor(@Param('instructorId', ParseUUIDPipe) instructorId: string) {
    return this.availabilityService.findByInstructor(instructorId);
  }

  @Post()
  create(@Body() dto: CreateAvailabilityDto) {
    return this.availabilityService.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAvailabilityDto) {
    return this.availabilityService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.availabilityService.remove(id);
  }
}
