export interface StockInfo {
  code: string;
  name: string;
  price: number;
  changePercent: number;
  changeValue: number;
  openPrice: number;
  yesterdayClose: number;
  updateTime: string;
}

export type StockTrend = 'up' | 'down' | 'flat';

export function getStockTrend(stock: StockInfo): StockTrend {
  if (stock.changePercent > 0) {
    return 'up';
  }

  if (stock.changePercent < 0) {
    return 'down';
  }

  return 'flat';
}
