import { Injectable } from '@angular/core';
import { AqiCalculatorService } from './aqi-calculator.service';
import { SmartDataLoaderService } from './smart-data-loader.service';
import { Measurement } from './measurement.service';

// Interfaz temporal para SmartLoadingResult
export interface SmartLoadingResult {
  measurements: Measurement[];
  criticalPeriods?: {
    measurements: Measurement[];
    severity: 'high' | 'very_high' | 'extremely_high';
    startDate: Date;
    endDate: Date;
  }[];
  hasMoreData: boolean;
  nextBatchStartIndex: number;
}

export interface ProcessedChartData {
  timeLabels: string[];
  series: any[];
  unit: string;
  criticalPeriods?: { date: string, maxValue: number, pollutant: string }[];
  hasMoreData?: boolean;
  nextBatchStartIndex?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ChartDataProcessorService {

  constructor(
    private aqiCalculatorService: AqiCalculatorService,
    private smartDataLoader: SmartDataLoaderService
  ) { }

  /**
   * Procesa mediciones para el gráfico principal (últimos 30 días)
   * @param measurements Array de mediciones
   * @returns Datos procesados para el gráfico
   */
  processRecentMeasurements(measurements: Measurement[]): ProcessedChartData {
    console.log('Procesando mediciones recientes:', measurements.length);
    
    // Ordenar mediciones por fecha (más recientes primero)
    const sortedMeasurements = measurements.sort((a, b) => 
      new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
    );

    // Tomar solo los últimos 30 días
    const last30Days = sortedMeasurements.slice(0, 30);
    console.log('Mostrando últimos 30 días:', last30Days.length, 'mediciones');

    // Agrupar mediciones por tipo de contaminante
    const groupedByPollutant = this.groupMeasurementsByPollutant(last30Days);

    // Ordenar cronológicamente para el gráfico
    const chronologicalMeasurements = last30Days.sort((a, b) => 
      new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
    );

    // Crear etiquetas de tiempo
    const timeLabels = chronologicalMeasurements.map(m => {
      const date = new Date(m.dateTime);
      return date.toLocaleDateString('es-ES', { 
        month: '2-digit',
        day: '2-digit'
      });
    });

    // Crear series para cada contaminante
    const series = this.createRecentDataSeries(groupedByPollutant, timeLabels, chronologicalMeasurements);

    // Obtener la unidad de medida
    const unit = measurements.length > 0 ? measurements[0].pollutant.unitOfMeasure : 'µg/m³';

    return {
      timeLabels,
      series,
      unit
    };
  }

  /**
   * Procesa todas las mediciones para el gráfico de tendencias con carga inteligente
   * @param measurements Array de mediciones
   * @param preserveCriticalData Si debe preservar todos los datos críticos
   * @returns Datos procesados para el gráfico de tendencias
   */
  processAllMeasurementsForTrends(
    measurements: Measurement[], 
    preserveCriticalData: boolean = true
  ): ProcessedChartData {
    console.log('🔄 Procesando datos para tendencias con carga inteligente:', measurements.length);
    
    if (preserveCriticalData) {
      // Usar carga inteligente que preserva datos críticos
      const smartResult = this.smartDataLoader.processDataWithSmartLoading(
        measurements, 
        500, // Batch inicial
        100  // Umbral crítico
      );

      const processedData = this.processDataForChart(smartResult.processedData, true);
      const criticalPeriods = this.smartDataLoader.identifyCriticalPeriods(measurements, 100);

      return {
        ...processedData,
        criticalPeriods,
        hasMoreData: smartResult.hasMoreData,
        nextBatchStartIndex: smartResult.nextBatchStartIndex
      };
    } else {
      // Procesamiento tradicional con sampling
      return this.processDataForChart(measurements, true);
    }
  }

  /**
   * Carga más datos para el gráfico de tendencias
   * @param allMeasurements Todas las mediciones
   * @param currentData Datos actuales
   * @param startIndex Índice de inicio
   * @returns Datos adicionales procesados
   */
  loadMoreTrendsData(
    allMeasurements: Measurement[],
    currentData: Measurement[],
    startIndex: number
  ): ProcessedChartData {
    const result = this.smartDataLoader.loadNextBatch(
      allMeasurements,
      currentData,
      startIndex,
      300 // Lotes más pequeños para cargas adicionales
    );

    if (result.newData.length === 0) {
      return {
        timeLabels: [],
        series: [],
        unit: '',
        hasMoreData: false
      };
    }

    // Combinar datos actuales con nuevos datos
    const combinedData = [...currentData, ...result.newData]
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

    const processedData = this.processDataForChart(combinedData, true);

    return {
      ...processedData,
      hasMoreData: result.hasMoreData,
      nextBatchStartIndex: result.nextBatchStartIndex
    };
  }

  /**
   * Procesa datos para generar series de gráficos
   * @param measurements Mediciones a procesar
   * @param useSmartColors Si usar colores inteligentes del ICA
   * @returns Datos procesados para gráficos
   */
  private processDataForChart(measurements: Measurement[], useSmartColors: boolean = false): ProcessedChartData {
    console.log('📊 Procesando', measurements.length, 'mediciones para gráfico');
    
    // Ordenar mediciones cronológicamente
    const sortedMeasurements = measurements.sort((a, b) => 
      new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
    );

    // Agrupar mediciones por contaminante
    const groupedByPollutant = this.groupMeasurementsByPollutant(sortedMeasurements);

    // Crear etiquetas de tiempo
    const timeLabels = sortedMeasurements.map(m => {
      const date = new Date(m.dateTime);
      return date.toLocaleDateString('es-ES', { 
        year: '2-digit',
        month: '2-digit',
        day: '2-digit'
      });
    });

    // Crear series con colores apropiados
    const series = useSmartColors 
      ? this.createTrendsDataSeries(groupedByPollutant, timeLabels)
      : this.createRecentDataSeriesFromAll(groupedByPollutant, timeLabels, sortedMeasurements);

    // Obtener la unidad de medida
    const unit = measurements.length > 0 ? measurements[0].pollutant.unitOfMeasure : 'µg/m³';

    return {
      timeLabels: this.removeDuplicateLabels(timeLabels),
      series,
      unit
    };
  }

  /**
   * Elimina etiquetas de tiempo duplicadas consecutivas
   * @param labels Etiquetas originales
   * @returns Etiquetas sin duplicados consecutivos
   */
  private removeDuplicateLabels(labels: string[]): string[] {
    const uniqueLabels: string[] = [];
    let lastLabel = '';
    
    labels.forEach(label => {
      if (label !== lastLabel) {
        uniqueLabels.push(label);
        lastLabel = label;
      }
    });
    
    return uniqueLabels;
  }

  /**
   * Crea series para datos recientes usando todas las mediciones
   * @param groupedByPollutant Mediciones agrupadas
   * @param timeLabels Etiquetas de tiempo
   * @param sortedMeasurements Mediciones ordenadas
   * @returns Series de datos
   */
  private createRecentDataSeriesFromAll(
    groupedByPollutant: { [key: string]: Measurement[] }, 
    timeLabels: string[], 
    sortedMeasurements: Measurement[]
  ): any[] {
    const colors = ['#495057', '#6c757d', '#868e96', '#adb5bd', '#ced4da'];
    
    return Object.keys(groupedByPollutant).map((pollutant, index) => {
      const pollutantMeasurements = groupedByPollutant[pollutant];
      
      // Crear un mapa para búsqueda eficiente
      const measurementMap = new Map();
      pollutantMeasurements.forEach(m => {
        const dateKey = new Date(m.dateTime).toLocaleDateString('es-ES', {
          year: '2-digit',
          month: '2-digit',
          day: '2-digit'
        });
        measurementMap.set(dateKey, parseFloat(m.value));
      });
      
      // Crear datos usando el mapa
      const data = timeLabels.map(timeLabel => {
        return measurementMap.get(timeLabel) || null;
      });

      return {
        name: pollutant,
        type: 'line',
        data: data,
        smooth: true,
        connectNulls: false,
        itemStyle: { color: colors[index % colors.length] },
        lineStyle: { width: 2 }
      };
    });
  }

  /**
   * Procesa datos para el gráfico de tendencias con carga inteligente
   * @param smartData Datos inteligentes con mediciones y metadatos
   * @returns Datos procesados para gráficos
   */
  processDataForTrendsChart(smartData: SmartLoadingResult): ProcessedChartData {
    console.log('📈 Procesando datos inteligentes para tendencias (con conversión a ICA):', smartData.measurements.length);
    
    // Combinar mediciones regulares con críticas
    const allMeasurements = [...smartData.measurements];
    
    // Agregar mediciones críticas si no están ya incluidas
    if (smartData.criticalPeriods && smartData.criticalPeriods.length > 0) {
      const existingIds = new Set(allMeasurements.map(m => `${m.dateTime}-${m.pollutant.description}`));
      
      smartData.criticalPeriods.forEach((period: any) => {
        period.measurements.forEach((criticalMeasurement: any) => {
          const id = `${criticalMeasurement.dateTime}-${criticalMeasurement.pollutant.description}`;
          if (!existingIds.has(id)) {
            allMeasurements.push(criticalMeasurement);
          }
        });
      });
    }

    // Ordenar mediciones cronológicamente
    const sortedMeasurements = allMeasurements.sort((a, b) => 
      new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
    );

    // Agrupar mediciones por contaminante
    const groupedByPollutant = this.groupMeasurementsByPollutant(sortedMeasurements);

    // Crear etiquetas de tiempo
    const timeLabels = sortedMeasurements.map(m => {
      const date = new Date(m.dateTime);
      return date.toLocaleDateString('es-ES', { 
        year: '2-digit',
        month: '2-digit',
        day: '2-digit'
      });
    });

    // Crear series con colores dinámicos del ICA
    const series = this.createTrendsDataSeries(groupedByPollutant, timeLabels);

    // Obtener la unidad de medida (ahora es ICA, no μg/m³)
    const unit = 'ICA';

    // Crear información de períodos críticos para resaltar
    const criticalPeriods = smartData.criticalPeriods?.map((period: any) => ({
      date: new Date(period.measurements[0].dateTime).toLocaleDateString('es-ES'),
      maxValue: Math.max(...period.measurements.map((m: any) => parseFloat(m.value))),
      pollutant: period.measurements[0].pollutant.description
    })) || [];

    return {
      timeLabels: this.removeDuplicateLabels(timeLabels),
      series,
      unit,
      criticalPeriods,
      hasMoreData: smartData.hasMoreData
    };
  }

  /**
   * Agrupa mediciones por tipo de contaminante
   * @param measurements Array de mediciones
   * @returns Objeto con mediciones agrupadas por contaminante
   */
  private groupMeasurementsByPollutant(measurements: Measurement[]): { [key: string]: Measurement[] } {
    return measurements.reduce((acc, measurement) => {
      const pollutant = measurement.pollutant.description;
      if (!acc[pollutant]) {
        acc[pollutant] = [];
      }
      acc[pollutant].push(measurement);
      return acc;
    }, {} as { [key: string]: Measurement[] });
  }

  /**
   * Crea series de datos para el gráfico principal (colores neutros)
   * @param groupedByPollutant Mediciones agrupadas por contaminante
   * @param timeLabels Etiquetas de tiempo
   * @param chronologicalMeasurements Mediciones ordenadas cronológicamente
   * @returns Array de series para el gráfico
   */
  private createRecentDataSeries(
    groupedByPollutant: { [key: string]: Measurement[] }, 
    timeLabels: string[], 
    chronologicalMeasurements: Measurement[]
  ): any[] {
    const colors = ['#495057', '#6c757d', '#868e96', '#adb5bd', '#ced4da'];
    
    return Object.keys(groupedByPollutant).map((pollutant, index) => {
      const pollutantMeasurements = groupedByPollutant[pollutant];
      
      // Ordenar las mediciones cronológicamente
      const sortedPollutantMeasurements = pollutantMeasurements.sort((a, b) => 
        new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
      );
      
      // Crear datos ordenados por tiempo
      const data = timeLabels.map((timeLabel, timeIndex) => {
        const targetDate = chronologicalMeasurements[timeIndex];
        const measurement = sortedPollutantMeasurements.find(m => {
          const measurementDate = new Date(m.dateTime).toLocaleDateString('es-ES', {
            month: '2-digit',
            day: '2-digit'
          });
          return measurementDate === timeLabel;
        });
        return measurement ? parseFloat(measurement.value) : null;
      });

      return {
        name: pollutant,
        type: 'line',
        data: data,
        smooth: true,
        connectNulls: false,
        itemStyle: { color: colors[index % colors.length] },
        lineStyle: { width: 2 }
      };
    });
  }

  /**
   * Crea series de datos para el gráfico de tendencias (colores dinámicos del ICA)
   * @param groupedByPollutant Mediciones agrupadas por contaminante
   * @param timeLabels Etiquetas de tiempo
   * @returns Array de series para el gráfico de tendencias
   */
  private createTrendsDataSeries(
    groupedByPollutant: { [key: string]: Measurement[] }, 
    timeLabels: string[]
  ): any[] {
    return Object.keys(groupedByPollutant).map((pollutant, index) => {
      const pollutantMeasurements = groupedByPollutant[pollutant];
      
      // Crear un mapa para búsqueda eficiente con conversión a ICA
      const measurementMap = new Map();
      pollutantMeasurements.forEach(m => {
        const dateKey = new Date(m.dateTime).toLocaleDateString('es-ES', {
          year: '2-digit',
          month: '2-digit',
          day: '2-digit'
        });
        // Convertir concentración de PM10 a ICA
        const concentration = parseFloat(m.value);
        const aqiValue = this.aqiCalculatorService.calculatePM10ToAQI(concentration);
        measurementMap.set(dateKey, aqiValue);
      });
      
      // Crear datos usando el mapa (ahora son valores de ICA)
      const data = timeLabels.map(timeLabel => {
        return measurementMap.get(timeLabel) || null;
      });

      // Crear colores individuales para cada punto basado en su valor ICA
      const itemColors = data.map(value => {
        if (value === null) return '#cccccc';
        return this.aqiCalculatorService.getAQIColorForValue(value);
      });

      // Calcular color promedio para la línea base
      const validValues = data.filter(d => d !== null) as number[];
      const averageValue = validValues.length > 0 
        ? validValues.reduce((sum, val) => sum + val, 0) / validValues.length 
        : 0;
      const baseLineColor = this.aqiCalculatorService.getAQIColorForValue(averageValue);
      
      return {
        name: pollutant,
        type: 'line',
        data: data.map((value, index) => ({
          value: value,
          itemStyle: {
            color: itemColors[index],
            borderColor: '#ffffff',
            borderWidth: 1
          }
        })),
        smooth: true,
        connectNulls: false,
        lineStyle: { 
          color: baseLineColor + '60',
          width: 2 
        },
        symbol: 'circle',
        symbolSize: 6,
        emphasis: {
          itemStyle: {
            borderWidth: 2,
            shadowBlur: 5,
            shadowColor: 'rgba(0, 0, 0, 0.3)'
          }
        }
      };
    });
  }
}