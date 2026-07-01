import * as vscode from 'vscode';

const SECTION = 'stock';
const DEFAULT_GROUP_NAME = '默认分组';

export interface StockGroupConfig {
  name: string;
  stocks: string[];
}

export function getStockCodes(): string[] {
  return unique(getStockGroups().flatMap((group) => group.stocks));
}

export function getStockGroups(): StockGroupConfig[] {
  const groups = vscode.workspace.getConfiguration(SECTION).get<StockGroupConfig[]>('groups', []);
  const normalizedGroups = groups
    .map((group) => ({
      name: group.name.trim() || DEFAULT_GROUP_NAME,
      stocks: unique(group.stocks.map(normalizeStockCode).filter(isValidStockCode))
    }))
    .filter((group) => group.stocks.length > 0 || group.name !== DEFAULT_GROUP_NAME);

  if (normalizedGroups.length > 0) {
    return normalizedGroups;
  }

  const codes = vscode.workspace.getConfiguration(SECTION).get<string[]>('codes', []);
  return [{ name: DEFAULT_GROUP_NAME, stocks: unique(codes.map(normalizeStockCode).filter(isValidStockCode)) }];
}

export function getRefreshInterval(): number {
  return vscode.workspace.getConfiguration(SECTION).get<number>('refreshInterval', 3);
}

export function getShowStatusBar(): boolean {
  return vscode.workspace.getConfiguration(SECTION).get<boolean>('showStatusBar', true);
}

export function getStatusBarCodes(): string[] {
  const codes = vscode.workspace.getConfiguration(SECTION).get<string[]>('statusBarCodes', []);
  return unique(codes.map(normalizeStockCode).filter(isValidStockCode));
}

export function getStatusBarCount(): number {
  return vscode.workspace.getConfiguration(SECTION).get<number>('statusBarCount', 5);
}

export async function addStockCode(code: string, groupName?: string): Promise<void> {
  const normalizedCode = normalizeStockCode(code);
  const groups = getStockGroups();
  const targetName = groupName || groups[0]?.name || DEFAULT_GROUP_NAME;
  const targetGroup = groups.find((group) => group.name === targetName);

  if (targetGroup) {
    targetGroup.stocks = unique([...targetGroup.stocks, normalizedCode]);
  } else {
    groups.push({ name: targetName, stocks: [normalizedCode] });
  }

  await updateStockGroups(groups);
}

export async function removeStockCode(code: string): Promise<void> {
  const normalizedCode = normalizeStockCode(code);
  const groups = getStockGroups()
    .map((group) => ({ ...group, stocks: group.stocks.filter((item) => item !== normalizedCode) }))
    .filter((group) => group.stocks.length > 0 || group.name !== DEFAULT_GROUP_NAME);

  await updateStockGroups(groups);
  await removeStatusBarCode(normalizedCode);
}

export async function addStockGroup(name: string): Promise<void> {
  const groupName = name.trim();
  if (!groupName) {
    return;
  }

  const groups = getStockGroups();
  if (!groups.some((group) => group.name === groupName)) {
    await updateStockGroups([...groups, { name: groupName, stocks: [] }]);
  }
}

export async function renameStockGroup(oldName: string, newName: string): Promise<void> {
  const groupName = newName.trim();
  if (!groupName) {
    return;
  }

  const groups = getStockGroups().map((group) => group.name === oldName ? { ...group, name: groupName } : group);
  await updateStockGroups(groups);
}

export async function removeStockGroup(name: string): Promise<void> {
  const group = getStockGroups().find((item) => item.name === name);
  const groups = getStockGroups().filter((item) => item.name !== name);
  await updateStockGroups(groups);

  if (group) {
    const statusBarCodes = getStatusBarCodes().filter((code) => !group.stocks.includes(code));
    await updateStatusBarCodes(statusBarCodes);
  }
}

export async function addStatusBarCode(code: string): Promise<void> {
  const normalizedCode = normalizeStockCode(code);
  await updateStatusBarCodes(unique([...getStatusBarCodes(), normalizedCode]));
}

export async function removeStatusBarCode(code: string): Promise<void> {
  const normalizedCode = normalizeStockCode(code);
  await updateStatusBarCodes(getStatusBarCodes().filter((item) => item !== normalizedCode));
}

export async function setStatusBarCodes(codes: string[]): Promise<void> {
  await updateStatusBarCodes(unique(codes.map(normalizeStockCode).filter(isValidStockCode)));
}

export async function moveStockToGroup(code: string, groupName: string): Promise<void> {
  const normalizedCode = normalizeStockCode(code);
  const groups = getStockGroups().map((group) => ({
    ...group,
    stocks: group.stocks.filter((item) => item !== normalizedCode)
  }));
  const targetGroup = groups.find((group) => group.name === groupName);

  if (targetGroup) {
    targetGroup.stocks = unique([...targetGroup.stocks, normalizedCode]);
  }

  await updateStockGroups(groups.filter((group) => group.stocks.length > 0 || group.name === groupName));
}

export function normalizeStockCode(code: string): string {
  return code.trim().toLowerCase();
}

export function isValidStockCode(code: string): boolean {
  return /^(sh|sz)\d{6}$/.test(normalizeStockCode(code));
}

function updateStockGroups(groups: StockGroupConfig[]): Thenable<void> {
  return vscode.workspace.getConfiguration(SECTION).update('groups', groups, vscode.ConfigurationTarget.Global);
}

function updateStatusBarCodes(codes: string[]): Thenable<void> {
  return vscode.workspace.getConfiguration(SECTION).update('statusBarCodes', codes, vscode.ConfigurationTarget.Global);
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
