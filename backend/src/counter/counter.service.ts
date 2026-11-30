import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

@Injectable()
export class CounterService {
  private readonly filePath = this.getCounterFilePath();

  async getCounter(): Promise<number> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      const counter = Number(content.trim());

      if (!Number.isInteger(counter) || counter < 0) {
        throw new Error(
          `Il file del contatore contiene un valore non valido: "${content.trim()}"`,
        );
      }

      return counter;
    } catch (error: unknown) {
      if (this.isNodeError(error) && error.code === 'ENOENT') {
        return 0;
      }

      console.error(`Errore durante la lettura di ${this.filePath}:`, error);

      throw new InternalServerErrorException(
        'Impossibile leggere il contatore',
      );
    }
  }

  async incrementCounter(): Promise<number> {
    const currentCounter = await this.getCounter();
    const newCounter = currentCounter + 1;

    try {
      await mkdir(dirname(this.filePath), {
        recursive: true,
      });

      await writeFile(this.filePath, newCounter.toString(), 'utf-8');

      return newCounter;
    } catch (error: unknown) {
      console.error(`Errore durante la scrittura di ${this.filePath}:`, error);

      throw new InternalServerErrorException(
        'Impossibile incrementare il contatore',
      );
    }
  }

  private getCounterFilePath(): string {
    const configuredPath = process.env.COUNTER_FILE ?? 'data/counter.txt';

    return resolve(process.cwd(), configuredPath);
  }

  private isNodeError(error: unknown): error is NodeJS.ErrnoException {
    return error instanceof Error;
  }
}
