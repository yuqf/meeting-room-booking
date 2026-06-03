# 会议室预定系统 实施计划

> **Goal:** 一个单页 HTML 的会议室预定系统，支持 PC 和手机访问，4 个会议室，一次性/周期预定

**Architecture:** 纯前端单页应用，全部代码在 index.html 中（内联 CSS + JS）。数据用 localStorage 持久化。UI 采用日历网格视图 + 弹窗表单，操作层级不超过 2 层。

**Tech Stack:** HTML5 + CSS3 (Flexbox/Grid, Media Queries) + Vanilla JavaScript (ES6+)，无外部依赖。

---

## 任务拆解

### Task 1: 创建项目骨架和 HTML 结构

**Objective:** 搭建 index.html 基础结构，包括页面标题、日期选择器、会议室网格布局占位

**Files:**
- Create: `~/meeting-room-booking/index.html`

**Step 1: 写 HTML 骨架**

完整 HTML 结构，包含：
- 顶部：logo/标题、日期选择（input type="date" + "今天" 按钮）、"我的预定"按钮
- 主体：会议室时间线网格（7:00-22:00，30分钟间隔，4行对应4个会议室）
- 底部弹窗：预定表单 modal
- 底部弹窗：预定详情/取消 modal

**Step 2: 写 CSS 样式**

- PC：水平时间线网格，房间名在左侧，时间轴横向滚动
- 手机 (<768px)：垂直列表，卡片式布局
- 配色方案：4 个会议室不同主题色
- 定稿的会议块显示在时间轴上

**Step 3: 写基础 JS 数据结构**

```javascript
const ROOMS = ['第一会议室', '第二会议室', '4003B', '4005'];
const ROOM_COLORS = {...};
const TIME_START = 7; // 7:00
const TIME_END = 22;  // 22:00
```

---

### Task 2: 实现数据层（localStorage CRUD）

**Objective:** 实现预定数据的存储、读取、冲突检测

**Files:**
- Modify: `~/meeting-room-booking/index.html`

**数据模型：**
```javascript
// 用户信息
{ name: '', phone: '' }

// 预定记录
{
  id: 'uuid',
  room: '第一会议室',       // 会议室名称
  date: '2026-06-02',      // 预定日期 YYYY-MM-DD
  startTime: '09:00',      // 开始时间 HH:mm
  endTime: '10:30',        // 结束时间 HH:mm
  repeat: 'none',          // 重复类型: none/daily/weekly/weekdays
  repeatEndDate: null,     // 重复结束日期
  topic: '周会',           // 会议主题 (必填)
  meetingUrl: '',          // 网络会议地址 (可选)
  userName: '张三',        // 预定人姓名
  userPhone: '138xxxx',    // 预定人手机号
  createdAt: 1234567890    // 创建时间戳
}
```

需要实现的函数：
- `getBookings()` — 读取所有预定
- `saveBooking(booking)` — 保存一条预定（处理重复展开）
- `cancelBooking(id)` — 取消预定
- `getBookingsForDate(date)` — 获取某天的所有预定（含重复展开）
- `checkConflict(room, date, start, end, excludeId)` — 冲突检测
- `getUserInfo()` / `saveUserInfo(info)` — 用户信息存取

---

### Task 3: 实现主视图 - 时间线网格

**Objective:** 渲染会议室 × 时间段的网格，显示已有预定

**Files:**
- Modify: `~/meeting-room-booking/index.html`

关键逻辑：
- 根据选择的日期，渲染 4 行 × N 列（30分钟一格）的网格
- 在时间轴上正确渲染已有预定块（按 startTime/endTime 定位）
- 预定块显示：会议主题、时间、姓名
- 点击空白区域 → 打开预定 modal（预填会议室和时间）
- 点击已定会议块 → 打开详情/取消 modal
- 当前时间指示线（仅当天）
- 冲突的会议用红色标记

---

### Task 4: 实现预定表单 modal

**Objective:** 预定/编辑会议的弹窗表单

**Files:**
- Modify: `~/meeting-room-booking/index.html`

表单字段：
- 会议室（下拉选择，如果从网格点击则预填）
- 日期（默认当天）
- 开始时间（分钟精度，下拉或 input type="time"）
- 结束时间（分钟精度）
- 重复类型：不重复 / 每天 / 每周 / 工作日
- 重复结束日期（重复模式下显示）
- 会议主题（必填，input text）
- 网络会议地址（可选，input url）
- 预定人姓名（必填，从 localStorage 记忆）
- 预定人手机号（必填，从 localStorage 记忆）

验证逻辑：
- 所有必填项校验
- 结束时间必须在开始时间之后
- 冲突检测（相同会议室、时间段重叠不通过）
- 重复预定对每一天逐一检查冲突

---

### Task 5: 实现详情/取消 modal

**Objective:** 查看预定详情和取消预定

**Files:**
- Modify: `~/meeting-room-booking/index.html`

展示：
- 会议室
- 日期时间
- 重复信息
- 会议主题
- 会议链接（可点击）
- 预定人信息
- 取消按钮（确认后删除）

---

### Task 6: 实现"我的预定"视图

**Objective:** 查看当前用户的所有预定，支持批量管理

**Files:**
- Modify: `~/meeting-room-booking/index.html`

展示当前用户所有未来预定，列表形式：
- 按时间排序
- 每个条目可取消
- 从主视图点击"我的预定"进入此视图

---

### Task 7: 手机端适配

**Objective:** 确保手机浏览器上可用

**Files:**
- Modify: `~/meeting-room-booking/index.html`

- <768px：改为卡片式布局
- 时间用垂直滚动，每个会议室折叠成卡片堆叠
- 按钮和表单元素触摸友好（min 44px）
- 字体适当放大
- Modal 全屏展示

---

### Task 8: 功能验证

**Objective:** 打开浏览器验证所有功能正常

验证清单：
- [ ] 页面加载正常，4个会议室展示
- [ ] 切换日期，网格更新
- [ ] 点击空白格子，弹出预定表单，时间正确
- [ ] 填写预定并提交，预定块出现在时间轴上
- [ ] 冲突预定被拒绝（提示信息）
- [ ] 重复预定（每天/每周/工作日）正常工作
- [ ] 点击已有预定，查看详情
- [ ] 取消预定，预定块消失
- [ ] "我的预定"列表正确展示
- [ ] 手机浏览器（或窄窗口）：布局自适应
- [ ] 刷新页面，数据保持（localStorage）
- [ ] 用户信息输入后，再次预定自动填充
