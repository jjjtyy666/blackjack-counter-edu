// 21點計數器 JavaScript 應用程式

class BlackjackCounter {
    constructor() {
        this.exposedCards = [];
        this.decks = 6;
        this.currentCounts = {
            running: 0,
            true: 0,
            units: 1
        };
        this.currentAdvantage = 'neutral';
        
        this.initializeEventListeners();
        this.updateDisplay();
    }
    
    initializeEventListeners() {
        // 牌面按鈕
        document.querySelectorAll('.card-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const rank = parseInt(e.target.dataset.rank);
                this.addCard(rank);
            });
        });
        
        // 控制按鈕
        document.getElementById('newShoeBtn').addEventListener('click', () => {
            this.newShoe();
        });
        
        document.getElementById('undoBtn').addEventListener('click', () => {
            this.undoLastCard();
        });
        
        document.getElementById('clearBtn').addEventListener('click', () => {
            this.clearAll();
        });
        
        // 牌組數量變更
        document.getElementById('deckCount').addEventListener('change', (e) => {
            this.decks = parseInt(e.target.value);
            this.calculateCounts();
        });
        
        // 下注策略設定
        document.querySelectorAll('.strategy-row input').forEach(input => {
            input.addEventListener('change', () => {
                this.calculateCounts();
            });
        });
    }
    
    addCard(rank) {
        this.exposedCards.push(rank);
        this.calculateCounts();
        this.updateDisplay();
        this.animateCardButton(rank);
    }
    
    undoLastCard() {
        if (this.exposedCards.length > 0) {
            this.exposedCards.pop();
            this.calculateCounts();
            this.updateDisplay();
        }
    }
    
    clearAll() {
        this.exposedCards = [];
        this.calculateCounts();
        this.updateDisplay();
    }
    
    newShoe() {
        this.clearAll();
        this.showNotification('新牌局開始', 'success');
    }
    
    calculateCounts() {
        const data = {
            exposed_cards: this.exposedCards,
            decks: this.decks,
            bet_ramp: this.getBetRamp()
        };
        
        fetch('/api/calculate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                this.currentCounts = {
                    running: data.running_count,
                    true: data.true_count,
                    units: data.units
                };
                this.currentAdvantage = data.advantage;
                this.updateCountDisplay(data);
            } else {
                console.error('計算錯誤:', data.error);
            }
        })
        .catch(error => {
            console.error('API錯誤:', error);
        });
    }
    
    getBetRamp() {
        const ramp = {};
        document.querySelectorAll('.strategy-row input').forEach(input => {
            const tc = parseInt(input.dataset.tc);
            const units = parseInt(input.value) || 1;
            ramp[tc] = units;
        });
        ramp[-99] = 1; // 預設最低下注
        return ramp;
    }
    
    updateDisplay() {
        this.updateCardHistory();
        this.updateStatistics();
    }
    
    updateCountDisplay(data) {
        // 更新計數顯示
        document.getElementById('runningCount').textContent = data.running_count;
        document.getElementById('trueCount').textContent = data.true_count.toFixed(1);
        document.getElementById('betUnits').textContent = data.units;
        
        // 更新優勢指示器
        this.updateAdvantageIndicator(data.advantage, data.true_count);
        
        // 更新統計資訊
        document.getElementById('cardsSeenCount').textContent = data.cards_seen;
        document.getElementById('decksRemaining').textContent = data.decks_remaining.toFixed(1);
    }
    
    updateAdvantageIndicator(advantage, trueCount) {
        const advantageFill = document.getElementById('advantageFill');
        const advantageText = document.getElementById('advantageText');
        
        // 計算填充百分比 (-5 to +5 TC 映射到 0-100%)
        const percentage = Math.max(0, Math.min(100, ((trueCount + 5) / 10) * 100));
        advantageFill.style.width = `${percentage}%`;
        
        // 更新文字和顏色
        let text, color;
        switch (advantage) {
            case 'player':
                text = '玩家優勢';
                color = 'var(--success-color)';
                break;
            case 'dealer':
                text = '莊家優勢';
                color = 'var(--danger-color)';
                break;
            default:
                text = '中性';
                color = 'var(--warning-color)';
        }
        
        advantageText.textContent = text;
        advantageText.style.color = color;
        advantageFill.style.background = color;
    }
    
    updateCardHistory() {
        const historyDisplay = document.getElementById('cardHistory');
        
        if (this.exposedCards.length === 0) {
            historyDisplay.innerHTML = '<p class="empty-history">尚未記錄任何牌面</p>';
            return;
        }
        
        const cardElements = this.exposedCards.map(rank => {
            const cardName = this.getCardName(rank);
            const cardClass = this.getCardClass(rank);
            return `<span class="history-card ${cardClass}">${cardName}</span>`;
        }).join('');
        
        historyDisplay.innerHTML = cardElements;
    }
    
    updateStatistics() {
        // 統計資訊已在 updateCountDisplay 中更新
    }
    
    getCardName(rank) {
        const names = {1: 'A', 11: 'J', 12: 'Q', 13: 'K'};
        return names[rank] || rank.toString();
    }
    
    getCardClass(rank) {
        if (rank >= 2 && rank <= 6) {
            return 'positive'; // 小牌
        } else if (rank >= 7 && rank <= 9) {
            return 'neutral';  // 中牌
        } else {
            return 'negative'; // 大牌 (10, J, Q, K, A)
        }
    }
    
    animateCardButton(rank) {
        const cardBtn = document.querySelector(`[data-rank="${rank}"]`);
        if (cardBtn) {
            cardBtn.classList.add('pulse');
            setTimeout(() => {
                cardBtn.classList.remove('pulse');
            }, 500);
        }
    }
    
    showNotification(message, type = 'info') {
        // 創建通知元素
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        // 樣式
        Object.assign(notification.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '15px 25px',
            borderRadius: '8px',
            color: 'white',
            fontWeight: '500',
            zIndex: '1000',
            opacity: '0',
            transform: 'translateY(-20px)',
            transition: 'all 0.3s ease'
        });
        
        // 根據類型設置背景色
        const colors = {
            success: 'var(--success-color)',
            warning: 'var(--warning-color)',
            danger: 'var(--danger-color)',
            info: 'var(--secondary-color)'
        };
        notification.style.background = colors[type] || colors.info;
        
        document.body.appendChild(notification);
        
        // 動畫顯示
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 10);
        
        // 自動移除
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// 模擬分析工具
class SimulationAnalyzer {
    constructor() {
        this.isRunning = false;
        this.results = null;
        this.initializeSimulationPanel();
    }
    
