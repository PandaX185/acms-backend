import { IsUUID, IsInt, Min, Max, IsString, Matches } from 'class-validator';

export class CreateAvailabilityDto {
  @IsUUID()
  instructorId: string;

  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number; // 0=Sunday, 6=Saturday

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime: string; // HH:MM

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime: string; // HH:MM
}

export class UpdateAvailabilityDto {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime: string;
}
