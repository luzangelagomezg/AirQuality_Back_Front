import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class NavigationService {

  constructor(private router: Router) { }

  /**
   * Navega al dashboard y hace scroll a una sección específica
   * @param sectionId ID de la sección a la que hacer scroll
   * @param smooth Si usar scroll suave o no
   */
  navigateToSection(sectionId: string, smooth: boolean = true): void {
    // Si ya estamos en el dashboard, hacer scroll directo
    if (this.router.url === '/dashboard' || this.router.url === '/') {
      this.scrollToSection(sectionId, smooth);
    } else {
      // Navegar al dashboard y luego hacer scroll
      this.router.navigate(['/dashboard']).then((success) => {
        if (success) {
          // Esperar un poco para que el componente se renderice
          setTimeout(() => {
            this.scrollToSection(sectionId, smooth);
          }, 300);
        }
      }).catch((error) => {
        console.error('Error navigating to dashboard:', error);
      });
    }
  }

  /**
   * Hace scroll a una sección específica de la página
   * @param sectionId ID de la sección
   * @param smooth Si usar scroll suave
   */
  private scrollToSection(sectionId: string, smooth: boolean = true): void {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
        block: 'start',
        inline: 'nearest'
      });
      
      // Agregar un efecto visual temporal para resaltar la sección
      this.highlightSection(element);
    } else {
      console.warn(`Sección con ID '${sectionId}' no encontrada`);
    }
  }

  /**
   * Agrega un efecto visual temporal para resaltar una sección
   * @param element Elemento DOM a resaltar
   */
  private highlightSection(element: HTMLElement): void {
    // Agregar clase de resaltado
    element.classList.add('section-highlight');
    
    // Remover la clase después de 2 segundos
    setTimeout(() => {
      element.classList.remove('section-highlight');
    }, 2000);
  }

  /**
   * Navega específicamente a la sección de alertas recientes
   */
  navigateToAlertsSection(): void {
    this.navigateToSection('alertas-recientes');
  }

  /**
   * Navega a una sección específica del dashboard
   * @param section Nombre de la sección ('alertas', 'tendencias', 'sensores', etc.)
   */
  navigateToDashboardSection(section: string): void {
    const sectionMap: { [key: string]: string } = {
      'alertas': 'alertas-recientes',
      'tendencias': 'tendencias-calidad',
      'sensores': 'estado-sensores',
      'resumen': 'resumen-general'
    };

    const sectionId = sectionMap[section] || section;
    this.navigateToSection(sectionId);
  }
}