    initializeSimulationPanel() {
        // 創建模擬面板
        const simulationPanel = this.createSimulationPanel();
        document.querySelector('.container').appendChild(simulationPanel);
    }
    
    createSimulationPanel() {
        const panel = document.createElement('div');
        panel.className = 'simulation-panel';
        panel.innerHTML = `
            <h3><i class="fas fa-chart-line"></i> 蒙地卡羅模擬分析</h3>
            <div class="simulation-controls">
                <div class="control-group">
                    <label for="simHands">模擬手數:</label>
                    <select id="simHands">
                        <option value="10000">10,000手 (快速)</option>
                        <option value="100000" selected>100,000手 (標準)</option>
                        <option value="500000">500,000手 (詳細)</option>
                        <option value="1000000">1,000,000手 (專業)</option>
                    </select>
                </div>
                <div class="control-group">
                    <label for="bankroll">起始資金:</label>
                    <input type="number" id="bankroll" value="10000" min="1000" step="1000">
                </div>
                <div class="control-group">
                    <label for="countingSystem">計數系統:</label>
                    <select id="countingSystem">
                        <option value="hi_lo" selected>Hi-Lo</option>
                        <option value="ko">KO (Knock Out)</option>
                        <option value="omega_ii">Omega II</option>
                        <option value="hi_opt_i">Hi-Opt I</option>
                        <option value="hi_opt_ii">Hi-Opt II</option>
                    </select>
                </div>
                <div class="control-group">
                    <label for="kellyFraction">Kelly係數:</label>
                    <select id="kellyFraction">
                        <option value="0">不使用Kelly</option>
                        <option value="0.25" selected>1/4 Kelly</option>
                        <option value="0.5">1/2 Kelly</option>
                        <option value="1">完整Kelly</option>
                    </select>
                </div>
            </div>
            <div class="simulation-actions">
                <button id="runSimBtn" class="btn btn-success">
                    <i class="fas fa-play"></i> 開始模擬
                </button>
                <button id="stopSimBtn" class="btn btn-danger" style="display: none;">
                    <i class="fas fa-stop"></i> 停止模擬
                </button>
                <button id="exportResultsBtn" class="btn btn-primary" style="display: none;">
                    <i class="fas fa-download"></i> 匯出結果
                </button>
            </div>
            <div class="progress-container" style="display: none;">
                <div class="progress-bar">
                    <div class="progress-fill" id="simProgress"></div>
                </div>
                <div class="progress-text" id="simProgressText">準備中...</div>
            </div>
            <div class="simulation-results" id="simResults" style="display: none;">
                <!-- 結果將在此顯示 -->
            </div>
        `;
        
        // 綁定事件
        panel.querySelector('#runSimBtn').addEventListener('click', () => {
            this.startSimulation();
        });
        
        panel.querySelector('#stopSimBtn').addEventListener('click', () => {
            this.stopSimulation();
        });
        
        panel.querySelector('#exportResultsBtn').addEventListener('click', () => {
            this.exportResults();
        });
        
        return panel;
    }
    
    async startSimulation() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.updateSimulationUI();
        
        const hands = parseInt(document.getElementById('simHands').value);
        const bankroll = parseFloat(document.getElementById('bankroll').value);
        const countingSystem = document.getElementById('countingSystem').value;
        const kellyFraction = parseFloat(document.getElementById('kellyFraction').value);
        
