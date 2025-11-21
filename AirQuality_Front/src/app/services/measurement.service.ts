import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface MeasurementStation {
  stationID: number;
  stationName: string;
}

export interface MeasurementPollutant {
  pollutantID: number;
  description: string;
  unitOfMeasure: string;
}

export interface Measurement {
  measurementID: number;
  station: MeasurementStation;
  dateTime: string;
  pollutant: MeasurementPollutant;
  value: string;
}

@Injectable({
  providedIn: 'root'
})
export class MeasurementService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  getMeasurementsByStation(stationId: number): Observable<Measurement[]> {
    return this.http.get<Measurement[]>(`${this.apiUrl}/measurements/station/${stationId}`);
  }
}