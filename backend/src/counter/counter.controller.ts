import { Controller, Get, Post } from '@nestjs/common';
import { CounterService } from './counter.service';

@Controller('counter')
export class CounterController {
  constructor(private readonly counterService: CounterService) {}

  @Get()
  async getCounter(): Promise<{ value: number }> {
    const value = await this.counterService.getCounter();

    return { value };
  }

  @Post('increment')
  async incrementCounter(): Promise<{ value: number }> {
    const value = await this.counterService.incrementCounter();

    return { value };
  }
}
