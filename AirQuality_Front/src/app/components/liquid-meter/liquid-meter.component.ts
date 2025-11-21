import { Component, Input, OnInit, OnChanges, ElementRef, ViewChild, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as d3 from 'd3';

@Component({
  selector: 'app-liquid-meter',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="liquid-meter-container">
      <div #liquidMeter class="liquid-meter-svg"></div>
      <div class="liquid-meter-info">
        <div class="value">{{ formattedValue }}</div>
        <div class="label">{{ label }}</div>
        <div class="category" [style.color]="categoryColor">{{ category }}</div>
      </div>
    </div>
  `,
  styles: [`
    .liquid-meter-container {
      position: relative;
      width: 120px;
      height: 120px;
      margin: 0 auto;
    }

    .liquid-meter-svg {
      width: 100%;
      height: 100%;
    }

    .liquid-meter-info {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      text-align: center;
      z-index: 10;
      pointer-events: none;
    }

    .value {
      font-size: 20px;
      font-weight: bold;
      color: #333;
      line-height: 1;
    }

    .label {
      font-size: 10px;
      color: #666;
      margin-top: 2px;
    }

    .category {
      font-size: 8px;
      font-weight: bold;
      margin-top: 2px;
      text-transform: uppercase;
    }
  `]
})
export class LiquidMeterComponent implements OnInit, OnChanges {
  @ViewChild('liquidMeter', { static: true }) liquidMeterRef!: ElementRef;
  
  @Input() value: number = 0;
  @Input() maxValue: number = 300;
  @Input() label: string = 'ICA';
  @Input() category: string = 'Bueno';
  @Input() categoryColor: string = '#28a745';

  // Propiedad computada para mostrar el valor formateado
  get formattedValue(): string {
    return this.value.toFixed(1);
  }

  private svg: any;
  private width = 120;
  private height = 120;
  private radius = 50;

  ngOnInit() {
    this.createSvg();
    this.createLiquidMeter();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['value'] && this.svg) {
      this.updateLiquidMeter();
    }
  }

  private createSvg() {
    this.svg = d3.select(this.liquidMeterRef.nativeElement)
      .append('svg')
      .attr('width', this.width)
      .attr('height', this.height);
  }

  private createLiquidMeter() {
    const centerX = this.width / 2;
    const centerY = this.height / 2;

    // Crear el círculo exterior
    this.svg.append('circle')
      .attr('cx', centerX)
      .attr('cy', centerY)
      .attr('r', this.radius)
      .attr('fill', 'none')
      .attr('stroke', '#e9ecef')
      .attr('stroke-width', 3);

    // Crear el área de clipping circular
    this.svg.append('defs')
      .append('clipPath')
      .attr('id', 'clip-circle')
      .append('circle')
      .attr('cx', centerX)
      .attr('cy', centerY)
      .attr('r', this.radius - 2);

    // Crear el grupo para el líquido
    const liquidGroup = this.svg.append('g')
      .attr('clip-path', 'url(#clip-circle)');

    // Crear las ondas del líquido
    this.createWaves(liquidGroup, centerX, centerY);
    
    // Actualizar inicialmente
    this.updateLiquidMeter();
  }

  private createWaves(group: any, centerX: number, centerY: number) {
    const waveWidth = this.radius * 2;
    const waveHeight = 8;

    // Crear dos ondas para efecto más realista
    for (let i = 0; i < 2; i++) {
      const wave = group.append('path')
        .attr('class', `wave-${i}`)
        .attr('fill', i === 0 ? this.getLiquidColor() : this.getLiquidColor(0.7))
        .attr('opacity', i === 0 ? 0.8 : 0.4);

      // Animar las ondas
      this.animateWave(wave, centerX, centerY, waveWidth, waveHeight, i);
    }
  }

  private animateWave(wave: any, centerX: number, centerY: number, waveWidth: number, waveHeight: number, index: number) {
    const offset = index * Math.PI;
    const duration = 3000 + (index * 500);

    const animate = () => {
      const t = Date.now() / duration;
      const fillPercent = Math.max(0, Math.min(1, this.value / this.maxValue));
      const waveY = centerY + this.radius - (fillPercent * this.radius * 2);

      const pathData = this.generateWavePath(centerX, waveY, waveWidth, waveHeight, t + offset);
      wave.attr('d', pathData);

      requestAnimationFrame(animate);
    };

    animate();
  }

  private generateWavePath(centerX: number, waveY: number, width: number, height: number, time: number): string {
    const points: [number, number][] = [];
    const numPoints = 50;
    const bottomY = waveY + this.radius; // Punto inferior del círculo

    for (let i = 0; i <= numPoints; i++) {
      const x = (i / numPoints) * width + (centerX - width / 2);
      const y = waveY + Math.sin((i / numPoints) * Math.PI * 4 + time * Math.PI * 2) * height;
      points.push([x, y]);
    }

    // Cerrar el path para rellenar
    points.push([centerX + width / 2, bottomY]);
    points.push([centerX - width / 2, bottomY]);

    return d3.line()
      .curve(d3.curveBasis)
      (points) || '';
  }

  private updateLiquidMeter() {
    const waves = this.svg.selectAll('[class^="wave-"]');
    waves.attr('fill', (d: any, i: number) => 
      i === 0 ? this.getLiquidColor() : this.getLiquidColor(0.7)
    );
  }

  private getLiquidColor(opacity: number = 1): string {
    // Determinar color basado en el valor del ICA
    let color: string;
    
    if (this.value <= 50) {
      color = '#28a745'; // Verde - Bueno
    } else if (this.value <= 100) {
      color = '#ffc107'; // Amarillo - Moderado
    } else if (this.value <= 150) {
      color = '#fd7e14'; // Naranja - Dañino para grupos sensibles
    } else if (this.value <= 200) {
      color = '#dc3545'; // Rojo - Dañino
    } else if (this.value <= 300) {
      color = '#6f42c1'; // Púrpura - Muy dañino
    } else {
      color = '#721c24'; // Granate - Peligroso
    }

    return opacity < 1 ? this.hexToRgba(color, opacity) : color;
  }

  private hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}