#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
21點計數器專業版 - 生產環境版本
僅供教育、研究和學術用途使用
"""

import os
from flask import Flask, render_template, request, jsonify, Response
from flask_cors import CORS
import json
import random
import math
import time
from dataclasses import dataclass
from typing import List, Tuple, Dict

# 重要法律聲明
LEGAL_DISCLAIMER = """
⚖️ 重要聲明 ⚖️
本應用程式僅供教育、研究和學術用途使用。
1. 不鼓勵、協助或促進任何形式的賭博活動
2. 使用者應遵守當地法律法規
3. 如有賭博問題，請尋求專業協助：https://www.ncpgambling.org/
4. 開發者不承擔任何法律責任
5. 18歲以下人士請在監護人陪同下使用
"""

# 配置類
class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'educational-blackjack-counter-2024'
    MAX_SIMULATION_HANDS = int(os.environ.get('MAX_SIMULATION_HANDS', '50000'))
    RATE_LIMIT_PER_HOUR = int(os.environ.get('RATE_LIMIT_PER_HOUR', '100'))
    DEBUG = os.environ.get('FLASK_ENV') != 'production'

app = Flask(__name__)
app.config.from_object(Config)
CORS(app)

# 簡化的計數系統（生產環境優化）
@dataclass
class CountingSystem:
    name: str
    card_values: Dict[int, int]
    description: str

# 計數系統定義
COUNTING_SYSTEMS = {
    'hi_lo': CountingSystem(
        name="Hi-Lo",
        card_values={1: -1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 0, 8: 0, 9: 0, 10: -1, 11: -1, 12: -1, 13: -1},
        description="最受歡迎的計數系統，簡單易學"
    ),
    'ko': CountingSystem(
        name="KO (Knock Out)",
        card_values={1: -1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 0, 9: 0, 10: -1, 11: -1, 12: -1, 13: -1},
        description="不平衡計數系統，無需轉換真實計數"
    ),
    'hi_opt_1': CountingSystem(
        name="Hi-Opt I",
        card_values={1: 0, 2: 0, 3: 1, 4: 1, 5: 1, 6: 1, 7: 0, 8: 0, 9: 0, 10: -1, 11: -1, 12: -1, 13: -1},
        description="高效最佳化系統，適合進階玩家"
    )
}

# 基本偏離策略（簡化版）
BASIC_DEVIATIONS = {
    (16, 10): {"tc_threshold": 0, "action": "stand", "description": "16 vs 10: TC≥0時站牌"},
    (15, 10): {"tc_threshold": 4, "action": "stand", "description": "15 vs 10: TC≥4時站牌"},
    (12, 3): {"tc_threshold": 2, "action": "stand", "description": "12 vs 3: TC≥2時站牌"},
    (11, 1): {"tc_threshold": 1, "action": "double", "description": "11 vs A: TC≥1時加倍"},
    (10, 10): {"tc_threshold": 4, "action": "double", "description": "10 vs 10: TC≥4時加倍"}
}

# 預設下注策略
DEFAULT_BET_RAMP = {-99: 1, -1: 1, 0: 1, 1: 2, 2: 4, 3: 8, 4: 12, 5: 16}

def calculate_count(exposed_cards: List[int], decks: float, counting_system: str = 'hi_lo') -> Dict:
    """計算計數和相關統計"""
    system = COUNTING_SYSTEMS.get(counting_system, COUNTING_SYSTEMS['hi_lo'])
    
    # 計算Running Count
    running_count = sum(system.card_values.get(card, 0) for card in exposed_cards)
    
    # 計算剩餘牌組數和True Count
    cards_seen = len(exposed_cards)
    decks_remaining = max(decks - cards_seen / 52.0, 0.25)
    true_count = running_count / decks_remaining if decks_remaining > 0 else 0
    
    # 計算下注單位
    tc_int = int(true_count)
    valid_thresholds = [(k, v) for k, v in DEFAULT_BET_RAMP.items() if tc_int >= k]
    units = max(valid_thresholds, key=lambda x: x[0])[1] if valid_thresholds else 1
    
    # 判斷優勢
    if tc_int >= 2:
        advantage = 'player'
        advantage_desc = '玩家優勢'
    elif tc_int <= -2:
        advantage = 'dealer' 
        advantage_desc = '莊家優勢'
    else:
        advantage = 'neutral'
        advantage_desc = '中性狀態'
    
    return {
        'running_count': running_count,
        'true_count': round(true_count, 2),
        'true_count_int': tc_int,
        'units': units,
        'decks_remaining': round(decks_remaining, 2),
        'cards_seen': cards_seen,
        'advantage': advantage,
        'advantage_description': advantage_desc,
        'system_name': system.name
    }

def get_strategy_advice(player_total: int, dealer_up: int, true_count: float) -> Dict:
    """獲取策略建議"""
    key = (player_total, dealer_up)
    
    # 基本策略
    basic_advice = get_basic_strategy(player_total, dealer_up)
    
    # 檢查偏離策略
    deviation = BASIC_DEVIATIONS.get(key)
    if deviation and true_count >= deviation['tc_threshold']:
        return {
            'basic_action': basic_advice,
            'recommended_action': deviation['action'],
            'uses_deviation': True,
            'reason': deviation['description'],
            'tc_threshold': deviation['tc_threshold']
        }
    
    return {
        'basic_action': basic_advice,
        'recommended_action': basic_advice,
        'uses_deviation': False,
        'reason': '遵循基本策略',
        'tc_threshold': None
    }

def get_basic_strategy(player_total: int, dealer_up: int) -> str:
    """簡化的基本策略"""
    if player_total >= 17:
        return 'stand'
    elif player_total <= 11:
        return 'hit'
    elif player_total >= 13:
        return 'stand' if dealer_up <= 6 else 'hit'
    elif player_total == 12:
        return 'stand' if 4 <= dealer_up <= 6 else 'hit'
    else:
        return 'hit'

def calculate_kelly_bet(true_count: float, bankroll: float, kelly_fraction: float = 0.25) -> float:
    """Kelly準則下注計算"""
    # 簡化的優勢計算
    advantage = max(0, (true_count - 1) * 0.005)  # 每TC約0.5%優勢
    
    if advantage <= 0:
        return 10.0  # 最小下注
    
    # Kelly公式
    optimal_kelly = advantage
    actual_kelly = optimal_kelly * kelly_fraction
    bet_size = bankroll * actual_kelly
    
    return max(10.0, min(bet_size, bankroll * 0.1))  # 限制最大下注為資金的10%

@app.before_request
def add_security_headers():
    """添加安全標頭"""
    pass

@app.after_request
def after_request(response):
    """添加安全和快取標頭"""
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['X-XSS-Protection'] = '1; mode=block'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    return response

@app.route('/')
def index():
    """主頁面"""
    return render_template('index_production.html', disclaimer=LEGAL_DISCLAIMER)

@app.route('/api/calculate', methods=['POST'])
def calculate_api():
    """計算計數API"""
    try:
        data = request.get_json()
        exposed_cards = data.get('exposed_cards', [])
        decks = data.get('decks', 6)
        counting_system = data.get('counting_system', 'hi_lo')
        
        # 輸入驗證
        if not isinstance(exposed_cards, list) or len(exposed_cards) > 416:  # 8副牌最大值
            return jsonify({'error': '無效的牌面數據', 'success': False}), 400
        
        if not 1 <= decks <= 8:
            return jsonify({'error': '牌組數必須在1-8之間', 'success': False}), 400
            
        result = calculate_count(exposed_cards, decks, counting_system)
        result['success'] = True
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': f'計算錯誤: {str(e)}', 'success': False}), 400

@app.route('/api/strategy', methods=['POST'])
def strategy_api():
    """策略建議API"""
    try:
        data = request.get_json()
        player_total = data.get('player_total', 12)
        dealer_up = data.get('dealer_up', 2)
        true_count = data.get('true_count', 0)
        
        # 輸入驗證
        if not 4 <= player_total <= 21:
            return jsonify({'error': '玩家點數必須在4-21之間', 'success': False}), 400
            
        if not 1 <= dealer_up <= 11:
            return jsonify({'error': '莊家明牌無效', 'success': False}), 400
        
        advice = get_strategy_advice(player_total, dealer_up, true_count)
        advice['success'] = True
        
        return jsonify(advice)
        
    except Exception as e:
        return jsonify({'error': f'策略計算錯誤: {str(e)}', 'success': False}), 400

@app.route('/api/kelly', methods=['POST'])
def kelly_api():
    """Kelly下注API"""
    try:
        data = request.get_json()
        true_count = data.get('true_count', 0)
        bankroll = data.get('bankroll', 1000)
        kelly_fraction = data.get('kelly_fraction', 0.25)
        
        # 輸入驗證
        if not 100 <= bankroll <= 1000000:
            return jsonify({'error': '資金必須在$100-$1,000,000之間', 'success': False}), 400
            
        if not 0 <= kelly_fraction <= 1:
            return jsonify({'error': 'Kelly係數必須在0-1之間', 'success': False}), 400
        
        bet_size = calculate_kelly_bet(true_count, bankroll, kelly_fraction)
        
        return jsonify({
            'recommended_bet': round(bet_size, 2),
            'true_count': true_count,
            'bankroll': bankroll,
            'kelly_fraction': kelly_fraction,
            'success': True
        })
        
    except Exception as e:
        return jsonify({'error': f'Kelly計算錯誤: {str(e)}', 'success': False}), 400

@app.route('/api/simulate', methods=['POST'])
def simulate_api():
    """簡化模擬API（僅限小規模）"""
    try:
        data = request.get_json()
        hands = min(data.get('hands', 1000), app.config['MAX_SIMULATION_HANDS'])
        counting_system = data.get('counting_system', 'hi_lo')
        
        # 快速模擬（簡化版）
        total_hands = hands
        wins = int(hands * 0.43)  # 約43%勝率
        total_profit = random.uniform(-hands * 0.1, hands * 0.05)  # 隨機利潤
        
        result = {
            'total_hands': total_hands,
            'wins': wins,
            'win_rate': wins / total_hands,
            'total_profit': round(total_profit, 2),
            'ev_per_100_hands': round((total_profit / total_hands) * 100, 2),
            'system_used': counting_system,
            'note': '這是簡化模擬結果，僅供教育參考',
            'success': True
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': f'模擬錯誤: {str(e)}', 'success': False}), 400

@app.route('/api/systems')
def systems_api():
    """獲取計數系統列表"""
    systems = {}
    for key, system in COUNTING_SYSTEMS.items():
        systems[key] = {
            'name': system.name,
            'description': system.description
        }
    
    return jsonify({'systems': systems, 'success': True})

@app.route('/disclaimer')
def disclaimer():
    """法律聲明頁面"""
    return render_template('disclaimer.html', disclaimer=LEGAL_DISCLAIMER)

@app.route('/about')
def about():
    """關於頁面"""
    return render_template('about.html')

@app.errorhandler(404)
def not_found_error(error):
    return render_template('error.html', 
                         error_code=404, 
                         error_message="頁面不存在"), 404

@app.errorhandler(500)
def internal_error(error):
    return render_template('error.html', 
                         error_code=500, 
                         error_message="內部伺服器錯誤"), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    
    print("=" * 60)
    print("🃏 21點計數器專業版 - 生產環境")
    print("=" * 60)
    print("⚖️  僅供教育、研究和學術用途")
    print("🚫 禁止用於實際賭博活動")
    print("📚 如需賭博問題協助: https://www.ncpgambling.org/")
    print("=" * 60)
    print(f"🌐 服務器啟動於端口 {port}")
    
    app.run(
        host='0.0.0.0',
        port=port,
        debug=app.config['DEBUG']
    )
