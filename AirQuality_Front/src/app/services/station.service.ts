import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Location {
  locationID: number;
  locationName: string;
  latitude: number;
  longitude: number;
}

export interface Pollutant {
  pollutantID: number;
  description: string;
  unitOfMeasure: string;
}

export interface Station {
  stationID: number;
  stationName: string;
  location: Location;
  pollutant: Pollutant;
}

@Injectable({
  providedIn: 'root'
})
export class StationService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  getStations(): Observable<Station[]> {
    return this.http.get<Station[]>(`${this.apiUrl}/stations`);
  }
}