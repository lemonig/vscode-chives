# VSCode 股票行情插件需求文档（Stock Watch）

## 一、项目目标

开发一个 VSCode 插件，用于在 VSCode 内实时查看自选股票行情。

插件仅供个人使用，不需要登录、注册、会员、云服务等功能。

目标是实现类似 LeekFund 的基础功能，但功能更简单、更轻量。

---

# 二、功能需求

## 1. 股票侧边栏

在 VSCode 左侧 ActivityBar 中新增一个菜单：

```text
📈 股票
```

点击后显示股票列表。

示例：

```text
股票

上证指数       3400.25  +0.53%
深证成指      10231.22 -0.18%

中国核电        9.23    +1.25%
海康威视       32.11    +4.56%
中国移动      108.33    -0.88%
宁德时代      236.50    +2.36%
```

---

## 2. 股票信息展示

每只股票显示：

* 股票名称
* 当前价格
* 涨跌幅

例如：

```text
海康威视
32.11
+4.56%
```

---

## 3. 颜色显示

涨：

```text
红色
```

跌：

```text
绿色
```

平：

```text
灰色
```

符合国内股票软件习惯。

---

## 4. 自动刷新

插件启动后自动获取行情。

默认：

```text
30秒刷新一次
```

支持配置：

```json
{
  "stock.refreshInterval": 30
}
```

单位：

```text
秒
```

---

## 5. 状态栏显示

在 VSCode 底部状态栏显示自选股票。

示例：

```text
海康威视 32.11 ↑4.56%

中国核电 9.23 ↓0.23%

宁德时代 236.5 ↑2.36%
```

支持同时显示多个股票。

---

## 6. 点击打开网页

点击股票后打开浏览器。

例如：

```text
https://quote.eastmoney.com/
```

或者：

```text
https://finance.sina.com.cn/
```

搜索对应股票。

---

## 7. 自选股配置

用户可以在 VSCode Settings 中配置股票列表。

示例：

```json
{
  "stock.codes": [
    "sh601985",
    "sz002415",
    "sh600941"
  ]
}
```

格式：

```text
sh 开头表示上海
sz 开头表示深圳
```

---

# 三、非功能需求

## 1. 不需要用户系统

不需要：

* 登录
* 注册
* 权限管理
* 数据库

---

## 2. 不需要服务器

插件完全运行在本地。

架构：

```text
VSCode
   ↓
股票行情接口
```

无需后端。

---

## 3. 不需要云服务

无需：

* Redis
* MySQL
* Docker
* Spring Boot

---

# 四、技术要求

## 开发语言

```text
TypeScript
```

---

## VSCode API

使用：

```typescript
TreeDataProvider
```

实现左侧股票树。

---

使用：

```typescript
StatusBarItem
```

实现底部状态栏。

---

## 项目结构

```text
src
 ├─ extension.ts
 ├─ stockProvider.ts
 ├─ stockApi.ts
 ├─ statusBar.ts
 ├─ config.ts
 ├─ models
 │   └─ stock.ts
 └─ utils
```

---

# 五、股票数据接口

优先支持以下免费接口：

## 方案1

新浪财经

```text
https://hq.sinajs.cn/list=
```

示例：

```text
https://hq.sinajs.cn/list=sh601985
```

---

## 方案2

腾讯财经

```text
https://qt.gtimg.cn/q=
```

示例：

```text
https://qt.gtimg.cn/q=sh601985
```

---

要求：

封装接口层。

后续可切换数据源。

---

# 六、数据模型

```typescript
interface StockInfo {

  code: string;

  name: string;

  price: number;

  changePercent: number;

  changeValue: number;

  openPrice: number;

  yesterdayClose: number;

  updateTime: string;
}
```

---

# 七、配置项

插件配置：

```json
{
  "stock.codes": [
    "sh601985",
    "sz002415"
  ],

  "stock.refreshInterval": 30,

  "stock.showStatusBar": true,

  "stock.statusBarCount": 5
}
```

---

# 八、命令功能

## 刷新行情

命令：

```text
Stock: Refresh
```

作用：

```text
立即刷新行情
```

---

## 添加股票

命令：

```text
Stock: Add Stock
```

输入：

```text
sh601985
```

自动加入配置。

---

## 删除股票

命令：

```text
Stock: Remove Stock
```

从列表删除。

---

# 九、异常处理

网络异常：

```text
获取行情失败
```

显示：

```text
⚠ 数据获取失败
```

不允许插件崩溃。

---

接口超时：

```text
5秒超时
```

自动取消请求。

---

# 十、发布要求

支持：

```text
VSCode >= 1.90
```

---

构建命令：

```bash
npm install

npm run compile

npm run package
```

---

生成：

```text
.vsix
```

安装后即可使用。

---

# 十一、第一版范围（MVP）

第一版必须实现：

✅ 股票侧边栏

✅ 股票价格显示

✅ 涨跌幅显示

✅ 状态栏显示

✅ 自动刷新

✅ 自选股配置

✅ 免费行情接口

其它功能后续迭代。
