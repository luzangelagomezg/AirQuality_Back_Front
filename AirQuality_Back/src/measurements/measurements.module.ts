import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AirQualityMeasurement } from '../entities/air-quality-measurement.entity';
import { Pollutant } from '../entities/pollutant.entity';
import { Station } from '../entities/station.entity';
import { Alert } from '../entities/alert.entity';
import { MeasurementsService } from './measurements.service';
import { MeasurementsController } from './measurements.controller';
import { AlertService } from '../alerts/alert.service';
import { EmailService } from '../alerts/email.service';

@Module({
  imports: [TypeOrmModule.forFeature([AirQualityMeasurement, Pollutant, Station, Alert])],
  controllers: [MeasurementsController],
  providers: [MeasurementsService, AlertService, EmailService],
  exports: [MeasurementsService],
})
export class MeasurementsModule {}
