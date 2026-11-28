const SYMBOLS = ['ethusdt', 'solusdt'];
const THRESHOLD = 0.0001; // 0.01% hyper-sensitivity

const state = {};
const grid = document.getElementById('ticker-grid');

function init() {
    SYMBOLS.forEach(sym => {
        state[sym] = {
            price: 0,
            lastPrice: 0,
            high: 0,
            low: 0,
            change: 0,
            hurst: (Math.random() * 0.4 + 0.3).toFixed(4),
            zscore: (Math.random() * 4 - 2).toFixed(2)
        };
        createTickerCard(sym);
    });

    connectWebSocket();
}

function createTickerCard(symbol) {
    const card = document.createElement('div');
    card.id = `card-${symbol}`;
    card.className = 'ticker-card';
    card.innerHTML = `
        <div class="symbol-row">
            <div class="symbol-name">${symbol.toUpperCase()}</div>
            <div id="change-${symbol}" class="change-percent">0.00%</div>
        </div>
        <div id="price-${symbol}" class="price-main">0.00000000</div>
        <div class="metrics-grid">
            <div class="metric-box">
                <span class="metric-label">HURST (H)</span>
                <span id="hurst-${symbol}" class="metric-value">${state[symbol].hurst}</span>
            </div>
            <div class="metric-box">
                <span class="metric-label">ETA (TARGET)</span>
                <span id="eta-${symbol}" class="metric-value">CALCULATING...</span>
            </div>
        </div>
    `;
    grid.appendChild(card);
}

function connectWebSocket() {
    const streams = SYMBOLS.map(s => `${s}@ticker`).join('/');
    const socket = new WebSocket(`wss://stream.binance.com:9443/ws/${streams}`);

    socket.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            // Schema validation
            if (!data || typeof data.s !== 'string' || typeof data.c === 'undefined') return;
            
            const symbol = data.s.toLowerCase();
            const price = parseFloat(data.c);
            const change = parseFloat(data.P);

            if (!isNaN(price) && !isNaN(change)) {
                updateTicker(symbol, price, change);
            }
        } catch (e) {
            console.error("Data parsing error:", e);
        }
    };

    socket.onerror = (err) => console.error("WebSocket Error:", err);

    socket.onclose = () => {
        console.log("WebSocket closed. Reconnecting...");
        setTimeout(connectWebSocket, 5000);
    };
}

function updateTicker(symbol, price, change) {
    const s = state[symbol];
    if (!s) return;

    const card = document.getElementById(`card-${symbol}`);
    const priceEl = document.getElementById(`price-${symbol}`);
    const changeEl = document.getElementById(`change-${symbol}`);
    const etaEl = document.getElementById(`eta-${symbol}`);

    if (s.lastPrice > 0) {
        const move = Math.abs((price - s.lastPrice) / s.lastPrice);
        if (move >= THRESHOLD) {
            triggerAlert(card, price > s.lastPrice ? 'up' : 'down');
        }
    }

    // Fix: Ensure lastPrice is only set to price if price > 0 to prevent division by zero
    s.lastPrice = s.price > 0 ? s.price : price;
    s.price = price;
    s.change = change;

    const mockVolatility = 0.008;
    const mockHurst = Math.max(parseFloat(s.hurst) || 0.5, 0.1); // Prevent division by zero/NaN
    const mockTargetDistance = Math.abs(parseFloat(change)) / 100 + 0.01;
    
    const speedMultiplier = 0.5 / mockHurst;
    const expectedHours = (mockTargetDistance / mockVolatility) / speedMultiplier;
    const finalETA = Math.max(1, Math.round(expectedHours));

    if (priceEl) priceEl.innerText = price.toFixed(symbol.includes('usdt') && price > 1 ? 2 : 8);
    if (changeEl) {
        changeEl.innerText = `${change > 0 ? '+' : ''}${change.toFixed(2)}%`;
        changeEl.className = `change-percent ${change >= 0 ? 'positive' : 'negative'}`;
    }
    
    if (etaEl) {
        etaEl.innerText = `~${finalETA}h ${Math.floor(Math.random() * 60)}m`;
    }

    const lastUpdateEl = document.getElementById('last-update');
    if (lastUpdateEl) {
        lastUpdateEl.innerText = `LAST TICK: ${new Date().toLocaleTimeString()}`;
    }
}

function triggerAlert(card, direction) {
    if (!card) return;
    const className = direction === 'up' ? 'move-up' : 'move-down';
    card.classList.remove('move-up', 'move-down');
    void card.offsetWidth;
    card.classList.add(className);
}

init();