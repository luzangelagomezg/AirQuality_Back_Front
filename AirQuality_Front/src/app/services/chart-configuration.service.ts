import { Injectable } from '@angular/core';
import { EChartsOption } from 'echarts';
import { AqiCalculatorService } from './aqi-calculator.service';

@Injectable({
  providedIn: 'root'
})
export class ChartConfigurationService {

  constructor(private aqiCalculatorService: AqiCalculatorService) { }

  /**
   * Configuración inicial para el gráfico principal de calidad del aire
   * @returns Configuración de ECharts
   */
  getAirQualityChartOptions(): EChartsOption {
    return {
      title: {
        text: 'Seleccione una estación para ver datos',
        left: 'center',
        textStyle: {
          fontSize: 16,
          fontWeight: 'normal'
        }
      },
      tooltip: {
        trigger: 'axis'
      },
      legend: {
        data: [],
        bottom: 10
      },
      xAxis: {
        type: 'category',
        data: []
      },
      yAxis: {
        type: 'value',
        name: 'Concentración'
      },
      series: []
    };
  }

  /**
   * Configuración inicial para el gráfico de estado de sensores
   * @returns Configuración de ECharts
   */
  getSensorStatusChartOptions(): EChartsOption {
    return {
      title: {
        text: 'Estado de Sensores',
        left: 'center',
        textStyle: {
          fontSize: 16,
          fontWeight: 'normal'
        }
      },
      tooltip: {
        trigger: 'item'
      },
      legend: {
        orient: 'vertical',
        left: 'left'
      },
      series: [
        {
          name: 'Estado',
          type: 'pie',
          radius: '50%',
          data: [],
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }
      ]
    };
  }

  /**
   * Configuración inicial para el gráfico de tendencias
   * @returns Configuración de ECharts
   */
  getTrendsChartOptions(): EChartsOption {
    return {
      title: {
        text: 'Seleccione una estación para ver tendencias',
        left: 'center',
        textStyle: {
          fontSize: 16,
          fontWeight: 'normal'
        }
      },
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          let result = `<strong>${params[0].axisValue}</strong><br/>`;
          params.forEach((param: any) => {
            const value = param.value?.value || param.value;
            if (value !== null) {
              const category = this.aqiCalculatorService.getAQICategory(value);
              result += `${param.marker} ${param.seriesName}: ${value} <span style="color: ${category.bgColor}; font-weight: bold;">(${category.text})</span><br/>`;
            }
          });
          return result;
        }
      },
      legend: {
        data: [],
        bottom: 60
      },
      dataZoom: [
        {
          type: 'inside',
          start: 90,
          end: 100
        },
        {
          type: 'slider',
          start: 90,
          end: 100,
          bottom: 10
        }
      ],
      xAxis: {
        type: 'category',
        data: []
      },
      yAxis: {
        type: 'value',
        name: 'Concentración'
      },
      series: []
    };
  }

  /**
   * Obtiene las líneas de referencia para los límites del ICA
   * @returns Array de marcas para las líneas de referencia
   */
  private getICAReferenceLinesForTrends(): any[] {
    return [
      {
        yAxis: 50,
        lineStyle: {
          color: '#ffc107',
          type: 'dashed',
          width: 2
        },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: 'Moderado (50)',
          color: '#ffc107',
          fontSize: 10
        }
      },
      {
        yAxis: 100,
        lineStyle: {
          color: '#fd7e14',
          type: 'dashed',
          width: 2
        },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: 'Dañino grupos sensibles (100)',
          color: '#fd7e14',
          fontSize: 10
        }
      },
      {
        yAxis: 150,
        lineStyle: {
          color: '#dc3545',
          type: 'dashed',
          width: 2
        },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: 'Dañino (150)',
          color: '#dc3545',
          fontSize: 10
        }
      },
      {
        yAxis: 200,
        lineStyle: {
          color: '#6f42c1',
          type: 'dashed',
          width: 2
        },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: 'Muy dañino (200)',
          color: '#6f42c1',
          fontSize: 10
        }
      },
      {
        yAxis: 300,
        lineStyle: {
          color: '#721c24',
          type: 'dashed',
          width: 2
        },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: 'Peligroso (300)',
          color: '#721c24',
          fontSize: 10
        }
      }
    ];
  }

  /**
   * Actualiza las opciones del gráfico principal con nuevos datos
   * @param baseOptions Opciones base del gráfico
   * @param processedData Datos procesados
   * @param stationName Nombre de la estación
   * @param totalMeasurements Total de mediciones
   * @returns Opciones actualizadas del gráfico
   */
  updateAirQualityChartOptions(
    baseOptions: EChartsOption, 
    processedData: any, 
    stationName: string,
    totalMeasurements: number
  ): EChartsOption {
    return {
      ...baseOptions,
      title: {
        ...baseOptions.title,
        text: `Datos de ${stationName}`,
        subtext: `Últimos 30 días (${Math.min(totalMeasurements, 30)} mediciones)`
      },
      legend: {
        data: processedData.series.map((s: any) => s.name),
        bottom: 10
      },
      xAxis: {
        type: 'category',
        data: processedData.timeLabels
      },
      yAxis: {
        type: 'value',
        name: `(${processedData.unit})`
      },
      series: processedData.series
    };
  }

  /**
   * Actualiza las opciones del gráfico de tendencias con nuevos datos
   * @param baseOptions Opciones base del gráfico
   * @param processedData Datos procesados
   * @param stationName Nombre de la estación
   * @param totalMeasurements Total de mediciones
   * @returns Opciones actualizadas del gráfico
   */
  updateTrendsChartOptions(
    baseOptions: EChartsOption,
    processedData: any,
    stationName: string,
    totalMeasurements: number
  ): EChartsOption {
    // Agregar líneas de referencia a la primera serie
    const seriesWithMarkLines = [...processedData.series];
    if (seriesWithMarkLines.length > 0) {
      seriesWithMarkLines[0] = {
        ...seriesWithMarkLines[0],
        markLine: {
          data: this.getICAReferenceLinesForTrends(),
          silent: true,
          symbol: 'none'
        }
      };
    }

    return {
      ...baseOptions,
      title: {
        ...baseOptions.title,
        text: `Tendencias de ${stationName}`,
      },
      legend: {
        data: processedData.series.map((s: any) => s.name),
        bottom: 60
      },
      xAxis: {
        type: 'category',
        data: processedData.timeLabels
      },
      yAxis: {
        type: 'value',
        name: `(${processedData.unit})`
      },
      series: seriesWithMarkLines
    };
  }

  /**
   * Actualiza el gráfico de estado de sensores
   * @param baseOptions Opciones base del gráfico
   * @param activeStations Número de estaciones activas
   * @param disconnectedStations Número de estaciones desconectadas
   * @returns Opciones actualizadas del gráfico
   */
  updateSensorStatusChartOptions(
    baseOptions: EChartsOption,
    activeStations: number,
    disconnectedStations: number = 0
  ): EChartsOption {
    return {
      ...baseOptions,
      series: [
        {
          name: 'Estado',
          type: 'pie',
          radius: '50%',
          data: [
            { 
              value: activeStations, 
              name: 'Activos', 
              itemStyle: { color: '#28a745' } 
            },
            { 
              value: disconnectedStations, 
              name: 'Desconectados', 
              itemStyle: { color: '#dc3545' } 
            }
          ],
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }
      ]
    };
  }
}