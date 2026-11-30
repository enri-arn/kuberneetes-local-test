import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CounterModule } from './counter/counter.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    CounterModule,
  ],
})
export class AppModule {}
