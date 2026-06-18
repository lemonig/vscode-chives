import * as https from 'https';
import { TextDecoder } from 'util';
import { StockInfo } from './models/stock';

const API_URL = 'https://qt.gtimg.cn/q=';
const TIMEOUT = 5000;

export async function fetchStocks(codes: string[]): Promise<StockInfo[]> {
  if (codes.length === 0) {
    return [];
  }

  const response = await request(`${API_URL}${codes.join(',')}`);
  return parseTencentResponse(response, codes);
}

function request(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { Referer: 'https://finance.qq.com/' } }, (res) => {
      const chunks: Buffer[] = [];

      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(chunks);
        resolve(new TextDecoder('gbk').decode(buffer));
      });
    });

    req.setTimeout(TIMEOUT, () => {
      req.destroy(new Error('接口请求超时'));
    });

    req.on('error', reject);
  });
}

function parseTencentResponse(response: string, codes: string[]): StockInfo[] {
  const codeSet = new Set(codes);

  return response
    .split(';')
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseTencentLine)
    .filter((stock): stock is StockInfo => stock !== undefined && codeSet.has(stock.code));
}

function parseTencentLine(line: string): StockInfo | undefined {
  const match = line.match(/^v_([a-z]{2}\d{6})="(.+)"$/i);
  if (!match) {
    return undefined;
  }

  const code = match[1].toLowerCase();
  const fields = match[2].split('~');
  const name = fields[1] || code;
  const price = toNumber(fields[3]);
  const yesterdayClose = toNumber(fields[4]);
  const openPrice = toNumber(fields[5]);
  const changeValue = toNumber(fields[31], price - yesterdayClose);
  const changePercent = toNumber(fields[32], yesterdayClose ? (changeValue / yesterdayClose) * 100 : 0);
  const updateTime = formatUpdateTime(fields[30]);

  return {
    code,
    name,
    price,
    changePercent,
    changeValue,
    openPrice,
    yesterdayClose,
    updateTime
  };
}

function toNumber(value: string | undefined, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatUpdateTime(value: string | undefined): string {
  if (!value || value.length < 14) {
    return '';
  }

  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)} ${value.slice(8, 10)}:${value.slice(10, 12)}:${value.slice(12, 14)}`;
}