        try {
            const response = await fetch('/api/simulate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    hands: hands,
                    bankroll: bankroll,
                    counting_system: countingSystem,
                    kelly_fraction: kellyFraction,
                    bet_ramp: counter.getBetRamp()
                })
            });
            
            if (!response.ok) {
                throw new Error('模擬請求失敗');
            }
            
            // 處理串流響應
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                
                const chunk = decoder.decode(value);
                const lines = chunk.split('\n');
                
                for (const line of lines) {
                    if (line.trim() && line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            this.handleSimulationUpdate(data);
                        } catch (e) {
                            console.log('解析更新失敗:', e);
                        }
                    }
                }
                
                if (!this.isRunning) break;
            }
            
        } catch (error) {
            console.error('模擬錯誤:', error);
            counter.showNotification('模擬執行失敗', 'danger');
        } finally {
            this.isRunning = false;
            this.updateSimulationUI();
        }
    }
    
    stopSimulation() {
        this.isRunning = false;
        this.updateSimulationUI();
    }
    
    handleSimulationUpdate(data) {
        if (data.type === 'progress') {
            this.updateProgress(data.current, data.total);
        } else if (data.type === 'result') {
            this.displayResults(data.results);
        }
    }
    
    updateProgress(current, total) {
        const percentage = (current / total) * 100;
        document.getElementById('simProgress').style.width = `${percentage}%`;
        document.getElementById('simProgressText').textContent = 
            `已完成 ${current.toLocaleString()} / ${total.toLocaleString()} 手 (${percentage.toFixed(1)}%)`;
    }
    
    displayResults(results) {
        this.results = results;
        const resultsDiv = document.getElementById('simResults');
        
        resultsDiv.innerHTML = `
            <h4>模擬結果摘要</h4>
            <div class="results-grid">
                <div class="result-card">
                    <h5>總盈虧</h5>
                    <div class="result-value ${results.total_profit >= 0 ? 'positive' : 'negative'}">
                        $${results.total_profit.toLocaleString()}
                    </div>
                </div>
                <div class="result-card">
                    <h5>勝率</h5>
                    <div class="result-value">${(results.win_rate * 100).toFixed(1)}%</div>
                </div>
                <div class="result-card">
                    <h5>EV/100手</h5>
                    <div class="result-value ${results.ev_per_100_hands >= 0 ? 'positive' : 'negative'}">
                        ${results.ev_per_100_hands.toFixed(2)}%
                    </div>
                </div>
                <div class="result-card">
                    <h5>最大回撤</h5>
                    <div class="result-value negative">${(results.max_drawdown * 100).toFixed(1)}%</div>
                </div>
                <div class="result-card">
                    <h5>最終資金</h5>
                    <div class="result-value ${results.final_bankroll >= results.starting_bankroll ? 'positive' : 'negative'}">
                        $${results.final_bankroll.toLocaleString()}
                    </div>
                </div>
                <div class="result-card">
                    <h5>破產風險</h5>
                    <div class="result-value negative">${(results.risk_of_ruin * 100).toFixed(2)}%</div>
                </div>
            </div>
            
            <div class="tc-analysis">
                <h4>真實計數分析</h4>
                <div class="tc-table">
                    ${this.generateTCAnalysisTable(results.tc_analysis)}
                </div>
            </div>
        `;
        
        resultsDiv.style.display = 'block';
        document.getElementById('exportResultsBtn').style.display = 'inline-flex';
    }
    
    generateTCAnalysisTable(tcAnalysis) {
        let html = '<table><thead><tr><th>True Count</th><th>手數</th><th>總盈虧</th><th>平均盈虧</th></tr></thead><tbody>';
        
        for (const [tc, data] of Object.entries(tcAnalysis)) {
            const avgProfit = data.hands > 0 ? data.profit / data.hands : 0;
            html += `
                <tr>
                    <td>${tc}</td>
                    <td>${data.hands.toLocaleString()}</td>
                    <td class="${data.profit >= 0 ? 'positive' : 'negative'}">$${data.profit.toFixed(2)}</td>
                    <td class="${avgProfit >= 0 ? 'positive' : 'negative'}">$${avgProfit.toFixed(2)}</td>
                </tr>
            `;
        }
        
        html += '</tbody></table>';
        return html;
    }
    
    updateSimulationUI() {
        const runBtn = document.getElementById('runSimBtn');
        const stopBtn = document.getElementById('stopSimBtn');
        const progressContainer = document.querySelector('.progress-container');
        
        if (this.isRunning) {
            runBtn.style.display = 'none';
            stopBtn.style.display = 'inline-flex';
            progressContainer.style.display = 'block';
        } else {
            runBtn.style.display = 'inline-flex';
            stopBtn.style.display = 'none';
            progressContainer.style.display = 'none';
        }
    }
    
    exportResults() {
        if (!this.results) return;
        
        const dataStr = JSON.stringify(this.results, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `blackjack_simulation_${new Date().getTime()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        counter.showNotification('結果已匯出', 'success');
    }
}

// 全域變數
let counter;
let analyzer;

// 初始化應用程式
document.addEventListener('DOMContentLoaded', function() {
    counter = new BlackjackCounter();
    analyzer = new SimulationAnalyzer();
    
    console.log('21點計數器已啟動');
});
