import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { RealtimeGateway } from './realtime.gateway';
import appConfig from '../config/app.config';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: (config: any) => ({
        secret: config.get('jwt.secret'),
      }),
      inject: [appConfig.KEY],
    }),
  ],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
