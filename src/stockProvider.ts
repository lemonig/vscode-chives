import * as vscode from 'vscode';
import { StockGroupConfig } from './config';
import { getStockTrend, StockInfo } from './models/stock';

export class StockProvider implements vscode.TreeDataProvider<GroupItem | StockItem | MessageItem> {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<GroupItem | StockItem | MessageItem | undefined | void>();
  readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;

  private groups: StockGroupConfig[] = [];
  private stockMap = new Map<string, StockInfo>();
  private message = '暂无自选股';

  getTreeItem(element: GroupItem | StockItem | MessageItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: GroupItem | StockItem | MessageItem): vscode.ProviderResult<Array<GroupItem | StockItem | MessageItem>> {
    if (element instanceof GroupItem) {
      return element.group.stocks.map((code) => new StockItem(this.toStockInfo(code), element.group.name));
    }

    if (element) {
      return [];
    }

    if (this.groups.length === 0 || this.groups.every((group) => group.stocks.length === 0)) {
      return [new MessageItem(this.message)];
    }

    return this.groups.map((group) => new GroupItem(group));
  }

  update(groups: StockGroupConfig[], stocks: StockInfo[]): void {
    this.groups = groups;
    this.stockMap = new Map(stocks.map((stock) => [stock.code, stock]));
    this.message = '暂无自选股';
    this.onDidChangeTreeDataEmitter.fire();
  }

  updateStocks(stocks: StockInfo[]): void {
    this.stockMap = new Map(stocks.map((stock) => [stock.code, stock]));
    this.onDidChangeTreeDataEmitter.fire();
  }

  showError(groups: StockGroupConfig[]): void {
    this.groups = groups;
    this.stockMap = new Map();
    this.message = '⚠ 数据获取失败';
    this.onDidChangeTreeDataEmitter.fire();
  }

  private toStockInfo(code: string): StockInfo {
    return this.stockMap.get(code) ?? {
      code,
      name: code,
      price: 0,
      changePercent: 0,
      changeValue: 0,
      openPrice: 0,
      yesterdayClose: 0,
      updateTime: ''
    };
  }
}

export class GroupItem extends vscode.TreeItem {
  constructor(readonly group: StockGroupConfig) {
    super(group.name, vscode.TreeItemCollapsibleState.Expanded);
    this.description = `${group.stocks.length}`;
    this.contextValue = 'group';
    this.iconPath = new vscode.ThemeIcon('folder');
  }
}

export class StockItem extends vscode.TreeItem {
  constructor(readonly stock: StockInfo, readonly groupName?: string) {
    super(stock.name, vscode.TreeItemCollapsibleState.None);

    const sign = stock.changePercent > 0 ? '+' : '';
    this.description = `${stock.price.toFixed(2)}  ${sign}${stock.changePercent.toFixed(2)}%`;
    this.tooltip = `${stock.name} (${stock.code})\n当前价：${stock.price.toFixed(2)}\n涨跌额：${sign}${stock.changeValue.toFixed(2)}\n涨跌幅：${sign}${stock.changePercent.toFixed(2)}%\n更新时间：${stock.updateTime}`;
    this.contextValue = 'stock';
    this.command = {
      command: 'stock.openStock',
      title: '打开股票网页',
      arguments: [this]
    };
    this.iconPath = getIcon(stock);
  }
}

class MessageItem extends vscode.TreeItem {
  constructor(message: string) {
    super(message, vscode.TreeItemCollapsibleState.None);
    this.contextValue = 'message';
  }
}

function getIcon(stock: StockInfo): vscode.ThemeIcon {
  const trend = getStockTrend(stock);

  if (trend === 'up') {
    return new vscode.ThemeIcon('arrow-up', new vscode.ThemeColor('charts.red'));
  }

  if (trend === 'down') {
    return new vscode.ThemeIcon('arrow-down', new vscode.ThemeColor('charts.green'));
  }

  return new vscode.ThemeIcon('dash', new vscode.ThemeColor('descriptionForeground'));
}
