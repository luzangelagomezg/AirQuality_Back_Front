import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface User {
  id: number;
  email: string;
  username?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
}

export interface LoginError {
  message: string;
  error: string;
  statusCode: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly API_URL = environment.apiUrl;
  private currentUserSubject: BehaviorSubject<User | null>;
  public currentUser: Observable<User | null>;

  constructor(private http: HttpClient) {
    const storedUser = localStorage.getItem('currentUser');
    this.currentUserSubject = new BehaviorSubject<User | null>(
      storedUser ? JSON.parse(storedUser) : null
    );
    this.currentUser = this.currentUserSubject.asObservable();
  }

  public get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  login(email: string, password: string): Observable<{ success: boolean; message?: string }> {
    const loginData: LoginRequest = { email, password };

    return this.http.post<LoginResponse>(`${this.API_URL}/auth/login`, loginData)
      .pipe(
        map(response => {
          if (response.access_token) {
            // Decodificar el JWT para obtener información del usuario
            const tokenPayload = this.decodeToken(response.access_token);
            const user: User = {
              id: tokenPayload.sub,
              email: tokenPayload.email,
              username: tokenPayload.email.split('@')[0] // Usar la parte antes del @ como username
            };
            
            localStorage.setItem('currentUser', JSON.stringify(user));
            localStorage.setItem('access_token', response.access_token);
            this.currentUserSubject.next(user);
            
            return { success: true };
          }
          return { success: false, message: 'No se recibió token de acceso' };
        }),
        catchError((error: HttpErrorResponse) => {
          let errorMessage = 'Error de conexión';
          
          if (error.error && error.error.message) {
            errorMessage = error.error.message;
          } else if (error.status === 401) {
            errorMessage = 'Credenciales inválidas';
          } else if (error.status === 0) {
            errorMessage = 'No se pudo conectar al servidor';
          }
          
          return throwError(() => ({ success: false, message: errorMessage }));
        })
      );
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('access_token');
    this.currentUserSubject.next(null);
  }

  isAuthenticated(): boolean {
    const token = localStorage.getItem('access_token');
    if (!token) {
      return false;
    }
    
    // Verificar si el token no ha expirado
    try {
      const tokenPayload = this.decodeToken(token);
      const currentTime = Math.floor(Date.now() / 1000);
      return tokenPayload.exp > currentTime;
    } catch {
      return false;
    }
  }

  getToken(): string | null {
    return localStorage.getItem('access_token');
  }

  private decodeToken(token: string): any {
    try {
      const payload = token.split('.')[1];
      return JSON.parse(atob(payload));
    } catch (error) {
      throw new Error('Token inválido');
    }
  }
}