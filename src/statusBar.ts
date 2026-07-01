import * as vscode from 'vscode';
import { getShowStatusBar } from './config';
import { StockInfo } from './models/stock';

interface StockStatusBarEntry {
  nameItem: vscode.StatusBarItem;
  valueItem: vscode.StatusBarItem;
  nameText?: string;
  valueText?: string;
  tooltip?: string;
  colorId?: string;
  visible: boolean;
}

export class StockStatusBar {
  private entries: StockStatusBarEntry[] = [];

  update(stocks: StockInfo[]): void {
    if (!getShowStatusBar() || stocks.length === 0) {
      this.hideFrom(0);
      return;
    }

    this.ensureEntryCount(stocks.length);

    stocks.forEach((stock, index) => {
      const entry = this.entries[index];
      const tooltip = formatTooltip(stock);
      const nameText = stock.name;
      const valueText = formatValue(stock);
      const colorId = getColorId(stock);

      if (entry.nameText !== nameText) {
        entry.nameItem.text = nameText;
        entry.nameText = nameText;
      }

      if (entry.tooltip !== tooltip) {
        entry.nameItem.tooltip = tooltip;
        entry.valueItem.tooltip = tooltip;
        entry.tooltip = tooltip;
      }

      if (entry.valueText !== valueText) {
        entry.valueItem.text = valueText;
        entry.valueText = valueText;
      }

      if (entry.colorId !== colorId) {
        entry.nameItem.color = new vscode.ThemeColor(colorId);
        entry.valueItem.color = new vscode.ThemeColor(colorId);
        entry.colorId = colorId;
      }

      if (!entry.visible) {
        entry.nameItem.show();
        entry.valueItem.show();
        entry.visible = true;
      }
    });

    this.hideFrom(stocks.length);
  }

  showError(): void {
    if (!getShowStatusBar()) {
      this.hideFrom(0);
      return;
    }

    this.ensureEntryCount(1);
    const entry = this.entries[0];

    if (entry.nameText !== '股票') {
      entry.nameItem.text = '股票';
      entry.nameText = '股票';
    }

    if (entry.valueText !== '$(warning) 数据获取失败') {
      entry.valueItem.text = '$(warning) 数据获取失败';
      entry.valueText = '$(warning) 数据获取失败';
    }

    if (entry.tooltip !== '点击选择状态栏股票') {
      entry.nameItem.tooltip = '点击选择状态栏股票';
      entry.valueItem.tooltip = '点击选择状态栏股票';
      entry.tooltip = '点击选择状态栏股票';
    }

    if (entry.colorId !== 'statusBarItem.warningForeground') {
      entry.nameItem.color = new vscode.ThemeColor('statusBarItem.warningForeground');
      entry.valueItem.color = new vscode.ThemeColor('statusBarItem.warningForeground');
      entry.colorId = 'statusBarItem.warningForeground';
    }

    if (!entry.visible) {
      entry.nameItem.show();
      entry.valueItem.show();
      entry.visible = true;
    }

    this.hideFrom(1);
  }

  dispose(): void {
    this.entries.forEach((entry) => {
      entry.nameItem.dispose();
      entry.valueItem.dispose();
    });
    this.entries = [];
  }

  private ensureEntryCount(count: number): void {
    for (let index = this.entries.length; index < count; index += 1) {
      const priority = 100 - index * 2;
      const nameItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, priority);
      const valueItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, priority - 1);
      const command = {
        command: 'stock.selectStatusBarStocks',
        title: '选择状态栏股票'
      };

      nameItem.command = command;
      valueItem.command = command;

      this.entries.push({ nameItem, valueItem, visible: false });
    }
  }

  private hideFrom(index: number): void {
    for (let currentIndex = index; currentIndex < this.entries.length; currentIndex += 1) {
      const entry = this.entries[currentIndex];
      if (entry.visible) {
        entry.nameItem.hide();
        entry.valueItem.hide();
        entry.visible = false;
      }
    }
  }
}

function formatTooltip(stock: StockInfo): string {
  return `${stock.name}\n\n当前价：${stock.price.toFixed(2)}\n\n涨跌幅：${formatPercent(stock.changePercent)}\n\n更新时间：${stock.updateTime}\n\n点击选择状态栏股票`;
}

function formatValue(stock: StockInfo): string {
  const icon = stock.changePercent > 0 ? '🔺' : stock.changePercent < 0 ? '🔻' : '➖';
  return `${icon}${stock.price.toFixed(2)} ${formatPercent(stock.changePercent)}`;
}

function formatPercent(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

function getColorId(stock: StockInfo): string {
  if (stock.changePercent > 0) {
    return 'charts.red';
  }

  if (stock.changePercent < 0) {
    return 'charts.green';
  }

  return 'descriptionForeground';
}
