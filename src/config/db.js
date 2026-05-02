const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// 确保 db 文件夹存在，防止报错
const dbDir = path.join(__dirname, '../../db');
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// 连接或创建数据库文件
const db = new Database(path.join(dbDir, 'database.sqlite'));

// 开启外键支持和 WAL 模式（提升并发读写性能）
db.pragma('journal_mode = WAL');

// 初始化数据库表
db.exec(`
  -- 收入表
  CREATE TABLE IF NOT EXISTS incomes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    createdAt INTEGER NOT NULL,
    unlockAt INTEGER NOT NULL,
    remainingAmount REAL NOT NULL,
    status TEXT NOT NULL,
    source TEXT,
    note TEXT
  );

  -- 提现记录表 (为下一步做准备)
  CREATE TABLE IF NOT EXISTS withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    createdAt INTEGER NOT NULL,
    breakdown TEXT NOT NULL
  );
`);


// ...前面的代码保持不变...

// 初始化数据库表
db.exec(`
  -- 收入表 (之前的)
  CREATE TABLE IF NOT EXISTS incomes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    createdAt INTEGER NOT NULL,
    unlockAt INTEGER NOT NULL,
    remainingAmount REAL NOT NULL,
    status TEXT NOT NULL,
    source TEXT,
    note TEXT
  );

  -- 提现记录表 (之前的)
  CREATE TABLE IF NOT EXISTS withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    createdAt INTEGER NOT NULL,
    breakdown TEXT NOT NULL
  );

  -- 💥 新增：支出记录表 
  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    note TEXT,
    createdAt INTEGER NOT NULL
  );
`);

console.log("📦 SQLite 数据库初始化完成");
module.exports = db;