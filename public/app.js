const API_BASE = 'http://localhost:3000/api';
let unlockChartInstance = null; // 存储图表实例，方便刷新

// 页面加载完成后，立刻拉取数据
document.addEventListener('DOMContentLoaded', () => {
    loadAllData();
});

// 核心数据拉取统筹
async function loadAllData() {
    await fetchSummary();
    await fetchTimeline();
}

// 1. 获取四大金刚总览数据
async function fetchSummary() {
    try {
        const res = await fetch(`${API_BASE}/summary`);
        const data = await res.json();
        
        // 更新数字并保留两位小数
        document.getElementById('val-total').innerText = data.totalIncome.toFixed(2);
        document.getElementById('val-locked').innerText = data.lockedIncome.toFixed(2);
        document.getElementById('val-available').innerText = data.availableIncome.toFixed(2);
        document.getElementById('val-withdrawn').innerText = data.withdrawnIncome.toFixed(2);

        document.getElementById('val-expense').innerText = data.totalExpense.toFixed(2);
        
        // 更新提现输入框上方的提示最大金额
        document.getElementById('form-max-available').innerText = data.availableIncome.toFixed(2);
    } catch (error) {
        console.error("获取总览失败:", error);
    }
}

// 2. 获取时间轴与图表数据
async function fetchTimeline() {
    try {
        const res = await fetch(`${API_BASE}/timeline`);
        const data = await res.json();
        
        renderTimelineCards(data.timeline);
        renderChart(data.timeline);
    } catch (error) {
        console.error("获取时间轴失败:", error);
    }
}

// 3. 渲染底部的时间轴卡片
function renderTimelineCards(timeline) {
    const container = document.getElementById('timeline-container');
    container.innerHTML = ''; // 清空加载中

    timeline.forEach(day => {
        // 如果是今天，给个特殊高亮
        const isToday = day.isToday;
        const cardClass = isToday 
            ? "bg-gradient-to-br from-emerald-50 to-emerald-100/50 border-emerald-200" 
            : "bg-white/50 border-gray-100";
        
        const amountClass = day.unlockingAmount > 0 ? "text-gray-800" : "text-gray-300";

        // 拼接明细列表
        let detailsHtml = '';
        if(day.incomes.length > 0) {
            detailsHtml = day.incomes.map(inc => `
                <div class="flex justify-between text-xs mt-1">
                    <span class="text-gray-500 truncate mr-2" title="${inc.source}">${inc.source}</span>
                    <span class="font-medium text-gray-700">¥${inc.amount}</span>
                </div>
            `).join('');
        } else {
            detailsHtml = `<div class="text-xs text-gray-400 mt-1">无解锁资金</div>`;
        }

        const dateStr = new Date(day.date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });

        const cardHtml = `
            <div class="p-4 rounded-2xl border ${cardClass} shadow-sm flex flex-col h-full">
                <div class="flex justify-between items-center mb-2">
                    <span class="text-sm font-medium ${isToday ? 'text-emerald-700' : 'text-gray-500'}">
                        ${isToday ? '今天' : dateStr}
                    </span>
                </div>
                <h4 class="text-xl font-bold ${amountClass} mb-3">¥${day.unlockingAmount.toFixed(2)}</h4>
                <div class="mt-auto border-t border-gray-200/60 pt-2">
                    ${detailsHtml}
                </div>
            </div>
        `;
        container.innerHTML += cardHtml;
    });
}

// 4. 渲染极简风曲线图 (Chart.js)
function renderChart(timeline) {
    const ctx = document.getElementById('unlockChart').getContext('2d');
    
    // 准备 X 轴（日期）和 Y 轴（金额）
    const labels = timeline.map(day => new Date(day.date).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }));
    const dataPoints = timeline.map(day => day.unlockingAmount);

    // 销毁旧图表（防止重绘重叠）
    if (unlockChartInstance) unlockChartInstance.destroy();

    // 创建渐变填充
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.4)'); // Emerald 半透明
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0)');

    unlockChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: '预计解锁金额 (¥)',
                data: dataPoints,
                borderColor: '#10b981', // Emerald 500
                backgroundColor: gradient,
                borderWidth: 3,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#10b981',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.4 // 让线条变得平滑柔软
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, border: { display: false } },
                y: { grid: { color: 'rgba(0,0,0,0.03)' }, border: { display: false }, beginAtZero: true }
            }
        }
    });
}

// 5. 发起提现逻辑
async function handleWithdraw() {
    const input = document.getElementById('input-withdraw');
    const amount = parseFloat(input.value);

    if (isNaN(amount) || amount <= 0) {
        alert("请输入有效的提现金额！");
        return;
    }

    // 禁用按钮防连点
    const btn = event.target;
    btn.innerText = "处理中...";
    btn.disabled = true;

    try {
        const res = await fetch(`${API_BASE}/withdraw`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount })
        });
        
        const result = await res.json();
        
        if (!res.ok) throw new Error(result.error || "提现失败");
        
        // 成功后的动画/反馈
        input.value = '';
        alert(`🎉 ${result.message}\n已通过 FIFO 拆分扣减了 ${result.details.breakdown.length} 笔订单！`);
        
        // 刷新全局数据
        loadAllData();
    } catch (error) {
        alert("❌ " + error.message);
    } finally {
        btn.innerText = "🚀 确认提现 (FIFO扣减)";
        btn.disabled = false;
    }
}

// 6. 录入收入相关逻辑 (弹窗开关与提交)
function closeModal() {
    document.getElementById('addIncomeModal').classList.add('hidden');
}

async function submitExpense(event) {
    event.preventDefault(); 
    const amount = document.getElementById('exp-amount').value;
    const category = document.getElementById('exp-category').value;
    const note = document.getElementById('exp-note').value;
    const dateInput = document.getElementById('exp-date').value;
    
    let createdAt = null;
    if (dateInput) createdAt = new Date(dateInput).toISOString();

    try {
        const res = await fetch(`${API_BASE}/expense`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: parseFloat(amount), category, note, createdAt })
        });
        
        if (!res.ok) throw new Error((await res.json()).error);
        
        document.getElementById('expenseForm').reset();
        document.getElementById('addExpenseModal').classList.add('hidden');
        loadAllData(); // 重新拉取数据刷新面板
        
    } catch (error) {
        alert("❌ 记账失败：" + error.message);
    }
}