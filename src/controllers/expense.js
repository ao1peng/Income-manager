const db = require('../config/db');

exports.addExpense = (req, res) => {
    const { amount, category, note, createdAt } = req.body;
    
    if (!amount || amount <= 0) return res.status(400).json({ error: "金额必须大于0" });

    const recordTime = createdAt ? new Date(createdAt).getTime() : Date.now();

    const stmt = db.prepare(`
        INSERT INTO expenses (amount, category, note, createdAt)
        VALUES (?, ?, ?, ?)
    `);

    try {
        stmt.run(amount, category || '日常开销', note || '', recordTime);
        res.json({ message: "🛒 支出记录成功！" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};