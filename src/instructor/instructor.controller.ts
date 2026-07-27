import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { InstructorService } from './instructor.service';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';

@Controller('instructor')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('instructor')
export class InstructorController {
  constructor(private instructorService: InstructorService) {}

  @Get('me')
  getMyProfile(@Req() req: any) {
    return this.instructorService.getMyProfile(req.user.id);
  }

  @Get('availability')
  getMyAvailability(@Req() req: any) {
    return this.instructorService.getMyAvailability(req.user.id);
  }

  @Get('lectures')
  getMyLectures(@Req() req: any, @Query('status') status?: string) {
    return this.instructorService.getMyLectures(req.user.id, status);
  }

  @Get('offerings')
  getMyOfferings(@Req() req: any) {
    return this.instructorService.getMyOfferings(req.user.id);
  }
}
