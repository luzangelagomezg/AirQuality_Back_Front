import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Alert {
  id: number;
  content: string;
  alertDateTime: string;
  isRead: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AlertService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  /**
   * Obtiene todas las alertas disponibles
   * @returns Observable con el array de alertas
   */
  getAlerts(): Observable<Alert[]> {
    return this.http.get<Alert[]>(`${this.apiUrl}/alerts`);
  }

  /**
   * Marca una alerta como leída
   * @param alertId ID de la alerta
   * @returns Observable de la operación
   */
  markAsRead(alertId: number): Observable<any> {
    return this.http.patch(`${this.apiUrl}/alerts/${alertId}/read`, {});
  }

  /**
   * Obtiene solo las alertas no leídas
   * @returns Observable con el array de alertas no leídas
   */
  getUnreadAlerts(): Observable<Alert[]> {
    return this.http.get<Alert[]>(`${this.apiUrl}/alerts?unread=true`);
  }

  /**
   * Obtiene las alertas más recientes (límite configurable)
   * @param limit Número máximo de alertas a obtener
   * @returns Observable con el array de alertas recientes
   */
  getRecentAlerts(limit: number = 10): Observable<Alert[]> {
    return this.http.get<Alert[]>(`${this.apiUrl}/alerts?limit=${limit}`);
  }

  /**
   * Formatea una fecha para mostrar tiempo relativo
   * @param dateTime Fecha y hora de la alerta
   * @returns Texto formateado ("Hace 2 horas", "Hace 1 día", etc.)
   */
  getRelativeTime(dateTime: string): string {
    const now = new Date();
    const alertTime = new Date(dateTime);
    const diffInMs = now.getTime() - alertTime.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInMinutes < 60) {
      return `Hace ${diffInMinutes} minuto${diffInMinutes !== 1 ? 's' : ''}`;
    } else if (diffInHours < 24) {
      return `Hace ${diffInHours} hora${diffInHours !== 1 ? 's' : ''}`;
    } else if (diffInDays < 7) {
      return `Hace ${diffInDays} día${diffInDays !== 1 ? 's' : ''}`;
    } else {
      return alertTime.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    }
  }

  /**
   * Extrae hashtags del contenido de la alerta
   * @param content Contenido de la alerta
   * @returns Array de hashtags encontrados
   */
  extractHashtags(content: string): string[] {
    const hashtagRegex = /#[a-zA-Z0-9_]+/g;
    return content.match(hashtagRegex) || [];
  }

  /**
   * Limpia el contenido de la alerta removiendo hashtags para mostrar texto limpio
   * @param content Contenido original
   * @returns Contenido sin hashtags
   */
  getCleanContent(content: string): string {
    return content.replace(/#[a-zA-Z0-9_]+/g, '').trim();
  }
}