import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription, interval, forkJoin } from 'rxjs';
import { NavigationService } from '../../../services/navigation.service';
import { StationService, Station } from '../../../services/station.service';
import { MeasurementService, Measurement } from '../../../services/measurement.service';
import { AlertService, Alert } from '../../../services/alert.service';
import { AqiCalculatorService } from '../../../services/aqi-calculator.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit, OnDestroy {
  
  // Estadísticas dinámicas
  systemAQI = 0;
  sensorCoverage = 0;
  alertLevel = 0;
  loadingStats = false;
  
  // Datos para cálculos
  stations: Station[] = [];
  allMeasurements: Measurement[] = [];
  alerts: Alert[] = [];
  
  private refreshSubscription?: Subscription;

  constructor(
    private navigationService: NavigationService,
    private stationService: StationService,
    private measurementService: MeasurementService,
    private alertService: AlertService,
    private aqiCalculatorService: AqiCalculatorService
  ) {}

  ngOnInit(): void {
    this.loadSystemStats();
    
    // Actualizar estadísticas cada 60 segundos
    this.refreshSubscription = interval(60000).subscribe(() => {
      this.loadSystemStats();
    });
  }

  ngOnDestroy(): void {
    if (this.refreshSubscription) {
      this.refreshSubscription.unsubscribe();
    }
  }

  private loadSystemStats(): void {
    this.loadingStats = true;

    // Cargar todos los datos en paralelo
    forkJoin({
      stations: this.stationService.getStations(),
      alerts: this.alertService.getAlerts()
    }).subscribe({
      next: (data) => {
        this.stations = data.stations;
        this.alerts = data.alerts;
        
        // Calcular estadísticas
        this.calculateSensorCoverage();
        this.calculateAlertLevel();
        
        // Cargar mediciones para calcular ICA actual del sistema (solo datos más recientes)
        this.loadSystemAQI();
      },
      error: (error) => {
        console.error('Error loading system stats:', error);
        this.loadingStats = false;
      }
    });
  }

  private calculateSensorCoverage(): void {
    if (this.stations.length === 0) {
      this.sensorCoverage = 0;
      return;
    }

    // Asumimos que todas las estaciones están activas por ahora
    // En el futuro podrías tener un campo 'isActive' en Station
    const activeStations = this.stations.length;
    const totalStations = this.stations.length;
    
    this.sensorCoverage = Math.round((activeStations / totalStations) * 100);
  }

  private calculateAlertLevel(): void {
    if (this.alerts.length === 0) {
      this.alertLevel = 100; // 100% = sin alertas pendientes
      return;
    }

    const readAlerts = this.alerts.filter(alert => alert.isRead).length;
    const totalAlerts = this.alerts.length;
    
    // Porcentaje de alertas leídas (100% = todas leídas = bueno)
    this.alertLevel = Math.round((readAlerts / totalAlerts) * 100);
  }

  private loadSystemAQI(): void {
    if (this.stations.length === 0) {
      this.systemAQI = 0;
      this.loadingStats = false;
      return;
    }

    // Obtener mediciones de todas las estaciones
    const measurementRequests = this.stations.map(station => 
      this.measurementService.getMeasurementsByStation(station.stationID)
    );

    forkJoin(measurementRequests).subscribe({
      next: (allStationMeasurements) => {
        // Combinar todas las mediciones
        this.allMeasurements = allStationMeasurements.flat();
        
        if (this.allMeasurements.length > 0) {
          // Calcular ICA actual del sistema usando SOLO la última medición de cada estación (datos de hoy)
          const currentMeasurements = this.getRecentMeasurementsPerStation();
          const currentAQI = this.aqiCalculatorService.calculateAverageAQI(currentMeasurements, true);
          
          // Convertir ICA a "porcentaje de calidad del aire"
          // ICA bajo = aire saludable = porcentaje alto
          this.systemAQI = this.convertAQIToHealthPercentage(currentAQI);
        } else {
          this.systemAQI = 0;
        }
        
        this.loadingStats = false;
      },
      error: (error) => {
        console.error('Error loading system AQI:', error);
        this.systemAQI = 0;
        this.loadingStats = false;
      }
    });
  }

  private getRecentMeasurementsPerStation(): Measurement[] {
    const currentMeasurements: Measurement[] = [];
    
    this.stations.forEach(station => {
      const stationMeasurements = this.allMeasurements
        .filter(m => m.station.stationID === station.stationID)
        .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
      
      // Tomar SOLO la medición más reciente de cada estación (datos actuales/de hoy)
      if (stationMeasurements.length > 0) {
        currentMeasurements.push(stationMeasurements[0]);
      }
    });
    
    return currentMeasurements;
  }

  /**
   * Convierte un valor de ICA a un porcentaje de "calidad del aire"
   * ICA bajo = aire saludable = porcentaje alto
   * @param aqi Valor del ICA calculado
   * @returns Porcentaje de calidad del aire (0-100)
   */
  private convertAQIToHealthPercentage(aqi: number): number {
    // Rangos de ICA:
    // 0-50: Bueno (Verde) -> 85-100%
    // 51-100: Moderado (Amarillo) -> 65-84%
    // 101-150: Insalubre para grupos sensibles (Naranja) -> 45-64%
    // 151-200: Insalubre (Rojo) -> 25-44%
    // 201-300: Muy insalubre (Morado) -> 5-24%
    // 301+: Peligroso (Granate) -> 0-4%
    
    if (aqi <= 50) {
      // Bueno: mapear 0-50 a 85-100%
      return Math.round(85 + ((50 - aqi) / 50) * 15);
    } else if (aqi <= 100) {
      // Moderado: mapear 51-100 a 65-84%
      return Math.round(65 + ((100 - aqi) / 50) * 19);
    } else if (aqi <= 150) {
      // Insalubre para grupos sensibles: mapear 101-150 a 45-64%
      return Math.round(45 + ((150 - aqi) / 50) * 19);
    } else if (aqi <= 200) {
      // Insalubre: mapear 151-200 a 25-44%
      return Math.round(25 + ((200 - aqi) / 50) * 19);
    } else if (aqi <= 300) {
      // Muy insalubre: mapear 201-300 a 5-24%
      return Math.round(5 + ((300 - aqi) / 100) * 19);
    } else {
      // Peligroso: mapear 301+ a 0-4%
      return Math.max(0, Math.round(4 - ((aqi - 300) / 100) * 4));
    }
  }

  // Métodos auxiliares para el template
  getSystemAQIColor(): string {
    if (this.systemAQI >= 80) return 'success';
    if (this.systemAQI >= 60) return 'warning';
    return 'danger';
  }

  getSensorCoverageColor(): string {
    if (this.sensorCoverage >= 90) return 'success';
    if (this.sensorCoverage >= 70) return 'warning';
    return 'danger';
  }

  getAlertLevelColor(): string {
    if (this.alertLevel >= 80) return 'success';
    if (this.alertLevel >= 60) return 'warning';
    return 'danger';
  }

  /**
   * Navega a la sección de ICA Actual (resumen general) en el dashboard
   */
  navigateToAQISection(): void {
    this.navigationService.navigateToDashboardSection('resumen');
  }

  /**
   * Navega a la sección de Alertas Recientes en el dashboard
   */
  navigateToAlertsSection(): void {
    this.navigationService.navigateToDashboardSection('alertas');
  }

  /**
   * Navega a la sección de Tendencias en el dashboard
   */
  navigateToTrendsSection(): void {
    this.navigationService.navigateToDashboardSection('tendencias');
  }

  /**
   * Navega a la sección de Estado de Sensores en el dashboard
   */
  navigateToSensorsSection(): void {
    this.navigationService.navigateToDashboardSection('sensores');
  }
}