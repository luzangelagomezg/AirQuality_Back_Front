import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Alert } from '../../services/alert.service';

@Component({
  selector: 'app-alert-detail-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="modal fade show" 
         [style.display]="isVisible ? 'block' : 'none'" 
         tabindex="-1" 
         role="dialog"
         [attr.aria-hidden]="!isVisible">
      <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
          <div class="modal-header bg-primary text-white">
            <h5 class="modal-title">
              <i class="bx bx-bell me-2"></i>
              Detalle de Alerta
            </h5>
            <button type="button" class="btn-close btn-close-white" (click)="onClose()"></button>
          </div>
          
          <div class="modal-body" *ngIf="alert">
            <div class="row">
              <div class="col-md-8">
                <div class="alert-content">
                  <h6 class="text-muted mb-2">Contenido de la Alerta</h6>
                  <p class="mb-3">{{ getCleanContent(alert.content) }}</p>
                  
                  <div *ngIf="extractHashtags(alert.content).length > 0" class="mb-3">
                    <h6 class="text-muted mb-2">Etiquetas</h6>
                    <span *ngFor="let hashtag of extractHashtags(alert.content)" 
                          class="badge me-1"
                          [ngClass]="{
                            'bg-primary': hashtag.includes('calidaddelaire'),
                            'bg-success': hashtag.includes('maintenance'),
                            'bg-warning text-dark': hashtag.includes('sensor'),
                            'bg-info': !hashtag.includes('calidaddelaire') && !hashtag.includes('maintenance') && !hashtag.includes('sensor')
                          }">
                      {{ hashtag }}
                    </span>
                  </div>
                </div>
              </div>
              
              <div class="col-md-4">
                <div class="alert-metadata">
                  <h6 class="text-muted mb-2">Información</h6>
                  
                  <div class="mb-2">
                    <small class="text-muted d-block">ID de Alerta:</small>
                    <strong>#{{ alert.id }}</strong>
                  </div>
                  
                  <div class="mb-2">
                    <small class="text-muted d-block">Fecha y Hora:</small>
                    <strong>{{ formatDateTime(alert.alertDateTime) }}</strong>
                  </div>
                  
                  <div class="mb-2">
                    <small class="text-muted d-block">Tiempo Relativo:</small>
                    <span class="text-primary">{{ getRelativeTime(alert.alertDateTime) }}</span>
                  </div>
                  
                  <div class="mb-3">
                    <small class="text-muted d-block">Estado:</small>
                    <span class="badge" 
                          [ngClass]="alert.isRead ? 'bg-success' : 'bg-warning text-dark'">
                      {{ alert.isRead ? 'Leída' : 'No leída' }}
                    </span>
                  </div>
                  
                  <div *ngIf="!alert.isRead" class="text-center">
                    <button type="button" 
                            class="btn btn-sm btn-outline-primary"
                            [disabled]="markingAsRead"
                            (click)="onMarkAsRead()">
                      <span *ngIf="markingAsRead" class="spinner-border spinner-border-sm me-1"></span>
                      <i *ngIf="!markingAsRead" class="bx bx-check me-1"></i>
                      {{ markingAsRead ? 'Marcando...' : 'Marcar como leída' }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="onClose()">
              <i class="bx bx-x me-1"></i>
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Backdrop -->
    <div class="modal-backdrop fade show" 
         *ngIf="isVisible"
         (click)="onClose()"></div>
  `,
  styles: [`
    .modal {
      z-index: 1050;
    }
    
    .modal-backdrop {
      z-index: 1040;
    }
    
    .alert-content p {
      line-height: 1.6;
      font-size: 0.95rem;
    }
    
    .alert-metadata {
      background-color: #f8f9fa;
      padding: 1rem;
      border-radius: 0.375rem;
      border-left: 3px solid #007bff;
    }
    
    .badge {
      font-size: 0.75em;
    }
    
    .btn-close-white {
      filter: invert(1) grayscale(100%) brightness(200%);
    }
  `]
})
export class AlertDetailModalComponent {
  @Input() isVisible = false;
  @Input() alert: Alert | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() markAsRead = new EventEmitter<Alert>();
  
  markingAsRead = false;

  onClose(): void {
    this.close.emit();
  }
  
  onMarkAsRead(): void {
    if (this.alert && !this.alert.isRead && !this.markingAsRead) {
      this.markingAsRead = true;
      this.markAsRead.emit(this.alert);
    }
  }
  
  formatDateTime(dateTime: string): string {
    return new Date(dateTime).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }
  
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
  
  extractHashtags(content: string): string[] {
    const hashtagRegex = /#[a-zA-Z0-9_]+/g;
    return content.match(hashtagRegex) || [];
  }
  
  getCleanContent(content: string): string {
    return content.replace(/#[a-zA-Z0-9_]+/g, '').trim();
  }
}