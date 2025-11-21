import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { MeasurementsService } from './measurements.service';
import { CreateMeasurementDto } from './create-measurement.dto';
import { UpdateMeasurementDto } from './update-measurement.dto';
import { EmailService } from '../alerts/email.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('measurements')
export class MeasurementsController {
  constructor(
    private readonly service: MeasurementsService,
    private readonly emailService: EmailService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Body() dto: CreateMeasurementDto, @Request() req) {
    console.log('🔍 Creating measurement:', dto);
    console.log('👤 User email:', req.user?.email);
    const result = await this.service.create(dto, req.user?.email);
    console.log('✅ Measurement created:', result?.measurementID);
    return result;
  }

  @Post('/test-email')
  async testEmail() {
    console.log('🧪 Testing email connection...');
    const isConnected = await this.emailService.testConnection();
    
    if (isConnected) {
      // Enviar email de prueba
      const testAlert = {
        subject: '🧪 Test - Sistema de Alertas de Calidad del Aire',
        body: 'Este es un email de prueba del sistema de alertas de calidad del aire.',
        details: {
          ica: 85,
          category: 'Moderado',
          pollutant: 'PM2.5',
          value: 25.5,
          station: 'Estación de Prueba',
          dateTime: new Date(),
        },
      };

      const sent = await this.emailService.sendAlert(testAlert);
      return { 
        success: sent, 
        message: sent ? 'Email de prueba enviado correctamente' : 'Error enviando email de prueba',
        connection: isConnected 
      };
    } else {
      return { 
        success: false, 
        message: 'Error en la conexión de email',
        connection: isConnected 
      };
    }
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('station/:stationID')
  findByStation(@Param('stationID') stationID: string) {
    return this.service.findByStation(Number(stationID));
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateMeasurementDto) {
    return this.service.update(Number(id), dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(Number(id));
  }
}
