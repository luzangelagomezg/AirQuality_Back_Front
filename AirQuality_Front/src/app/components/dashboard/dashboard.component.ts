import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxEchartsDirective } from 'ngx-echarts';
import { EChartsOption } from 'echarts';
import { AuthService, User } from '../../services/auth.service';
import { StationService, Station } from '../../services/station.service';
import { MeasurementService, Measurement } from '../../services/measurement.service';
import { AlertService, Alert } from '../../services/alert.service';
import { HelpModalComponent } from '../help-modal/help-modal.component';
import { LiquidMeterComponent } from '../liquid-meter/liquid-meter.component';
import { AqiCalculatorService, AQICategory } from '../../services/aqi-calculator.service';
import { ChartDataProcessorService } from '../../services/chart-data-processor.service';
import { ChartConfigurationService } from '../../services/chart-configuration.service';
import { SmartDataLoaderService } from '../../services/smart-data-loader.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, NgxEchartsDirective, HelpModalComponent, LiquidMeterComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  currentUser: User | null = null;
  stations: Station[] = [];
  selectedStation: Station | null = null;
  measurements: Measurement[] = [];
  alerts: Alert[] = [];
  loadingAlerts = false;
  loading = false;
  loadingMeasurements = false;
  error: string | null = null;
  showHelpModal = false;
  
  // Estadísticas dinámicas
  activeStations = 0;
  averageAQI = 0;
  recentAQI = 0;  // Nuevo: ICA más reciente
  recentMeasurementTime = '';  // Nuevo: Tiempo de la medición más reciente
  totalReadings = 0;
  riskReadings = 0;

  // Opciones para los gráficos - se inicializan en el constructor
  airQualityChartOptions: EChartsOption = {};
  sensorStatusChartOptions: EChartsOption = {};
  trendsChartOptions: EChartsOption = {};

  // Propiedades para carga inteligente
  hasMoreData = false;
  loadingMoreData = false;
  totalDataPoints = 0;
  criticalPeriodsCount = 0;

  constructor(
    private authService: AuthService,
    private stationService: StationService,
    private measurementService: MeasurementService,
    private alertService: AlertService,
    private aqiCalculatorService: AqiCalculatorService,
    private chartDataProcessor: ChartDataProcessorService,
    private chartConfiguration: ChartConfigurationService,
    private smartDataLoader: SmartDataLoaderService
  ) {
    // Inicializar configuraciones de gráficos usando el servicio
    this.airQualityChartOptions = this.chartConfiguration.getAirQualityChartOptions();
    this.sensorStatusChartOptions = this.chartConfiguration.getSensorStatusChartOptions();
    this.trendsChartOptions = this.chartConfiguration.getTrendsChartOptions();
  }

  // Funciones delegadas a servicios para mantener compatibilidad con el template
  getAQICategory(aqi: number): AQICategory {
    return this.aqiCalculatorService.getAQICategory(aqi);
  }

  // Función para determinar si hay alerta actual
  hasCurrentAlert(): boolean {
    return this.recentAQI > 50; // Valores mayores a 50 incluyen Moderado y superiores
  }

  // Función para obtener el texto de alerta
  getAlertText(): string {
    if (this.recentAQI > 200) {
      return 'ALERTA CRÍTICA';
    } else if (this.recentAQI > 150) {
      return 'ALERTA ALTA';
    } else if (this.recentAQI > 100) {
      return 'PRECAUCIÓN';
    } else if (this.recentAQI > 50) {
      return 'MODERADO';
    }
    return 'NORMAL';
  }

  // Función para formatear valores de ICA a 1 decimal
  formatAQI(value: number): number {
    return Math.round(value * 10) / 10;
  }

  ngOnInit(): void {
    this.authService.currentUser.subscribe(user => {
      this.currentUser = user;
    });
    
    this.loadStations();
    this.loadAlerts();
  }

  loadStations(): void {
    this.loading = true;
    this.error = null;
    
    this.stationService.getStations().subscribe({
      next: (stations) => {
        this.stations = stations;
        this.activeStations = stations.length;
        
        // Actualizar gráfico de estado de sensores
        this.updateSensorStatusChart();
        
        if (stations.length > 0) {
          this.selectedStation = stations[0]; // Seleccionar la primera estación por defecto
          // Cargar mediciones de la primera estación automáticamente
          this.loadMeasurements(stations[0].stationID);
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading stations:', error);
        this.error = 'Error al cargar las estaciones';
        this.loading = false;
      }
    });
  }

  onStationSelected(station: Station): void {
    this.selectedStation = station;
    console.log('Estación seleccionada:', station.stationID, station.stationName);
    
    // Cargar mediciones reales de la estación seleccionada
    this.loadMeasurements(station.stationID);
  }

  openHelpModal(): void {
    this.showHelpModal = true;
  }

  closeHelpModal(): void {
    this.showHelpModal = false;
  }

  private loadAlerts(): void {
    this.loadingAlerts = true;
    
    this.alertService.getAlerts().subscribe({
      next: (alerts) => {
        // Ordenar las alertas por fecha más reciente
        this.alerts = alerts.sort((a, b) => 
          new Date(b.alertDateTime).getTime() - new Date(a.alertDateTime).getTime()
        );
        console.log('Alertas cargadas:', this.alerts);
        this.loadingAlerts = false;
      },
      error: (error) => {
        console.error('Error loading alerts:', error);
        this.error = 'Error al cargar las alertas';
        this.loadingAlerts = false;
      }
    });
  }

  // Métodos para el manejo de alertas en el template
  getRelativeTime(dateTime: string): string {
    return this.alertService.getRelativeTime(dateTime);
  }

  getCleanContent(content: string): string {
    return this.alertService.getCleanContent(content);
  }

  extractHashtags(content: string): string[] {
    return this.alertService.extractHashtags(content);
  }

  markAlertAsRead(alert: Alert): void {
    if (!alert.isRead) {
      this.alertService.markAsRead(alert.id).subscribe({
        next: () => {
          alert.isRead = true;
          console.log(`Alerta ${alert.id} marcada como leída`);
        },
        error: (error) => {
          console.error('Error marking alert as read:', error);
        }
      });
    }
  }

  // Método para obtener el conteo de alertas no leídas
  getUnreadAlertsCount(): number {
    return this.alerts.filter(alert => !alert.isRead).length;
  }

  private loadMeasurements(stationId: number): void {
    this.loadingMeasurements = true;
    
    this.measurementService.getMeasurementsByStation(stationId).subscribe({
      next: (measurements) => {
        this.measurements = measurements;
        this.totalReadings = measurements.length;
        
        // Usar el servicio para calcular estadísticas
        this.averageAQI = this.aqiCalculatorService.calculateAverageAQI(measurements, true);
        this.riskReadings = this.aqiCalculatorService.countRiskReadings(measurements, 50); // Umbral de ICA 50 (incluye Moderado)
        
        // Calcular el ICA más reciente
        if (measurements.length > 0) {
          // Ordenar por fecha más reciente
          const sortedMeasurements = measurements.sort((a, b) => 
            new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
          );
          const recentMeasurement = sortedMeasurements[0];
          
          // Convertir la concentración de PM10 a ICA real
          this.recentAQI = this.aqiCalculatorService.getMeasurementAQI(recentMeasurement);
          
          this.recentMeasurementTime = new Date(recentMeasurement.dateTime).toLocaleString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
          });
          
          console.log(`📊 ICA más reciente: PM10 ${recentMeasurement.value} μg/m³ → ICA ${this.recentAQI}`);
        }
        
        console.log('Mediciones cargadas:', measurements);
        
        // Actualizar los gráficos usando los servicios
        this.updateChartWithRealData(measurements);
        this.updateTrendsChartWithAllData(measurements);
        this.loadingMeasurements = false;
      },
      error: (error) => {
        console.error('Error loading measurements:', error);
        this.error = 'Error al cargar las mediciones de la estación';
        this.loadingMeasurements = false;
      }
    });
  }

  private updateChartWithRealData(measurements: Measurement[]): void {
    if (!measurements || measurements.length === 0) {
      console.warn('No hay mediciones disponibles para esta estación');
      return;
    }

    // Usar el servicio para procesar los datos
    const processedData = this.chartDataProcessor.processRecentMeasurements(measurements);
    
    // Usar el servicio para actualizar la configuración del gráfico
    this.airQualityChartOptions = this.chartConfiguration.updateAirQualityChartOptions(
      this.airQualityChartOptions,
      processedData,
      this.selectedStation?.stationName || 'Estación',
      measurements.length
    );
  }

  private updateTrendsChartWithAllData(measurements: Measurement[]): void {
    if (!measurements || measurements.length === 0) {
      console.warn('No hay mediciones disponibles para el gráfico de tendencias');
      return;
    }

    console.log('📊 Iniciando carga inteligente de datos...');
    
    // Usar carga inteligente para preservar datos críticos
    const smartResult = this.smartDataLoader.processDataWithSmartLoading(measurements);
    
    // Actualizar estadísticas
    this.hasMoreData = smartResult.hasMoreData;
    this.totalDataPoints = smartResult.processedData.length;
    this.criticalPeriodsCount = smartResult.criticalDataPoints.length;
    
    console.log(`✅ Carga inteligente completada: ${this.totalDataPoints} puntos cargados, ${this.criticalPeriodsCount} datos críticos preservados`);
    
    // Crear estructura compatible con el procesador de gráficos
    const smartData = {
      measurements: smartResult.processedData,
      criticalPeriods: smartResult.criticalDataPoints.length > 0 ? [{
        measurements: smartResult.criticalDataPoints,
        severity: 'high' as const,
        startDate: new Date(smartResult.criticalDataPoints[0]?.dateTime || new Date()),
        endDate: new Date(smartResult.criticalDataPoints[smartResult.criticalDataPoints.length - 1]?.dateTime || new Date())
      }] : [],
      hasMoreData: smartResult.hasMoreData,
      nextBatchStartIndex: smartResult.nextBatchStartIndex
    };
    
    // Usar el nuevo método para procesar datos de tendencias
    const processedData = this.chartDataProcessor.processDataForTrendsChart(smartData);
    
    // Usar el servicio para actualizar la configuración del gráfico de tendencias
    this.trendsChartOptions = this.chartConfiguration.updateTrendsChartOptions(
      this.trendsChartOptions,
      processedData,
      this.selectedStation?.stationName || 'Estación',
      this.totalDataPoints
    );

    // Mostrar información sobre los datos cargados
    if (this.criticalPeriodsCount > 0) {
      console.log(`⚠️ Se preservaron ${this.criticalPeriodsCount} mediciones críticas con valores altos de contaminación`);
    }
  }

  /**
   * Carga más datos históricos cuando el usuario lo solicita
   */
  loadMoreTrendsData(): void {
    if (!this.hasMoreData || this.loadingMoreData || !this.selectedStation) {
      return;
    }

    this.loadingMoreData = true;
    console.log('📈 Cargando más datos históricos...');

    // En una implementación real, cargarías el siguiente lote desde la API
    // Por ahora, simularemos que no hay más datos
    setTimeout(() => {
      this.loadingMoreData = false;
      this.hasMoreData = false;
      console.log('✅ Carga de datos adicionales completada');
    }, 1000);
  }

  /**
   * Aplica filtro de fecha a los datos de tendencias
   */
  applyDateFilter(startDate: Date, endDate: Date): void {
    if (!this.measurements || this.measurements.length === 0) {
      return;
    }

    console.log('📅 Aplicando filtro de fecha:', startDate, 'a', endDate);
    
    const filteredMeasurements = this.smartDataLoader.filterByDateRange(
      this.measurements, 
      { startDate, endDate }
    );

    console.log(`Filtrado: ${filteredMeasurements.length} mediciones en el rango especificado`);
    
    // Actualizar gráfico con datos filtrados
    this.updateTrendsChartWithAllData(filteredMeasurements);
  }

  private updateSensorStatusChart(): void {
    // Usar el servicio para actualizar el gráfico de estado de sensores
    this.sensorStatusChartOptions = this.chartConfiguration.updateSensorStatusChartOptions(
      this.sensorStatusChartOptions,
      this.activeStations,
      0 // Por ahora, asumimos 0 estaciones desconectadas
    );
  }
}