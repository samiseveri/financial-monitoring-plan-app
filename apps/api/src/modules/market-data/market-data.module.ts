import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EodhdAdapter } from './eodhd.adapter';
import { MockMarketDataAdapter } from './mock.adapter';
import { MARKET_DATA_PORT } from './market-data.port';

@Global()
@Module({
  providers: [
    EodhdAdapter,
    MockMarketDataAdapter,
    {
      provide: MARKET_DATA_PORT,
      inject: [ConfigService, EodhdAdapter, MockMarketDataAdapter],
      useFactory: (
        config: ConfigService,
        eodhd: EodhdAdapter,
        mock: MockMarketDataAdapter,
      ) => {
        const useMock = config.get<string>('MOCK_MARKET_DATA') === 'true';
        const hasKey = !!config.get<string>('EODHD_API_KEY')?.trim();
        return useMock || !hasKey ? mock : eodhd;
      },
    },
  ],
  exports: [MARKET_DATA_PORT, EodhdAdapter],
})
export class MarketDataModule {}
