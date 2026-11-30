import { Component, OnInit, signal } from '@angular/core';
import { CounterService } from './counter.service';

@Component({
  selector: 'app-root',
  imports: [],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  value = signal<number | null>(null);
  errorMessage = signal('');

  constructor(private counterService: CounterService) {}

  ngOnInit(): void {
    this.loadCounter();
  }

  loadCounter(): void {
    this.counterService.getCounter().subscribe({
      next: (response) => {
        this.value.set(response.value);
        this.errorMessage.set('');
      },
      error: () => {
        this.errorMessage.set('Errore durante il caricamento del counter');
      },
    });
  }

  increment(): void {
    this.counterService.incrementCounter().subscribe({
      next: (response) => {
        this.value.set(response.value);
        this.errorMessage.set('');
      },
      error: () => {
        this.errorMessage.set("Errore durante l'incremento del counter");
      },
    });
  }
}
