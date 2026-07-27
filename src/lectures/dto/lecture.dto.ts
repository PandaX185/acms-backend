import { IsUUID, IsInt, Min, Max, IsString, Matches, IsIn, IsOptional } from 'class-validator';

export class CreateLectureDto {
  @IsUUID()
  courseOfferingId: string;

  @IsUUID()
  instructorId: string;

  @IsInt()
  @Min(1)
  lectureNumber: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  scheduledDate: string; // YYYY-MM-DD

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime: string; // HH:MM

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime: string; // HH:MM

  @IsOptional()
  @IsIn(['scheduled', 'completed', 'cancelled'])
  status?: string;
}

export class UpdateLectureDto {
  @IsOptional()
  @IsUUID()
  instructorId?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  scheduledDate?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime?: string;

  @IsOptional()
  @IsIn(['scheduled', 'completed', 'cancelled', 'rescheduled'])
  status?: string;
}

export class BulkGenerateDto {
  @IsUUID()
  courseOfferingId: string;

  @IsUUID()
  instructorId: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate: string;

  @IsInt()
  @Min(1)
  @Max(40)
  lectureCount: number;

  // Interval between lectures in days (default 7 for weekly)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  intervalDays?: number;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime: string;
}
