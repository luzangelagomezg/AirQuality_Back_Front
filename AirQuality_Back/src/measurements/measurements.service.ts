import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AirQualityMeasurement } from '../entities/air-quality-measurement.entity';
import { Pollutant } from '../entities/pollutant.entity';
import { Station } from '../entities/station.entity';
import { CreateMeasurementDto } from './create-measurement.dto';
import { UpdateMeasurementDto } from './update-measurement.dto';
import { AlertService } from '../alerts/alert.service';

@Injectable()
export class MeasurementsService {
  constructor(
    @InjectRepository(AirQualityMeasurement) 
    private repo: Repository<AirQualityMeasurement>,
    @InjectRepository(Pollutant)
    private pollutantRepo: Repository<Pollutant>,
    @InjectRepository(Station)
    private stationRepo: Repository<Station>,
    private alertService: AlertService,
  ) {}

  async create(dto: CreateMeasurementDto, userEmail?: string) {
    const e: any = this.repo.create({ 
      dateTime: new Date(dto.dateTime), 
      value: dto.value 
    } as any);
    
    if (dto.stationID) e.station = { stationID: dto.stationID };
    if (dto.pollutantID) e.pollutant = { pollutantID: dto.pollutantID };
    
    // Guardar la medición
    const savedMeasurement = await this.repo.save(e);
    
    // Obtener datos completos para evaluar alertas
    const fullMeasurement = await this.repo.findOne({
      where: { measurementID: savedMeasurement.measurementID },
      relations: ['station', 'pollutant'],
    });

    if (fullMeasurement?.pollutant && fullMeasurement?.station) {
      // Evaluar si se debe crear una alerta
      try {
        await this.alertService.evaluateAndCreateAlert(
          fullMeasurement,
          fullMeasurement.pollutant,
          fullMeasurement.station,
          51, // umbral mínimo para alertas (Moderado y superior)
          userEmail,
        );
      } catch (error) {
        console.error('Error creating alert:', error);
        // No fallar la creación de la medición por un error en la alerta
      }
    }
    
    return fullMeasurement;
  }

  findAll() {
    return this.repo.find({ relations: ['station', 'pollutant'] });
  }

  findByStation(stationID: number) {
    return this.repo.find({
      where: { station: { stationID } },
      relations: ['station', 'pollutant'],
      order: { dateTime: 'DESC' },
    });
  }

  findOne(id: number) {
    return this.repo.findOne({ where: { measurementID: id }, relations: ['station', 'pollutant'] });
  }

  async update(id: number, dto: UpdateMeasurementDto) {
    const toUpdate: any = {};
    if (dto.dateTime) toUpdate.dateTime = new Date(dto.dateTime as any);
    if (dto.value !== undefined) toUpdate.value = dto.value;
    if (dto.stationID !== undefined) toUpdate.station = dto.stationID ? { stationID: dto.stationID } : null;
    if (dto.pollutantID !== undefined) toUpdate.pollutant = dto.pollutantID ? { pollutantID: dto.pollutantID } : null;
    await this.repo.update(id, toUpdate);
    return this.findOne(id);
  }

  remove(id: number) {
    return this.repo.delete(id);
  }
}
