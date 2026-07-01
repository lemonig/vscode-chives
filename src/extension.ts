import * as vscode from 'vscode';
import {
  addStatusBarCode,
  addStockCode,
  addStockGroup,
  getRefreshInterval,
  getStatusBarCodes,
  getStockCodes,
  getStockGroups,
  isValidStockCode,
  moveStockToGroup,
  normalizeStockCode,
  removeStatusBarCode,
  removeStockCode,
  removeStockGroup,
  renameStockGroup,
  setStatusBarCodes
} from './config';
import { StockInfo } from './models/stock';
import { fetchStocks } from './stockApi';
import { GroupItem, StockItem, StockProvider } from './stockProvider';
import { StockStatusBar } from './statusBar';

const CACHE_KEY = 'stock.cache';
const CACHE_TTL = 5 * 60 * 1000;
const MARKET_OPEN_MINUTES = 9 * 60;
const MARKET_CLOSE_MINUTES = 16 * 60;

interface StockCache {
  timestamp: number;
  stocks: StockInfo[];
}

let refreshTimer: NodeJS.Timeout | undefined;
let latestStocks: StockInfo[] = [];

export function activate(context: vscode.ExtensionContext): void {
  const provider = new StockProvider();
  const statusBar = new StockStatusBar();

  restoreCache(context, provider, statusBar);

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('stockWatchList', provider),
    statusBar,
    vscode.commands.registerCommand('stock.refresh', () => refresh(context, provider, statusBar, true)),
    vscode.commands.registerCommand('stock.addStock', async (target?: GroupItem) => {
      const input = await vscode.window.showInputBox({
        title: '添加股票',
        prompt: '请输入股票代码，例如 sh601985 或 sz002415',
        placeHolder: 'sh601985',
        validateInput: (value) => isValidStockCode(value) ? undefined : '请输入 sh 或 sz 开头的 6 位股票代码'
      });

      if (!input) {
        return;
      }

      const groupName = target?.group.name ?? await pickGroupName('选择分组');
      await addStockCode(input, groupName);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.removeStock', async (item?: StockItem) => {
      const code = item?.stock.code ?? await pickStockCode('删除股票');
      if (!code) {
        return;
      }

      await removeStockCode(code);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.addGroup', async () => {
      const name = await vscode.window.showInputBox({ title: '添加分组', prompt: '请输入分组名称' });
      if (!name) {
        return;
      }

      await addStockGroup(name);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.renameGroup', async (item?: GroupItem) => {
      const oldName = item?.group.name ?? await pickGroupName('选择要重命名的分组');
      if (!oldName) {
        return;
      }

      const newName = await vscode.window.showInputBox({ title: '重命名分组', value: oldName });
      if (!newName) {
        return;
      }

      await renameStockGroup(oldName, newName);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.removeGroup', async (item?: GroupItem) => {
      const name = item?.group.name ?? await pickGroupName('选择要删除的分组');
      if (!name) {
        return;
      }

      await removeStockGroup(name);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.addToStatusBar', async (item?: StockItem) => {
      const code = item?.stock.code ?? await pickStockCode('加入状态栏');
      if (!code) {
        return;
      }

      await addStatusBarCode(code);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.removeFromStatusBar', async (item?: StockItem) => {
      const code = item?.stock.code ?? await pickStatusBarCode('移出状态栏');
      if (!code) {
        return;
      }

      await removeStatusBarCode(code);
      await refresh(context, provider, statusBar, true);
    }),
    vscode.commands.registerCommand('stock.selectStatusBarStocks', async () => {
      await selectStatusBarStocks(context, provider, statusBar);
    }),
    vscode.commands.registerCommand('stock.copyCode', async (item?: StockItem) => {
      const code = item?.stock.code ?? await pickStockCode('复制股票代码');
      if (!code) {
        return;
      }

      await vscode.env.clipboard.writeText(code);
      vscode.window.showInformationMessage(`已复制：${code}`);
    }),
    vscode.commands.registerCommand('stock.searchStock', async () => {
      const stock = await pickStockBySearch();
      if (stock) {
        vscode.env.openExternal(vscode.Uri.parse(`https://quote.eastmoney.com/${stock.code}.html`));
      }
    }),
    vscode.commands.registerCommand('stock.manageStocks', async () => manageStocks(context, provider, statusBar)),
    vscode.commands.registerCommand('stock.openSettings', () => {
      vscode.commands.executeCommand('workbench.action.openSettings', 'stock');
    }),
    vscode.commands.registerCommand('stock.openStock', (target?: StockItem | string) => {
      const code = typeof target === 'string'
        ? target
        : target?.stock.code ?? latestStocks[0]?.code ?? getStockCodes()[0];
      if (!code) {
        return;
      }

      vscode.env.openExternal(vscode.Uri.parse(`https://quote.eastmoney.com/${code}.html`));
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('stock')) {
        startRefreshTimer(context, provider, statusBar);
        refresh(context, provider, statusBar, true);
      }
    })
  );

  refresh(context, provider, statusBar, true);
  startRefreshTimer(context, provider, statusBar);
}

export function deactivate(): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = undefined;
  }
}

async function refresh(context: vscode.ExtensionContext, provider: StockProvider, statusBar: StockStatusBar, force = false): Promise<void> {
  const groups = getStockGroups();
  const codes = getStockCodes();

  if (codes.length === 0) {
    provider.update(groups, []);
    statusBar.update([]);
    latestStocks = [];
    return;
  }

  try {
    const stocks = await fetchStocks(codes);
    latestStocks = stocks;
    provider.update(groups, stocks);
    statusBar.update(getStatusBarStocks(stocks));
    await saveCache(context, stocks);
  } catch (error) {
    provider.showError(groups);
    statusBar.showError();
    vscode.window.showWarningMessage('获取行情失败');
  }
}

