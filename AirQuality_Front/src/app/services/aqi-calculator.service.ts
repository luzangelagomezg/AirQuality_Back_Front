import { Injectable } from '@angular/core';

export interface AQICategory {
  text: string;
  color: string;
  bgColor: string;
}

@Injectable({
  providedIn: 'root'
})
export class AqiCalculatorService {

  // Tabla de rangos para PM10 (concentración en μg/m³)
  private pm10Ranges = [
    { ilo: 0, ihi: 50, clo: 0, chi: 54 },      // Bueno
    { ilo: 51, ihi: 100, clo: 55, chi: 154 },  // Moderado
    { ilo: 101, ihi: 150, clo: 155, chi: 254 }, // Dañino para grupos sensibles
    { ilo: 151, ihi: 200, clo: 255, chi: 354 }, // Dañino
    { ilo: 201, ihi: 300, clo: 355, chi: 424 }, // Muy dañino
    { ilo: 301, ihi: 500, clo: 425, chi: 604 }  // Peligroso
  ];

  constructor() { }

  /**
   * Determina la categoría del ICA basada en el valor
   * @param aqi Valor del ICA
   * @returns Información de la categoría (texto, color, color de fondo)
   */
  getAQICategory(aqi: number): AQICategory {
    if (aqi >= 0 && aqi <= 50) {
      return { text: 'Bueno', color: 'success', bgColor: '#28a745' };
    } else if (aqi >= 51 && aqi <= 100) {
      return { text: 'Moderado', color: 'warning', bgColor: '#ffc107' };
    } else if (aqi >= 101 && aqi <= 150) {
      return { text: 'Insalubre para grupos sensibles', color: 'warning', bgColor: '#fd7e14' };
    } else if (aqi >= 151 && aqi <= 200) {
      return { text: 'Insalubre', color: 'danger', bgColor: '#dc3545' };
    } else if (aqi >= 201 && aqi <= 300) {
      return { text: 'Muy insalubre', color: 'secondary', bgColor: '#6c757d' };
    } else if (aqi >= 301) {
      return { text: 'Peligroso', color: 'dark', bgColor: '#6f42c1' };
    } else {
      return { text: 'Sin datos', color: 'secondary', bgColor: '#6c757d' };
    }
  }

  /**
   * Obtiene el color específico para un valor del ICA
   * @param value Valor individual del ICA
   * @returns Color hexadecimal correspondiente
   */
  getAQIColorForValue(value: number): string {
    if (value >= 0 && value <= 50) {
      return '#28a745'; // Verde - Bueno
    } else if (value >= 51 && value <= 100) {
      return '#ffc107'; // Amarillo - Moderado
    } else if (value >= 101 && value <= 150) {
      return '#fd7e14'; // Naranja - Insalubre para grupos sensibles
    } else if (value >= 151 && value <= 200) {
      return '#dc3545'; // Rojo - Insalubre
    } else if (value >= 201 && value <= 300) {
      return '#6c757d'; // Gris - Muy insalubre
    } else if (value >= 301) {
      return '#6f42c1'; // Púrpura - Peligroso
    } else {
      return '#6c757d'; // Gris - Sin datos
    }
  }

  /**
   * Convierte una concentración de PM10 (μg/m³) a valor de ICA
   * @param concentration Concentración de PM10 en μg/m³
   * @returns Valor de ICA calculado
   */
  calculatePM10ToAQI(concentration: number): number {
    if (concentration < 0) {
      return 0;
    }

    // Si la concentración excede el rango máximo, limitar al máximo
    if (concentration > 604) {
      concentration = 604;
    }

    // Encontrar el rango apropiado
    for (const range of this.pm10Ranges) {
      if (concentration >= range.clo && concentration <= range.chi) {
        // Aplicar la fórmula del ICA
        const aqi = ((range.ihi - range.ilo) / (range.chi - range.clo)) * (concentration - range.clo) + range.ilo;
        return Math.round(aqi);
      }
    }

    // Si no se encuentra en ningún rango, retornar 0
    return 0;
  }

  /**
   * Calcula el ICA promedio de una lista de mediciones (CORRECTO)
   * Convierte las concentraciones de PM10 a valores de ICA antes de promediar
   * @param measurements Array de mediciones
   * @param limitToRecent Si es true, usa solo los últimos 30 registros
   * @returns ICA promedio calculado correctamente
   */
  calculateAverageAQI(measurements: any[], limitToRecent: boolean = false): number {
    if (!measurements || measurements.length === 0) {
      return 0;
    }

    let measurementsToCalculate = measurements;
    
    if (limitToRecent) {
      // Ordenar por fecha más reciente y tomar solo los últimos 30
      const sortedMeasurements = measurements.sort((a, b) => 
        new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
      );
      measurementsToCalculate = sortedMeasurements.slice(0, 30);
    }

    // Convertir cada concentración de PM10 a ICA y luego promediar
    const aqiValues = measurementsToCalculate.map(m => {
      const concentration = parseFloat(m.value);
      return this.calculatePM10ToAQI(concentration);
    });

    const totalAQI = aqiValues.reduce((sum, aqi) => sum + aqi, 0);
    return Math.round(totalAQI / aqiValues.length);
  }

  /**
   * Convierte una medición individual de PM10 a ICA
   * @param measurement Medición individual
   * @returns Valor de ICA calculado
   */
  getMeasurementAQI(measurement: any): number {
    const concentration = parseFloat(measurement.value);
    return this.calculatePM10ToAQI(concentration);
  }

  /**
   * Cuenta las mediciones que superan un umbral de riesgo (basado en ICA)
   * @param measurements Array de mediciones
   * @param threshold Umbral de ICA de riesgo (por defecto 50 - incluye Moderado)
   * @returns Número de mediciones de riesgo
   */
  countRiskReadings(measurements: any[], threshold: number = 50): number {
    if (!measurements || measurements.length === 0) {
      return 0;
    }
    
    // Convertir cada medición a ICA y contar las que superan el umbral
    return measurements.filter(m => {
      const aqi = this.getMeasurementAQI(m);
      return aqi > threshold;
    }).length;
  }
}