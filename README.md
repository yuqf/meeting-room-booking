# 会议室预定系统

一套轻量级的会议室预定系统，支持 PC 和手机浏览器访问，界面自动适配。

## 功能

- 4 个会议室：第一会议室、第二会议室、4003B、4005
- 一次性预定 / 每周周期预定 / 每两周周期预定
- 15 分钟粒度时间选择（08:00 - 20:00）
- 日期日历选择器快速跳转
- 冲突检测（后端事务锁，防止并发冲突）
- 用户身份管理（姓名 + 手机号）
- 管理员页面：查看/编辑/取消所有预定记录
- 相邻短会议自动合并显示

## 系统要求

### Windows
- Node.js 14+（推荐 18 LTS）
  - 下载地址：https://nodejs.org/ （选择 LTS 版本）
- 不需要额外安装编译工具（better-sqlite3 提供预编译二进制）

### macOS
- Node.js 14+
- macOS 自带编译工具链，无需额外安装

### Linux（Ubuntu/Debian/CentOS）
- Node.js 14+
- 编译工具：`sudo apt install build-essential python3`（Ubuntu/Debian）
  或 `sudo yum groupinstall "Development Tools"`（CentOS）

## 安装与启动

### 1. 安装 Node.js

**Windows:**
- 访问 https://nodejs.org/ 下载 LTS 版本安装包
- 运行安装程序，全部默认选项即可
- 打开命令提示符（cmd）或 PowerShell，验证安装成功：
  ```
  node --version
  npm --version
  ```

**macOS:**
```bash
# 使用 Homebrew 安装
brew install node@18

# 或从 https://nodejs.org/ 下载安装包
```

**Linux（Ubuntu/Debian）:**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs build-essential python3
```

### 2. 安装依赖

```bash
cd 项目目录
npm install
```

### 3. 启动服务

```bash
node server.js
```

或者双击 `start.sh`（macOS/Linux）。

### 4. 访问

打开浏览器访问：

```
http://localhost:3456
```

局域网其他设备访问（将 localhost 替换为服务器 IP）：
```
http://192.168.x.x:3456
```

服务默认端口 **3456**。如需修改端口，编辑 `server.js` 第 8 行（`const PORT = 3456`）。

## 使用说明

### 预定会议室

1. 在页面顶部日期栏选择日期或点击日历图标
2. 选择一个会议室选项卡
3. 点击时间线上的空白时段
4. 在弹出的表单中填写：
   - 姓名、手机号（首次输入后自动保存）
   - 会议主题
   - 开始时间、结束时间
   - 网络会议地址（可选）
   - 重复方式：不重复 / 每周 / 每两周
5. 点击"预定"提交

### 查看 / 取消预定

- 点击已预定的色块查看详情
- 自己的预定可取消，他人的预定不可取消
- 周期预定可选择"取消本次"或"取消全部"

### 管理员功能

点击页面右上角的 ⚙️ 齿轮图标，输入管理员密码进入管理面板。

- 查看所有预定记录
- 按会议室、日期筛选
- 编辑或取消任意预定
- 管理用户列表

**默认管理员密码：** `admin123`（可在 `server.js` 第 11 行修改）

## 技术栈

- 后端：Node.js + Express + better-sqlite3
- 前端：纯 HTML / CSS / JavaScript（无框架）
- 数据库：SQLite（首次启动自动创建）

## 文件结构

```
项目目录/
├── server.js        # 后端服务
├── index.html       # 前端页面（HTML + CSS + JS）
├── logo.jpg         # 品牌 Logo
├── start.sh         # 启动脚本
├── package.json     # Node.js 依赖配置
├── README.md        # 本文件
└── bookings.db      # 数据库（首次启动自动生成）
```
