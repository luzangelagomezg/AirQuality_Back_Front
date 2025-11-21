import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { AuthService, User } from '../../../services/auth.service';
import { AlertService, Alert } from '../../../services/alert.service';
import { NavigationService } from '../../../services/navigation.service';
import { AlertDetailModalComponent } from '../../alert-detail-modal/alert-detail-modal.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, AlertDetailModalComponent],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css']
})
export class HeaderComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  alerts: Alert[] = [];
  unreadAlerts: Alert[] = [];
  loadingAlerts = false;
  showAlertModal = false;
  selectedAlert: Alert | null = null;
  
  private alertSubscription?: Subscription;
  private refreshSubscription?: Subscription;

  constructor(
    private authService: AuthService,
    private alertService: AlertService,
    private navigationService: NavigationService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser.subscribe(user => {
      this.currentUser = user;
    });
    
    // Cargar alertas inicialmente
    this.loadAlerts();
    
    // Configurar actualización automática cada 30 segundos
    this.refreshSubscription = interval(30000).subscribe(() => {
      this.loadAlerts();
    });
  }
  
  ngOnDestroy(): void {
    if (this.alertSubscription) {
      this.alertSubscription.unsubscribe();
    }
    if (this.refreshSubscription) {
      this.refreshSubscription.unsubscribe();
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
  
  private loadAlerts(): void {
    this.loadingAlerts = true;
    
    this.alertSubscription = this.alertService.getAlerts().subscribe({
      next: (alerts) => {
        this.alerts = alerts.sort((a, b) => 
          new Date(b.alertDateTime).getTime() - new Date(a.alertDateTime).getTime()
        );
        this.unreadAlerts = alerts.filter(alert => !alert.isRead);
        this.loadingAlerts = false;
      },
      error: (error) => {
        console.error('Error loading alerts:', error);
        this.loadingAlerts = false;
      }
    });
  }
  
  // Método para obtener las primeras alertas no leídas para mostrar en el dropdown
  getRecentAlerts(): Alert[] {
    return this.unreadAlerts.slice(0, 3); // Mostrar solo las 3 alertas no leídas más recientes
  }
  
  // Método para obtener el conteo de alertas no leídas
  getUnreadCount(): number {
    return this.unreadAlerts.length;
  }
  
  // Método para abrir el modal de detalle de alerta
  openAlertDetail(alert: Alert): void {
    this.selectedAlert = alert;
    this.showAlertModal = true;
  }
  
  // Método para cerrar el modal
  closeAlertModal(): void {
    this.showAlertModal = false;
    this.selectedAlert = null;
  }
  
  // Método para marcar alerta como leída
  markAlertAsRead(alert: Alert): void {
    this.alertService.markAsRead(alert.id).subscribe({
      next: () => {
        // Actualizar el estado local
        alert.isRead = true;
        
        // Remover de la lista de alertas no leídas
        this.unreadAlerts = this.unreadAlerts.filter(a => a.id !== alert.id);
        
        // Actualizar también en la lista principal de alertas
        const alertIndex = this.alerts.findIndex(a => a.id === alert.id);
        if (alertIndex !== -1) {
          this.alerts[alertIndex].isRead = true;
        }
        
        // Cerrar el modal si esta alerta está siendo mostrada
        if (this.selectedAlert && this.selectedAlert.id === alert.id) {
          this.selectedAlert.isRead = true;
        }
        
        console.log(`Alerta ${alert.id} marcada como leída. Alertas no leídas restantes: ${this.unreadAlerts.length}`);
      },
      error: (error) => {
        console.error('Error marking alert as read:', error);
      }
    });
  }
  
  // Métodos auxiliares para el template
  getAlertTitle(content: string): string {
    const cleanContent = this.alertService.getCleanContent(content);
    return cleanContent.length > 50 ? cleanContent.substring(0, 47) + '...' : cleanContent;
  }
  
  getAlertMessage(content: string): string {
    const cleanContent = this.alertService.getCleanContent(content);
    return cleanContent.length > 80 ? cleanContent.substring(0, 77) + '...' : cleanContent;
  }
  
  getRelativeTime(dateTime: string): string {
    return this.alertService.getRelativeTime(dateTime);
  }
  
  // Método para obtener el icono según el contenido de la alerta
  getAlertIcon(content: string): string {
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('elevado') || lowerContent.includes('alto') || lowerContent.includes('crítico')) {
      return 'fas fa-exclamation-triangle bg-danger text-light';
    } else if (lowerContent.includes('mantenimiento') || lowerContent.includes('maintenance')) {
      return 'fas fa-tools bg-warning text-light';
    } else if (lowerContent.includes('conexión') || lowerContent.includes('restaurada') || lowerContent.includes('operativo')) {
      return 'fas fa-signal bg-success text-light';
    } else if (lowerContent.includes('sensor') || lowerContent.includes('detectó')) {
      return 'bx bx-wifi bg-info text-light';
    } else {
      return 'bx bx-bell bg-primary text-light';
    }
  }

  // Método para navegar a la sección de alertas en el dashboard
  navigateToAlertsSection(): void {
    this.navigationService.navigateToAlertsSection();
  }
}