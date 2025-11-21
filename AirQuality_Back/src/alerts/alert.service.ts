import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Alert } from '../entities/alert.entity';
import { AirQualityMeasurement } from '../entities/air-quality-measurement.entity';
import { Pollutant } from '../entities/pollutant.entity';
import { Station } from '../entities/station.entity';
import { EmailService } from './email.service';

interface ICABreakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
  category: string;
}

interface ICAResult {
  ica: number;
  category: string;
}

@Injectable()
export class AlertService {
  private readonly logger = new Logger(AlertService.name);

  // Breakpoints para PM10
  private readonly PM10_BREAKPOINTS: ICABreakpoint[] = [
    { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50, category: 'Bueno' },
    { cLow: 55, cHigh: 154, iLow: 51, iHigh: 100, category: 'Moderado' },
    { cLow: 155, cHigh: 254, iLow: 101, iHigh: 150, category: 'Dañino (grupos sensibles)' },
    { cLow: 255, cHigh: 354, iLow: 151, iHigh: 200, category: 'Dañino' },
    { cLow: 355, cHigh: 424, iLow: 201, iHigh: 300, category: 'Muy dañino' },
    { cLow: 425, cHigh: 604, iLow: 301, iHigh: 500, category: 'Peligroso' },
  ];

  // Breakpoints para PM2.5
  private readonly PM25_BREAKPOINTS: ICABreakpoint[] = [
    { cLow: 0.0, cHigh: 12.0, iLow: 0, iHigh: 50, category: 'Bueno' },
    { cLow: 12.1, cHigh: 35.4, iLow: 51, iHigh: 100, category: 'Moderado' },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150, category: 'Dañino (grupos sensibles)' },
    { cLow: 55.5, cHigh: 150.4, iLow: 151, iHigh: 200, category: 'Dañino' },
    { cLow: 150.5, cHigh: 250.4, iLow: 201, iHigh: 300, category: 'Muy dañino' },
    { cLow: 250.5, cHigh: 500.4, iLow: 301, iHigh: 500, category: 'Peligroso' },
  ];

  constructor(
    @InjectRepository(Alert)
    private alertRepository: Repository<Alert>,
    private emailService: EmailService,
  ) {}

  /**
   * Calcula el ICA (Índice de Calidad del Aire) para un valor y contaminante dado
   */
  calculateICA(value: number, pollutantType: string): ICAResult | null {
    let breakpoints: ICABreakpoint[];

    // Determinar qué tabla de breakpoints usar
    const normalizedPollutant = pollutantType.toUpperCase().replace(/[._]/g, '');
    
    if (normalizedPollutant === 'PM10') {
      breakpoints = this.PM10_BREAKPOINTS;
    } else if (['PM25', 'PM2.5', 'PM_25'].includes(normalizedPollutant)) {
      breakpoints = this.PM25_BREAKPOINTS;
    } else {
      this.logger.warn(`Pollutant type not supported for ICA calculation: ${pollutantType}`);
      return null;
    }

    // Buscar el breakpoint correspondiente
    for (const bp of breakpoints) {
      if (value >= bp.cLow && value <= bp.cHigh) {
        // Interpolación lineal
        const ica = ((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (value - bp.cLow) + bp.iLow;
        return {
          ica: Math.round(ica),
          category: bp.category,
        };
      }
    }

    // Si el valor está fuera del rango, extrapolar usando el último segmento
    const lastBp = breakpoints[breakpoints.length - 1];
    if (value > lastBp.cHigh) {
      const ica = ((lastBp.iHigh - lastBp.iLow) / (lastBp.cHigh - lastBp.cLow)) * (value - lastBp.cLow) + lastBp.iLow;
      return {
        ica: Math.round(ica),
        category: lastBp.category,
      };
    }

    return null;
  }

  /**
   * Evalúa si una medición requiere generar una alerta
   */
  async evaluateAndCreateAlert(
    measurement: AirQualityMeasurement,
    pollutant: Pollutant,
    station: Station,
    threshold: number = 101,
    userEmail?: string,
  ): Promise<Alert | null> {
    if (!pollutant?.description || !measurement?.value) {
      this.logger.warn('Missing pollutant description or measurement value');
      return null;
    }

    // Calcular ICA
    const icaResult = this.calculateICA(parseFloat(measurement.value.toString()), pollutant.description);
    
    if (!icaResult) {
      this.logger.warn(`Could not calculate ICA for pollutant: ${pollutant.description}`);
      return null;
    }

    this.logger.log(`ICA calculated: ${icaResult.ica} (${icaResult.category}) for ${pollutant.description} = ${measurement.value}`);

    // Si el ICA está por debajo del umbral, no crear alerta
    if (icaResult.ica < threshold) {
      this.logger.log(`ICA ${icaResult.ica} is below threshold ${threshold}, no alert created`);
      return null;
    }

    // Crear el contenido de la alerta
    const sensorId = measurement.measurementID || 'desconocido';
    const stationName = station?.stationName || 'Estación desconocida';
    
    let pollutantDisplay = pollutant.description;
    if (pollutant.description.toUpperCase().includes('PM2.5') || pollutant.description.toUpperCase().includes('PM25')) {
      pollutantDisplay = 'PM2.5';
    } else if (pollutant.description.toUpperCase().includes('PM10')) {
      pollutantDisplay = 'PM10';
    }

    const content = 
      `El sensor de calidad del aire #${sensorId} detectó niveles elevados de ${pollutantDisplay} ` +
      `(${measurement.value} µg/m³, ICA: ${icaResult.ica} - ${icaResult.category}) en la estación ${stationName}. ` +
      `Se activó el sistema de alerta automático y se enviaron notificaciones a las autoridades pertinentes. ` +
      `Fecha: ${measurement.dateTime.toLocaleDateString('es-ES')} ${measurement.dateTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} #calidaddelaire`;

    // Verificar si ya existe una alerta similar (evitar duplicados)
    const existingAlert = await this.alertRepository.findOne({
      where: { content },
    });

    if (existingAlert) {
      this.logger.log('Alert with identical content already exists, skipping');
      return existingAlert;
    }

    // Crear la nueva alerta
    const alert = this.alertRepository.create({
      content,
      alertDateTime: measurement.dateTime,
      isRead: false,
    });

    const savedAlert = await this.alertRepository.save(alert);
    this.logger.log(`Alert created with ID: ${savedAlert.id}`);

    // Aquí podrías agregar el envío de email
    await this.sendEmailAlert(savedAlert, icaResult, pollutantDisplay, measurement, stationName, userEmail);

    return savedAlert;
  }

  /**
   * Envía un email de alerta
   */
  private async sendEmailAlert(
    alert: Alert,
    icaResult: ICAResult,
    pollutantType: string,
    measurement: AirQualityMeasurement,
    stationName: string,
    userEmail?: string,
  ): Promise<void> {
    try {
      this.logger.log('📧 Preparing to send email alert...');
      
      const emailContent = {
        subject: `🚨 Alerta de Calidad del Aire - ICA ${icaResult.ica} (${icaResult.category})`,
        body: alert.content,
        details: {
          ica: icaResult.ica,
          category: icaResult.category,
          pollutant: pollutantType,
          value: measurement.value,
          station: stationName,
          dateTime: measurement.dateTime,
        },
      };

      this.logger.log(`📊 Email details: ICA ${icaResult.ica}, ${pollutantType} = ${measurement.value} µg/m³`);

      const emailSent = await this.emailService.sendAlert(emailContent, userEmail);
      
      if (emailSent) {
        this.logger.log('✅ Email alert sent successfully');
      } else {
        this.logger.error('❌ Failed to send email alert');
      }
    } catch (error) {
      this.logger.error('❌ Error sending email alert:', error);
    }
  }

  /**
   * Obtener todas las alertas
   */
  async findAll(): Promise<Alert[]> {
    return this.alertRepository.find({
      order: { alertDateTime: 'DESC' },
    });
  }

  /**
   * Obtener alertas no leídas
   */
  async findUnread(): Promise<Alert[]> {
    return this.alertRepository.find({
      where: { isRead: false },
      order: { alertDateTime: 'DESC' },
    });
  }

  /**
   * Marcar alerta como leída
   */
  async markAsRead(id: number): Promise<Alert | null> {
    await this.alertRepository.update(id, { isRead: true });
    return this.alertRepository.findOne({ where: { id } });
  }
}