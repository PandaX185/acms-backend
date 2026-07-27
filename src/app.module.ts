import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SubjectsModule } from './subjects/subjects.module';
import { AvailabilityModule } from './availability/availability.module';
import { CourseOfferingsModule } from './course-offerings/course-offerings.module';
import { LecturesModule } from './lectures/lectures.module';
import { SchedulingModule } from './scheduling/scheduling.module';
import { InstructorModule } from './instructor/instructor.module';
import { RescheduleRequestsModule } from './reschedule-requests/reschedule-requests.module';
import { NotificationsModule } from './notifications/notifications.module';
import { RealtimeModule } from './realtime/realtime.module';
import appConfig from './config/app.config';

@Module({
  imports: [
    ConfigModule.forRoot({ load: [appConfig], isGlobal: true }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    SubjectsModule,
    AvailabilityModule,
    CourseOfferingsModule,
    LecturesModule,
    SchedulingModule,
    InstructorModule,
    RescheduleRequestsModule,
    NotificationsModule,
    RealtimeModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
