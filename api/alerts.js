// api/alerts.js - Vercel Serverless Function

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return {
    baseUrl: `${url.replace(/\/$/, '')}/rest/v1/jarbas_alertas`,
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    }
  };
}

module.exports = async function handler(req, res) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return res.status(500).json({ error: 'Variáveis do Supabase não configuradas na Vercel.' });
  }

  try {
    if (req.method === 'GET') {
      const response = await fetch(`${cfg.baseUrl}?order=lido.asc,criado_em.desc&limit=20`, {
        headers: cfg.headers
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.message || 'Erro ao buscar alertas.' });
      return res.status(200).json({ alerts: data });
    }

    if (req.method === 'PATCH') {
      const { id, lido = true } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
      const response = await fetch(`${cfg.baseUrl}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: cfg.headers,
        body: JSON.stringify({ lido: Boolean(lido) })
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.message || 'Erro ao atualizar alerta.' });
      return res.status(200).json({ alert: data[0] });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    return res.status(500).json({ error: 'Falha interna: ' + err.message });
  }
};
