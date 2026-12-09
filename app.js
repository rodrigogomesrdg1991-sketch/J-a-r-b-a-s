// =========================================================
// CORE TELEMETRY - FASE 1
// Arquitetura modular preparada para Fase 2 (IA) e Fase 3 (Supabase)
// =========================================================

const byId = (id) => document.getElementById(id);
const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtUSD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function showToast(message) {
  const container = byId('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// =========================================================
// 1. RELÓGIO E TEMA (DARK / LIGHT)
// =========================================================
const ThemeModule = (() => {
  const KEY = 'core_telemetry_theme';
  const btn = byId('btn-theme');

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    btn.textContent = theme === 'dark' ? 'LIGHT' : 'DARK';
    localStorage.setItem(KEY, theme);
  }

  function init() {
    apply(localStorage.getItem(KEY) || 'dark');
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      apply(current === 'dark' ? 'light' : 'dark');
    });

    setInterval(() => {
      byId('header-clock').textContent = new Date().toLocaleTimeString('pt-BR');
    }, 1000);
  }

  return { init };
})();

// =========================================================
// 2. MÓDULO FINANCEIRO (AwesomeAPI + Binance Public)
// =========================================================
const FinanceModule = (() => {
  function setVariation(elId, pct) {
    const el = byId(elId);
    const val = parseFloat(pct);
    if (isNaN(val)) {
      el.textContent = '--';
      el.className = 'variation';
      return;
    }
    const sign = val >= 0 ? '+' : '';
    el.textContent = `${sign}${val.toFixed(2)}%`;
    el.className = `variation ${val >= 0 ? 'up' : 'down'}`;
  }

  async function fetchRates() {
    try {
      const [fiatRes, btcBrlRes, btcUsdRes] = await Promise.all([
        fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL'),
        fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCBRL'),
        fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT')
      ]);

      if (fiatRes.ok) {
        const fiat = await fiatRes.json();
        const usd = fiat.USDBRL;
        const eur = fiat.EURBRL;

        byId('usd-price').textContent = fmtBRL.format(parseFloat(usd.bid));
        byId('usd-range').textContent = `Min: ${parseFloat(usd.low).toFixed(2)} | Max: ${parseFloat(usd.high).toFixed(2)}`;
        setVariation('usd-var', usd.pctChange);

        byId('eur-price').textContent = fmtBRL.format(parseFloat(eur.bid));
        byId('eur-range').textContent = `Min: ${parseFloat(eur.low).toFixed(2)} | Max: ${parseFloat(eur.high).toFixed(2)}`;
        setVariation('eur-var', eur.pctChange);
      }

      if (btcBrlRes.ok && btcUsdRes.ok) {
        const btcBrl = await btcBrlRes.json();
        const btcUsd = await btcUsdRes.json();

        byId('btc-price').textContent = fmtBRL.format(parseFloat(btcBrl.lastPrice));
        byId('btc-usd').textContent = `USD: ${fmtUSD.format(parseFloat(btcUsd.lastPrice))}`;
        setVariation('btc-var', btcBrl.priceChangePercent);
      }

      const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      byId('finance-updated').textContent = `Atualizado às ${now}`;
    } catch (err) {
      console.error('Erro no módulo financeiro:', err);
      byId('finance-updated').textContent = 'Falha na conexão';
    }
  }

  function init() {
    fetchRates();
    setInterval(fetchRates, 15000);
    byId('btn-refresh-finance').addEventListener('click', () => {
      fetchRates();
      showToast('Cotações atualizadas.');
    });
  }

  return { init };
})();

