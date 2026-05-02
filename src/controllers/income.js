const db = require('../config/db');

// 1. 新增收入接口
exports.addIncome = (req, res) => {
    const { amount, source, note, createdAt } = req.body;
    
    if (!amount || amount <= 0) {
        return res.status(400).json({ error: "金额必须大于0" });
    }

    // 核心逻辑：如果前端传了 createdAt 就用前端的（方便补录历史数据），否则用系统当前时间
    const recordTime = createdAt ? new Date(createdAt).getTime() : Date.now();
    
    // T+9 解锁逻辑 (9天 * 24小时 * 60分 * 60秒 * 1000毫秒)
    const unlockAt = recordTime + 9 * 24 * 60 * 60 * 1000;

    const stmt = db.prepare(`
        INSERT INTO incomes (amount, createdAt, unlockAt, remainingAmount, status, source, note)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    try {
        const info = stmt.run(amount, recordTime, unlockAt, amount, 'locked', source || '学员购买', note || '');
        res.json({ 
            message: "✅ 收入记录成功！", 
            id: info.lastInsertRowid,
            unlockDate: new Date(unlockAt).toLocaleString() // 顺便返回友好的解锁时间给前端
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// 2. 获取“9天解锁时间轴”接口
exports.getTimeline = (req, res) => {
    const now = Date.now();
    
    // 查出所有还有余额的钱
    const incomes = db.prepare(`
        SELECT id, amount, remainingAmount, unlockAt, source, createdAt
        FROM incomes 
        WHERE remainingAmount > 0
        ORDER BY unlockAt ASC
    `).all();

    // 生成从今天开始，未来 9 天的日历模版
    const timeline = [];
    const todayStart = new Date().setHours(0, 0, 0, 0); // 抹平今天的小时和分钟
    
    for(let i = 0; i <= 9; i++) {
        const targetDate = new Date(todayStart + i * 24 * 60 * 60 * 1000);
        const dateString = targetDate.toISOString().split('T')[0]; // 格式化为 YYYY-MM-DD
        
        timeline.push({
            date: dateString,
            isToday: i === 0,
            unlockingAmount: 0, // 这天将要解锁的总额
            incomes: []         // 这天解锁的具体明细
        });
    }

    let readyToWithdraw = 0; // 已经过了9天，随时可以提现的钱

    // 把收入分门别类塞进对应的时间轴里
    incomes.forEach(income => {
        if (income.unlockAt <= now) {
            // 已经解锁的，加入提现池
            readyToWithdraw += income.remainingAmount;
        } else {
            // 还没解锁的，算算它是哪一天解锁
            const unlockDateString = new Date(income.unlockAt).toISOString().split('T')[0];
            const dayMatch = timeline.find(t => t.date === unlockDateString);
            
            if (dayMatch) {
                dayMatch.unlockingAmount += income.remainingAmount;
                dayMatch.incomes.push({
                    id: income.id,
                    amount: income.remainingAmount,
                    source: income.source,
                    exactTime: new Date(income.unlockAt).toLocaleTimeString()
                });
            }
        }
    });

    res.json({
        readyToWithdraw,
        timeline
    });
};


// 3. 获取数据总览看板 (Dashboard)
exports.getSummary = (req, res) => {
    const now = Date.now();

    // 累计总收入
    const totalIncomeResult = db.prepare('SELECT SUM(amount) as total FROM incomes').get();
    const totalIncome = totalIncomeResult.total || 0;

    // 冻结中金额 (未到解锁时间，且有余额)
    const lockedResult = db.prepare('SELECT SUM(remainingAmount) as locked FROM incomes WHERE unlockAt > ?').get(now);
    const lockedIncome = lockedResult.locked || 0;

    // 可提现金额 (已到解锁时间，且有余额)
    const availableResult = db.prepare('SELECT SUM(remainingAmount) as available FROM incomes WHERE unlockAt <= ?').get(now);
    const availableIncome = availableResult.available || 0;

    // 已提现金额
    const withdrawnResult = db.prepare('SELECT SUM(amount) as withdrawn FROM withdrawals').get();
    const withdrawnIncome = withdrawnResult.withdrawn || 0;

    // 支出
    const totalExpense = db.prepare('SELECT SUM(amount) as totalExp FROM expenses').get().totalExp || 0;

    res.json({
        totalIncome,
        lockedIncome,
        availableIncome,
        withdrawnIncome,
        totalExpense // 传给前端
    });
};