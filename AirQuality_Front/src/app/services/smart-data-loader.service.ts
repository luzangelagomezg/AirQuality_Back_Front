import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Measurement } from './measurement.service';

export interface DateRangeFilter {
  startDate: Date;
  endDate: Date;
}

export interface DataLoadingState {
  isLoading: boolean;
  totalRecords: number;
  loadedRecords: number;
  hasMoreData: boolean;
  criticalDataPreserved: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class SmartDataLoaderService {
  private loadingState = new BehaviorSubject<DataLoadingState>({
    isLoading: false,
    totalRecords: 0,
    loadedRecords: 0,
    hasMoreData: false,
    criticalDataPreserved: false
  });

  public loadingState$ = this.loadingState.asObservable();

  constructor() { }

  /**
   * Procesa datos con carga inteligente que preserva datos críticos
   * @param allMeasurements Todas las mediciones disponibles
   * @param initialBatchSize Tamaño del lote inicial (por defecto 500)
   * @param criticalThreshold Umbral para datos críticos (por defecto 100)
   * @returns Datos procesados con priorización de críticos
   */
  processDataWithSmartLoading(
    allMeasurements: Measurement[], 
    initialBatchSize: number = 500,
    criticalThreshold: number = 100
  ): {
    processedData: Measurement[],
    criticalDataPoints: Measurement[],
    hasMoreData: boolean,
    nextBatchStartIndex: number
  } {
    console.log('📊 Iniciando carga inteligente de datos:', allMeasurements.length, 'registros totales');

    // 1. Identificar datos críticos (valores altos de alerta)
    const criticalData = allMeasurements.filter(m => parseFloat(m.value) >= criticalThreshold);
    console.log('🔴 Datos críticos encontrados:', criticalData.length);

    // 2. Ordenar datos cronológicamente
    const sortedMeasurements = allMeasurements.sort((a, b) => 
      new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
    );

    // 3. Tomar los más recientes
    const recentData = sortedMeasurements.slice(0, initialBatchSize);

    // 4. Combinar datos recientes + TODOS los datos críticos (sin duplicados)
    const criticalDataMap = new Map(criticalData.map(m => [m.measurementID, m]));
    const recentDataMap = new Map(recentData.map(m => [m.measurementID, m]));

    // Agregar datos críticos que no están en los recientes
    criticalData.forEach(critical => {
      if (!recentDataMap.has(critical.measurementID)) {
        recentDataMap.set(critical.measurementID, critical);
      }
    });

    const combinedData = Array.from(recentDataMap.values())
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

    console.log('✅ Datos combinados:', combinedData.length, '(recientes + críticos preservados)');

    // 5. Actualizar estado de carga
    this.updateLoadingState({
      isLoading: false,
      totalRecords: allMeasurements.length,
      loadedRecords: combinedData.length,
      hasMoreData: allMeasurements.length > initialBatchSize,
      criticalDataPreserved: true
    });

    return {
      processedData: combinedData,
      criticalDataPoints: criticalData,
      hasMoreData: allMeasurements.length > initialBatchSize,
      nextBatchStartIndex: initialBatchSize
    };
  }

  /**
   * Carga el siguiente lote de datos
   * @param allMeasurements Todas las mediciones
   * @param currentData Datos actuales
   * @param startIndex Índice de inicio para el siguiente lote
   * @param batchSize Tamaño del lote
   * @returns Datos adicionales del siguiente lote
   */
  loadNextBatch(
    allMeasurements: Measurement[],
    currentData: Measurement[],
    startIndex: number,
    batchSize: number = 500
  ): {
    newData: Measurement[],
    hasMoreData: boolean,
    nextBatchStartIndex: number
  } {
    console.log('📦 Cargando siguiente lote desde índice:', startIndex);

    this.updateLoadingState({ ...this.loadingState.value, isLoading: true });

    // Ordenar datos cronológicamente (más recientes primero)
    const sortedMeasurements = allMeasurements.sort((a, b) => 
      new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
    );

    // Obtener el siguiente lote
    const nextBatch = sortedMeasurements.slice(startIndex, startIndex + batchSize);
    
    // Filtrar datos que no están ya en currentData
    const currentDataIds = new Set(currentData.map(m => m.measurementID));
    const newData = nextBatch.filter(m => !currentDataIds.has(m.measurementID));

    const newStartIndex = startIndex + batchSize;
    const hasMoreData = newStartIndex < allMeasurements.length;

    // Actualizar estado
    this.updateLoadingState({
      isLoading: false,
      totalRecords: allMeasurements.length,
      loadedRecords: currentData.length + newData.length,
      hasMoreData,
      criticalDataPreserved: true
    });

    console.log('✅ Nuevo lote cargado:', newData.length, 'registros adicionales');

    return {
      newData,
      hasMoreData,
      nextBatchStartIndex: newStartIndex
    };
  }

  /**
   * Filtra datos por rango de fechas
   * @param measurements Mediciones a filtrar
   * @param dateRange Rango de fechas
   * @returns Mediciones filtradas
   */
  filterByDateRange(measurements: Measurement[], dateRange: DateRangeFilter): Measurement[] {
    console.log('📅 Filtrando por fechas:', dateRange.startDate, 'a', dateRange.endDate);

    const filtered = measurements.filter(m => {
      const measurementDate = new Date(m.dateTime);
      return measurementDate >= dateRange.startDate && measurementDate <= dateRange.endDate;
    });

    console.log('✅ Datos filtrados por fecha:', filtered.length, 'de', measurements.length);
    return filtered;
  }

  /**
   * Identifica períodos con datos críticos
   * @param measurements Mediciones a analizar
   * @param threshold Umbral crítico
   * @returns Períodos con datos críticos
   */
  identifyCriticalPeriods(
    measurements: Measurement[], 
    threshold: number = 100
  ): { date: string, maxValue: number, pollutant: string }[] {
    const criticalPeriods: { [key: string]: { maxValue: number, pollutant: string } } = {};

    measurements.forEach(m => {
      const value = parseFloat(m.value);
      if (value >= threshold) {
        const date = new Date(m.dateTime).toLocaleDateString('es-ES');
        if (!criticalPeriods[date] || criticalPeriods[date].maxValue < value) {
          criticalPeriods[date] = {
            maxValue: value,
            pollutant: m.pollutant.description
          };
        }
      }
    });

    return Object.entries(criticalPeriods).map(([date, data]) => ({
      date,
      maxValue: data.maxValue,
      pollutant: data.pollutant
    })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  /**
   * Obtiene estadísticas de los datos
   * @param measurements Mediciones a analizar
   * @returns Estadísticas de los datos
   */
  getDataStatistics(measurements: Measurement[]): {
    total: number,
    critical: number,
    moderate: number,
    good: number,
    dateRange: { start: Date, end: Date } | null
  } {
    if (measurements.length === 0) {
      return { total: 0, critical: 0, moderate: 0, good: 0, dateRange: null };
    }

    const sortedByDate = measurements.sort((a, b) => 
      new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
    );

    const stats = measurements.reduce((acc, m) => {
      const value = parseFloat(m.value);
      if (value >= 150) acc.critical++;
      else if (value >= 50) acc.moderate++;
      else acc.good++;
      return acc;
    }, { critical: 0, moderate: 0, good: 0 });

    return {
      total: measurements.length,
      ...stats,
      dateRange: {
        start: new Date(sortedByDate[0].dateTime),
        end: new Date(sortedByDate[sortedByDate.length - 1].dateTime)
      }
    };
  }

  private updateLoadingState(newState: Partial<DataLoadingState>): void {
    this.loadingState.next({ ...this.loadingState.value, ...newState });
  }

  /**
   * Resetea el estado de carga
   */
  resetLoadingState(): void {
    this.loadingState.next({
      isLoading: false,
      totalRecords: 0,
      loadedRecords: 0,
      hasMoreData: false,
      criticalDataPreserved: false
    });
  }
}