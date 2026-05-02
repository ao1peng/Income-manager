const express = require('express');
const cors = require('cors');
const path = require('path'); // 新增：引入路径模块

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// === 新增：告诉系统前端页面放在 public 文件夹里 ===
app.use(express.static(path.join(__dirname, 'public')));

// 引入我们的 API 路由
const apiRoutes = require('./src/routes/api');
app.use('/api', apiRoutes); 

app.get('/api/ping', (req, res) => {
    res.json({ message: "系统运行中！", time: new Date().toISOString() });
});

app.listen(PORT, () => {
    console.log(`🚀 系统后端已成功启动，运行在 http://localhost:${PORT}`);
});