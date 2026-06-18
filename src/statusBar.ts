import * as vscode from 'vscode';
import { getShowStatusBar } from './config';
import { StockInfo } from './models/stock';

export class StockStatusBar {
  private items: vscode.StatusBarItem[] = [];

  update(stocks: StockInfo[]): void {
    this.clear();

    if (!getShowStatusBar() || stocks.length === 0) {
      return;
    }

    stocks.forEach((stock, index) => {
      const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100 - index);
      item.text = formatStock(stock);
      item.tooltip = `${stock.name}\n\n当前价：${stock.price.toFixed(2)}\n\n涨跌幅：${formatPercent(stock.changePercent)}\n\n更新时间：${stock.updateTime}`;
      item.command = {
        command: 'stock.openStock',
        title: '打开股票网页',
        arguments: [stock.code]
      };
      item.color = getColor(stock);
      item.show();
      this.items.push(item);
    });
  }

  showError(): void {
    this.clear();

    if (!getShowStatusBar()) {
      return;
    }

    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    item.text = '$(warning) 股票数据获取失败';
    item.color = new vscode.ThemeColor('statusBarItem.warningForeground');
    item.show();
    this.items.push(item);
  }

  dispose(): void {
    this.clear();
  }

  private clear(): void {
    this.items.forEach((item) => item.dispose());
    this.items = [];
  }
}

function formatStock(stock: StockInfo): string {
  const icon = stock.changePercent > 0 ? '🔺' : stock.changePercent < 0 ? '🔻' : '➖';
  return `${icon} ${stock.name} ${stock.price.toFixed(2)} ${formatPercent(stock.changePercent)}`;
}

function formatPercent(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

function getColor(stock: StockInfo): vscode.ThemeColor {
  if (stock.changePercent > 0) {
    return new vscode.ThemeColor('charts.red');
  }

  if (stock.changePercent < 0) {
    return new vscode.ThemeColor('charts.green');
  }

  return new vscode.ThemeColor('descriptionForeground');
}