// =========================================================
// 3. MÓDULO DE CLIMA E TEMPESTADES (Open-Meteo)
// =========================================================
const WeatherModule = (() => {
  const WMO_CODES = {
    0: { label: 'Céu limpo', severe: false },
    1: { label: 'Predominantemente limpo', severe: false },
    2: { label: 'Parcialmente nublado', severe: false },
    3: { label: 'Encoberto', severe: false },
    45: { label: 'Nevoeiro', severe: false },
    48: { label: 'Nevoeiro com geada', severe: false },
    51: { label: 'Garoa leve', severe: false },
    53: { label: 'Garoa moderada', severe: false },
    55: { label: 'Garoa intensa', severe: false },
    61: { label: 'Chuva fraca', severe: false },
    63: { label: 'Chuva moderada', severe: false },
    65: { label: 'Chuva forte', severe: true, alert: 'Chuva forte detectada. Atenção redobrada em deslocamentos.' },
    80: { label: 'Pancadas de chuva leves', severe: false },
    81: { label: 'Pancadas de chuva moderadas', severe: false },
    82: { label: 'Pancadas de chuva violentas', severe: true, alert: 'Pancadas violentas de chuva com risco de alagamento.' },
    95: { label: 'Tempestade com raios', severe: true, alert: 'Tempestade elétrica ativa na região.' },
    96: { label: 'Tempestade com granizo leve', severe: true, alert: 'Tempestade com granizo detectada.' },
    99: { label: 'Tempestade severa com granizo', severe: true, alert: 'Tempestade severa com granizo intenso.' }
  };

  async function loadByCoords(lat, lon, cityLabel) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,rain,weather_code,wind_speed_10m&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Erro ao consultar Open-Meteo');
      const data = await res.json();
      const c = data.current;

      const info = WMO_CODES[c.weather_code] || { label: `Código WMO ${c.weather_code}`, severe: false };
      const highWind = c.wind_speed_10m >= 50;

      byId('weather-city').textContent = cityLabel;
      byId('weather-temp').textContent = `${Math.round(c.temperature_2m)}°C`;
      byId('weather-condition').textContent = info.label;
      byId('weather-apparent').textContent = `${Math.round(c.apparent_temperature)}°C`;
      byId('weather-humidity').textContent = `${c.relative_humidity_2m}%`;
      byId('weather-wind').textContent = `${Math.round(c.wind_speed_10m)} km/h`;
      byId('weather-rain').textContent = `${c.rain} mm`;

      const alertBox = byId('weather-alert');
      if (info.severe || highWind) {
        alertBox.hidden = false;
        byId('weather-alert-title').textContent = highWind ? 'ALERTA DE VENTO FORTE / TEMPESTADE' : 'ALERTA DE TEMPESTADE / CHUVA FORTE';
        byId('weather-alert-desc').textContent = info.alert || `Rajadas de vento registradas em ${Math.round(c.wind_speed_10m)} km/h.`;
      } else {
        alertBox.hidden = true;
      }
    } catch (err) {
      console.error('Erro no clima:', err);
      byId('weather-city').textContent = 'Erro ao carregar clima';
    }
  }

  async function searchCity(query) {
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=pt&format=json`);
      const data = await res.json();
      if (!data.results || data.results.length === 0) {
        showToast('Cidade não encontrada.');
        return;
      }
      const place = data.results[0];
      const label = `${place.name}${place.admin1 ? ', ' + place.admin1 : ''} (${place.country_code})`;
      loadByCoords(place.latitude, place.longitude, label);
    } catch {
      showToast('Falha ao buscar cidade.');
    }
  }

  function loadGPS() {
    if (!navigator.geolocation) {
      loadByCoords(-21.1775, -47.8103, 'Ribeirão Preto, SP (Padrão)');
      return;
    }
    byId('weather-city').textContent = 'Obtendo GPS...';
    navigator.geolocation.getCurrentPosition(
      (pos) => loadByCoords(pos.coords.latitude, pos.coords.longitude, 'Localização Atual (GPS)'),
      () => loadByCoords(-21.1775, -47.8103, 'Ribeirão Preto, SP (GPS indisponível)')
    );
  }

  function init() {
    loadGPS();
    byId('btn-gps-weather').addEventListener('click', loadGPS);
    byId('form-weather-city').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = byId('input-weather-city').value.trim();
      if (q) searchCity(q);
    });
  }

  return { init };
})();

// =========================================================
// 4. MÓDULO DE ROTAS (Google Maps / Waze + LocalStorage)
// =========================================================
const RoutesModule = (() => {
  const KEY = 'core_telemetry_routes_v1';
  let savedRoutes = JSON.parse(localStorage.getItem(KEY) || '["Aeroporto de Guarulhos", "Ribeirão Preto, SP"]');

  function save() {
    localStorage.setItem(KEY, JSON.stringify(savedRoutes));
  }

  function openMaps(destination, origin = '') {
    if (!destination) return;
    const params = new URLSearchParams({ api: '1', destination });
    if (origin) params.set('origin', origin);
    window.open(`https://www.google.com/maps/dir/?${params.toString()}`, '_blank');
  }

  function openWaze(destination) {
    if (!destination) return;
    window.open(`https://waze.com/ul?q=${encodeURIComponent(destination)}&navigate=yes`, '_blank');
  }

  function renderChips() {
    const container = byId('saved-routes-list');
    container.innerHTML = '';
    savedRoutes.forEach((dest, idx) => {
      const chip = document.createElement('div');
      chip.className = 'route-chip';
      chip.innerHTML = `
        <span style="cursor:pointer" data-go="${idx}">${dest}</span>
        <button type="button" data-del="${idx}" title="Remover">x</button>
      `;
      container.appendChild(chip);
    });

    container.querySelectorAll('[data-go]').forEach(el => {
      el.addEventListener('click', () => {
        const dest = savedRoutes[el.dataset.go];
        byId('route-destination').value = dest;
        openMaps(dest, byId('route-origin').value.trim());
      });
    });

    container.querySelectorAll('[data-del]').forEach(el => {
      el.addEventListener('click', () => {
        savedRoutes.splice(Number(el.dataset.del), 1);
        save();
        renderChips();
      });
    });
  }

  function init() {
    renderChips();

    byId('form-route').addEventListener('submit', (e) => {
      e.preventDefault();
      openMaps(byId('route-destination').value.trim(), byId('route-origin').value.trim());
    });

    byId('btn-open-waze').addEventListener('click', () => {
      const dest = byId('route-destination').value.trim();
      if (!dest) {
        showToast('Informe um destino primeiro.');
        return;
      }
      openWaze(dest);
    });

    byId('btn-save-route').addEventListener('click', () => {
      const dest = byId('route-destination').value.trim();
      if (!dest) return;
      if (!savedRoutes.includes(dest)) {
        savedRoutes.unshift(dest);
        save();
        renderChips();
        showToast('Destino salvo nos favoritos.');
      }
    });
  }

  return { init };
})();

