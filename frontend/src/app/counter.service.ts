import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CounterResponse {
  value: number;
}

@Injectable({
  providedIn: 'root',
})
export class CounterService {
  constructor(private http: HttpClient) {}

  getCounter(): Observable<CounterResponse> {
    return this.http.get<CounterResponse>('/api/counter');
  }

  incrementCounter(): Observable<CounterResponse> {
    return this.http.post<CounterResponse>('/api/counter/increment', {});
  }
}
