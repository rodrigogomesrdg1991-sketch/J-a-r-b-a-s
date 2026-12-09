// api/webhook-n8n.js - Endpoint autenticado para receber eventos do n8n

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST.' });
  }

  const secret = process.env.N8N_WEBHOOK_SECRET;
  const provided = req.headers['x-webhook-secret'];

  if (!secret || provided !== secret) {
    return res.status(401).json({ error: 'Não autorizado. Token inválido.' });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(500).json({ error: 'Supabase não configurado.' });
  }

  try {
    const { tipo = 'sistema', titulo, detalhes = '', origem = 'n8n', link = '' } = req.body || {};
    if (!titulo || !titulo.trim()) {
      return res.status(400).json({ error: 'Campo "titulo" é obrigatório.' });
    }

    const validTypes = ['email', 'voo', 'sistema'];
    const safeType = validTypes.includes(tipo) ? tipo : 'sistema';

    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/jarbas_alertas`, {
      method: 'POST',
      headers: {
        'apikey': key,
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({
        tipo: safeType,
        titulo: titulo.trim(),
        detalhes,
        origem,
        link
      })
    });

    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.message || 'Erro ao gravar alerta.' });

    return res.status(201).json({ ok: true, alert: data[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Falha interna: ' + err.message });
  }
};