// =========================================================
// 5. MÓDULO DE IA, IDIOMAS NATIVOS E VOZ (Web Speech + Vercel API)
// =========================================================
const AssistantModule = (() => {
  let currentMode = 'pt-BR';
  let currentLang = 'pt-BR';
  let ttsEnabled = true;
  let history = [];
  let recognition = null;
  let isListening = false;

  const chatBox = byId('chat-box');
  const inputMsg = byId('input-ai-msg');
  const btnMic = byId('btn-mic');
  const btnSend = byId('btn-send-ai');
  const btnTts = byId('btn-tts-toggle');

  function appendMessage(role, text, metaLabel) {
    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    div.innerHTML = `<span class="msg-meta">${metaLabel}</span><p></p>`;
    div.querySelector('p').textContent = text;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  function speakText(text, lang) {
    if (!ttsEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    // Remove marcações markdown simples para leitura limpa
    const cleanText = text.replace(/[*#`_]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang;

    // Prioriza voz nativa correspondente ao idioma/região (ex: en-GB, es-ES, pt-BR)
    const voices = window.speechSynthesis.getVoices();
    const exactVoice = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    if (exactVoice) utterance.voice = exactVoice;

    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(text) {
    const clean = text.trim();
    if (!clean) return;

    appendMessage('user', clean, 'VOCÊ');
    inputMsg.value = '';
    btnSend.disabled = true;
    btnSend.textContent = '...';

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: currentMode,
          history,
          message: clean
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao consultar IA');

      history.push({ role: 'user', text: clean });
      history.push({ role: 'model', text: data.reply });

      appendMessage('model', data.reply, currentMode.toUpperCase());
      speakText(data.reply, currentLang);
    } catch (err) {
      appendMessage('model', `Erro: ${err.message}`, 'SISTEMA');
    } finally {
      btnSend.disabled = false;
      btnSend.textContent = 'Enviar';
    }
  }

  function setupSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      btnMic.disabled = true;
      btnMic.title = 'Reconhecimento de voz não suportado neste navegador';
      return;
    }

    recognition = new SpeechRec();
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isListening = true;
      btnMic.classList.add('listening');
      btnMic.textContent = 'REC';
    };

    recognition.onend = () => {
      isListening = false;
      btnMic.classList.remove('listening');
      btnMic.textContent = 'MIC';
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (transcript) sendMessage(transcript);
    };

    recognition.onerror = (event) => {
      showToast(`Erro no microfone: ${event.error}`);
    };

    btnMic.addEventListener('click', () => {
      if (isListening) {
        recognition.stop();
        return;
      }
      window.speechSynthesis?.cancel();
      recognition.lang = currentLang;
      recognition.start();
    });
  }

  function init() {
    if (!chatBox) return;

    // Alternância de Modo / Idioma
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentMode = btn.dataset.mode;
        currentLang = btn.dataset.lang;
        history = []; // Limpa contexto ao trocar de perfil/idioma
        chatBox.innerHTML = '';
        appendMessage('model', `Modo alterado para ${btn.textContent}. Pode falar ou digitar.`, 'SISTEMA');
      });
    });

    // Envio por formulário
    byId('form-ai-chat').addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage(inputMsg.value);
    });

    // Toggle de voz
    btnTts.addEventListener('click', () => {
      ttsEnabled = !ttsEnabled;
      btnTts.textContent = ttsEnabled ? 'Voz: ON' : 'Voz: OFF';
      if (!ttsEnabled) window.speechSynthesis?.cancel();
    });

    // Limpar chat
    byId('btn-clear-chat').addEventListener('click', () => {
      history = [];
      chatBox.innerHTML = '';
      appendMessage('model', 'Histórico limpo.', 'SISTEMA');
    });

    // Pré-carrega lista de vozes do navegador
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }

    setupSpeechRecognition();
  }

  return { init };
})();

