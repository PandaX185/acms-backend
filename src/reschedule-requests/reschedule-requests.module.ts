import { Module } from '@nestjs/common';
import { RescheduleRequestsController } from './reschedule-requests.controller';
import { RescheduleRequestsService } from './reschedule-requests.service';

@Module({
  controllers: [RescheduleRequestsController],
  providers: [RescheduleRequestsService],
  exports: [RescheduleRequestsService],
})
export class RescheduleRequestsModule {}
