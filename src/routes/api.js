const express = require('express');
const router = express.Router();
const incomeController = require('../controllers/income');
const withdrawController = require('../controllers/withdraw'); // 引入提现控制器

const expenseController = require('../controllers/expense');

// 收入与总览路由
router.post('/income', incomeController.addIncome);
router.get('/timeline', incomeController.getTimeline);
router.get('/summary', incomeController.getSummary); // 新增的总览接口

// 提现路由
router.post('/withdraw', withdrawController.withdraw); // 新增的提现接口


router.post('/expense', expenseController.addExpense); // 新增支出接口

module.exports = router;