// =========================================================
// 6. MÓDULO DE LEMBRETES (SUPABASE) & ALERTAS (N8N)
// =========================================================
const OpsModule = (() => {
  const remindersList = byId('reminders-list');
  const alertsList = byId('alerts-list');

  async function loadReminders() {
    if (!remindersList) return;
    try {
      const res = await fetch('/api/reminders');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (!data.reminders.length) {
        remindersList.innerHTML = '<p class="meta-text">Nenhum lembrete cadastrado.</p>';
        return;
      }

      remindersList.innerHTML = '';
      data.reminders.forEach((item) => {
        const div = document.createElement('div');
        div.className = `ops-item ${item.concluido ? 'done' : ''}`;
        div.innerHTML = `
          <div>
            <div class="ops-item-title">
              <span class="badge-tag ${item.prioridade}">${item.prioridade}</span>
              <span></span>
            </div>
            <div class="ops-item-meta">${new Date(item.criado_em).toLocaleString('pt-BR')}</div>
          </div>
          <div class="ops-item-actions">
            <button type="button" class="btn-ghost btn-sm" data-toggle="${item.id}" data-state="${!item.concluido}">${item.concluido ? 'Reabrir' : 'OK'}</button>
            <button type="button" class="btn-ghost btn-sm" data-del="${item.id}">X</button>
          </div>
        `;
        div.querySelector('.ops-item-title span:last-child').textContent = item.titulo;
        remindersList.appendChild(div);
      });

      remindersList.querySelectorAll('[data-toggle]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await fetch('/api/reminders', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: btn.dataset.toggle, concluido: btn.dataset.state === 'true' })
          });
          loadReminders();
        });
      });

      remindersList.querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await fetch(`/api/reminders?id=${btn.dataset.del}`, { method: 'DELETE' });
          loadReminders();
        });
      });
    } catch (err) {
      remindersList.innerHTML = `<p class="meta-text">Erro: ${err.message}</p>`;
    }
  }

  async function loadAlerts() {
    if (!alertsList) return;
    try {
      const res = await fetch('/api/alerts');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (!data.alerts.length) {
        alertsList.innerHTML = '<p class="meta-text">Nenhum alerta recebido do n8n.</p>';
        return;
      }

      alertsList.innerHTML = '';
      data.alerts.forEach((item) => {
        const div = document.createElement('div');
        div.className = `ops-item ${item.lido ? 'done' : ''}`;
        div.innerHTML = `
          <div>
            <div class="ops-item-title">
              <span class="badge-tag">${item.tipo}</span>
              <span></span>
            </div>
            <div class="ops-item-meta"></div>
          </div>
          <div class="ops-item-actions">
            ${item.link ? `<a href="${item.link}" target="_blank" class="btn-ghost btn-sm" style="text-decoration:none">Abrir</a>` : ''}
            ${!item.lido ? `<button type="button" class="btn-ghost btn-sm" data-read="${item.id}">Lido</button>` : ''}
          </div>
        `;
        div.querySelector('.ops-item-title span:last-child').textContent = item.titulo;
        div.querySelector('.ops-item-meta').textContent = `${item.detalhes || item.origem || ''} • ${new Date(item.criado_em).toLocaleString('pt-BR')}`;
        alertsList.appendChild(div);
      });

      alertsList.querySelectorAll('[data-read]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await fetch('/api/alerts', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: btn.dataset.read, lido: true })
          });
          loadAlerts();
        });
      });
    } catch (err) {
      alertsList.innerHTML = `<p class="meta-text">Erro: ${err.message}</p>`;
    }
  }

  function init() {
    if (!remindersList) return;
    loadReminders();
    loadAlerts();

    byId('form-reminder').addEventListener('submit', async (e) => {
      e.preventDefault();
      const titulo = byId('input-reminder-title').value.trim();
      const prioridade = byId('input-reminder-priority').value;
      if (!titulo) return;

      const res = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo, prioridade })
      });

      if (res.ok) {
        byId('input-reminder-title').value = '';
        showToast('Lembrete salvo no Supabase.');
        loadReminders();
      } else {
        showToast('Falha ao salvar lembrete.');
      }
    });

    byId('btn-sync-ops').addEventListener('click', () => {
      loadReminders();
      loadAlerts();
      showToast('Lembretes e alertas sincronizados.');
    });
  }

  return { init };
})();

// =========================================================
// INICIALIZAÇÃO
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
  ThemeModule.init();
  FinanceModule.init();
  WeatherModule.init();
  RoutesModule.init();
  AssistantModule.init();
  OpsModule.init();
});