function restoreCache(context: vscode.ExtensionContext, provider: StockProvider, statusBar: StockStatusBar): void {
  const cache = context.globalState.get<StockCache>(CACHE_KEY);
  if (!cache || Date.now() - cache.timestamp > CACHE_TTL) {
    return;
  }

  latestStocks = cache.stocks;
  provider.update(getStockGroups(), cache.stocks);
  statusBar.update(getStatusBarStocks(cache.stocks));
}

function saveCache(context: vscode.ExtensionContext, stocks: StockInfo[]): Thenable<void> {
  return context.globalState.update(CACHE_KEY, { timestamp: Date.now(), stocks });
}

function getStatusBarStocks(stocks: StockInfo[]): StockInfo[] {
  const stockMap = new Map(stocks.map((stock) => [stock.code, stock]));
  const statusBarCodes = getStatusBarCodes();
  const codes = statusBarCodes.length > 0 ? statusBarCodes : getStockCodes();

  return codes.map((code) => stockMap.get(code)).filter((stock): stock is StockInfo => stock !== undefined);
}

function startRefreshTimer(context: vscode.ExtensionContext, provider: StockProvider, statusBar: StockStatusBar): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }

  const interval = Math.max(getRefreshInterval(), 3) * 1000;
  refreshTimer = setInterval(() => refresh(context, provider, statusBar), interval);
}

function isMarketRefreshTime(date = new Date()): boolean {
  const day = date.getDay();
  if (day === 0 || day === 6) {
    return false;
  }

  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes >= MARKET_OPEN_MINUTES && minutes <= MARKET_CLOSE_MINUTES;
}

async function pickGroupName(title: string): Promise<string | undefined> {
  const groups = getStockGroups();
  return vscode.window.showQuickPick(groups.map((group) => group.name), { title });
}

async function pickStockCode(title: string): Promise<string | undefined> {
  const stocks = getKnownStocks();

  if (stocks.length === 0) {
    vscode.window.showInformationMessage('当前没有自选股票');
    return undefined;
  }

  const item = await vscode.window.showQuickPick(stocks.map((stock) => ({ label: stock.name, description: stock.code })), { title });
  return item?.description;
}

async function pickStatusBarCode(title: string): Promise<string | undefined> {
  const codes = getStatusBarCodes();
  if (codes.length === 0) {
    vscode.window.showInformationMessage('状态栏没有股票');
    return undefined;
  }

  return vscode.window.showQuickPick(codes, { title });
}

async function pickStockBySearch(): Promise<StockInfo | undefined> {
  const stocks = getKnownStocks();
  const item = await vscode.window.showQuickPick(stocks.map((stock) => ({
    label: stock.name,
    description: stock.code,
    detail: `${stock.price.toFixed(2)} ${formatPercent(stock.changePercent)}`,
    stock
  })), {
    title: '搜索股票',
    matchOnDescription: true,
    matchOnDetail: true,
    placeHolder: '输入股票名称或代码'
  });

  return item?.stock;
}

async function selectStatusBarStocks(context: vscode.ExtensionContext, provider: StockProvider, statusBar: StockStatusBar): Promise<void> {
  const stocks = getKnownStocks();
  if (stocks.length === 0) {
    vscode.window.showInformationMessage('左侧股票列表为空，请先添加股票');
    return;
  }

  const selectedCodes = new Set(getStatusBarCodes());
  const picks = await vscode.window.showQuickPick(stocks.map((stock) => ({
    label: stock.name,
    description: stock.code,
    detail: stock.updateTime ? `${stock.price.toFixed(2)} ${formatPercent(stock.changePercent)}` : '等待行情刷新',
    picked: selectedCodes.size === 0 || selectedCodes.has(stock.code)
  })), {
    title: '选择状态栏股票',
    placeHolder: '勾选要展示在底部状态栏的股票',
    canPickMany: true,
    matchOnDescription: true,
    matchOnDetail: true
  });

  if (!picks) {
    return;
  }

  await setStatusBarCodes(picks.map((item) => item.description).filter((code): code is string => Boolean(code)));
  await refresh(context, provider, statusBar, true);
}

async function manageStocks(context: vscode.ExtensionContext, provider: StockProvider, statusBar: StockStatusBar): Promise<void> {
  const action = await vscode.window.showQuickPick([
    { label: '新增股票', action: 'add' },
    { label: '删除股票', action: 'remove' },
    { label: '移动分组', action: 'move' },
    { label: '选择状态栏股票', action: 'selectStatusBar' }
  ], { title: 'Stock: Manage Stocks' });

  if (!action) {
    return;
  }

  if (action.action === 'add') {
    await vscode.commands.executeCommand('stock.addStock');
    return;
  }

  if (action.action === 'remove') {
    await vscode.commands.executeCommand('stock.removeStock');
    return;
  }

  if (action.action === 'selectStatusBar') {
    await selectStatusBarStocks(context, provider, statusBar);
    return;
  }

  const code = await pickStockCode('选择要移动的股票');
  const groupName = await pickGroupName('选择目标分组');
  if (code && groupName) {
    await moveStockToGroup(code, groupName);
    await refresh(context, provider, statusBar, true);
  }
}

function getKnownStocks(): StockInfo[] {
  const stockMap = new Map(latestStocks.map((stock) => [stock.code, stock]));
  return getStockCodes().map((code) => stockMap.get(code) ?? emptyStock(code));
}

function emptyStock(code: string): StockInfo {
  return {
    code: normalizeStockCode(code),
    name: normalizeStockCode(code),
    price: 0,
    changePercent: 0,
    changeValue: 0,
    openPrice: 0,
    yesterdayClose: 0,
    updateTime: ''
  };
}

function formatPercent(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}
