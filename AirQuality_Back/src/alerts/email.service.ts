import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

export interface EmailAlert {
  subject: string;
  body: string;
  details: {
    ica: number;
    category: string;
    pollutant: string;
    value: number | string;
    station: string;
    dateTime: Date;
  };
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor() {
    this.initializeTransporter();
  }

  private initializeTransporter() {
    try {
      this.logger.log('🔧 Initializing email transporter...');
      
      const isSecure = process.env.EMAIL_SECURE === 'true';
      const rejectUnauthorized = process.env.EMAIL_REJECT_UNAUTHORIZED !== 'false';
      
      const config = {
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT || '587'),
        secure: isSecure, // true for 465, false for other ports
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
        // Configuración TLS más permisiva para desarrollo
        tls: {
          rejectUnauthorized: rejectUnauthorized,
          ciphers: 'SSLv3',
          secureProtocol: 'TLSv1_method',
        },
        // Configuración adicional para Gmail
        requireTLS: true,
        connectionTimeout: 60000, // 60 seconds
        greetingTimeout: 30000, // 30 seconds
        socketTimeout: 60000, // 60 seconds
      };

      this.logger.log(`📧 Email config: ${config.host}:${config.port}, user: ${config.auth.user}`);
      this.logger.log(`🔒 TLS config: rejectUnauthorized=${rejectUnauthorized}, secure=${isSecure}`);

      this.transporter = nodemailer.createTransport(config);

      // Verificar la configuración
      this.transporter.verify((error, success) => {
        if (error) {
          this.logger.error('❌ Email transporter verification failed:', error);
        } else {
          this.logger.log('✅ Email transporter is ready to send messages');
        }
      });

    } catch (error) {
      this.logger.error('❌ Failed to initialize email transporter:', error);
    }
  }

  async sendAlert(emailAlert: EmailAlert, userEmail?: string): Promise<boolean> {
    try {
      this.logger.log('📤 Attempting to send email alert...');
      this.logger.log(`📝 Subject: ${emailAlert.subject}`);
      this.logger.log(`📊 ICA: ${emailAlert.details.ica} (${emailAlert.details.category})`);

      const mailOptions = {
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: userEmail || process.env.EMAIL_TO_FALLBACK, // Usar email del usuario o fallback
        subject: emailAlert.subject,
        html: this.createEmailTemplate(emailAlert),
        text: emailAlert.body, // fallback plain text
      };

      this.logger.log(`📧 Sending to: ${mailOptions.to} ${userEmail ? '(from user)' : '(fallback)'}`);
      this.logger.log(`📧 From: ${mailOptions.from}`);

      const result = await this.transporter.sendMail(mailOptions);
      
      this.logger.log('✅ Email sent successfully!');
      this.logger.log(`📧 Message ID: ${result.messageId}`);
      this.logger.log(`📧 Response: ${result.response}`);

      return true;
    } catch (error) {
      this.logger.error('❌ Failed to send email alert:', error);
      
      // Log más detalles del error
      if (error.code) {
        this.logger.error(`Error code: ${error.code}`);
      }
      if (error.response) {
        this.logger.error(`SMTP response: ${error.response}`);
      }
      if (error.responseCode) {
        this.logger.error(`Response code: ${error.responseCode}`);
      }

      return false;
    }
  }

  private createEmailTemplate(emailAlert: EmailAlert): string {
    const { details } = emailAlert;
    
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #f8d7da; color: #721c24; padding: 20px; border-radius: 5px; margin-bottom: 20px;">
          <h2 style="margin: 0; font-size: 24px;">🚨 Alerta de Calidad del Aire</h2>
        </div>
        
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 20px;">
          <h3 style="color: #495057; margin-top: 0;">Detalles de la Alerta</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; font-weight: bold;">ICA:</td>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; color: #dc3545; font-weight: bold;">${details.ica}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; font-weight: bold;">Categoría:</td>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${details.category}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; font-weight: bold;">Contaminante:</td>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${details.pollutant}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; font-weight: bold;">Valor:</td>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${details.value} µg/m³</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; font-weight: bold;">Estación:</td>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${details.station}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6; font-weight: bold;">Fecha y Hora:</td>
              <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${details.dateTime.toLocaleString('es-ES')}</td>
            </tr>
          </table>
        </div>

        <div style="background-color: #e9ecef; padding: 15px; border-radius: 5px;">
          <p style="margin: 0; color: #495057;">
            ${emailAlert.body}
          </p>
        </div>

        <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #dee2e6; font-size: 12px; color: #6c757d;">
          <p>Este es un mensaje automático del Sistema de Monitoreo de Calidad del Aire.</p>
        </div>
      </div>
    `;
  }

  async testConnection(): Promise<boolean> {
    try {
      this.logger.log('🧪 Testing email connection...');
      await this.transporter.verify();
      this.logger.log('✅ Email connection test successful');
      return true;
    } catch (error) {
      this.logger.error('❌ Email connection test failed:', error);
      return false;
    }
  }
}