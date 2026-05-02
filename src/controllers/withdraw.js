const db = require('../config/db');

exports.withdraw = (req, res) => {
    const { amount } = req.body;
    const now = Date.now();

    if (!amount || amount <= 0) {
        return res.status(400).json({ error: "提现金额必须大于0" });
    }

    // 定义一个数据库事务：确保扣减余额和生成提现记录同时成功
    const processWithdrawal = db.transaction((withdrawAmount) => {
        // 1. 获取所有【已解锁】且【还有余额】的收入记录
        // 核心：ORDER BY createdAt ASC 保证了先进先出 (FIFO)
        const availableIncomes = db.prepare(`
            SELECT id, remainingAmount 
            FROM incomes 
            WHERE unlockAt <= ? AND remainingAmount > 0 
            ORDER BY createdAt ASC
        `).all(now);

        // 2. 防御性校验：检查可提现总额是否足够
        const totalAvailable = availableIncomes.reduce((sum, item) => sum + item.remainingAmount, 0);
        if (withdrawAmount > totalAvailable) {
            throw new Error(`提现失败：余额不足。当前最多可提现 ¥${totalAvailable}`);
        }

        let amountLeftToWithdraw = withdrawAmount;
        const breakdown = []; // 记录这笔提现具体扣了哪些订单的钱

        // 预编译更新语句，提升性能
        const updateIncomeStmt = db.prepare(`
            UPDATE incomes SET remainingAmount = ?, status = ? WHERE id = ?
        `);

        // 3. 开始 FIFO 循环扣减
        for (const income of availableIncomes) {
            if (amountLeftToWithdraw <= 0) break; // 钱凑齐了，退出循环

            // 计算当前这笔收入能“贡献”多少钱
            const deduction = Math.min(income.remainingAmount, amountLeftToWithdraw);
            const newRemaining = income.remainingAmount - deduction;
            
            // 状态判定：这笔收入是被榨干了，还是还剩一点？
            const newStatus = newRemaining === 0 ? 'fully_withdrawn' : 'partially_withdrawn';

            // 执行更新操作
            updateIncomeStmt.run(newRemaining, newStatus, income.id);

            // 更新还需要凑的钱数，并记录账单明细
            amountLeftToWithdraw -= deduction;
            breakdown.push({
                incomeId: income.id,
                deducted: deduction
            });
        }

        // 4. 将明细存入提现记录表
        const insertWithdrawStmt = db.prepare(`
            INSERT INTO withdrawals (amount, createdAt, breakdown) 
            VALUES (?, ?, ?)
        `);
        const result = insertWithdrawStmt.run(withdrawAmount, now, JSON.stringify(breakdown));

        return {
            withdrawId: result.lastInsertRowid,
            breakdown
        };
    });

    try {
        // 执行上面定义的事务
        const result = processWithdrawal(amount);
        res.json({ 
            message: "💸 提现成功！", 
            details: result 
        });
    } catch (err) {
        // 任何地方报错（比如余额不足），前面的扣减都会自动撤销 (Rollback)
        res.status(400).json({ error: err.message });
    }
};