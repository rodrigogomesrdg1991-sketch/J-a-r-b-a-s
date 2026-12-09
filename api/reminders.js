// api/reminders.js - Vercel Serverless Function (CommonJS, zero dependências)

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return {
    baseUrl: `${url.replace(/\/$/, '')}/rest/v1/jarbas_lembretes`,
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
    // LISTAR LEMBRETES
    if (req.method === 'GET') {
      const response = await fetch(`${cfg.baseUrl}?order=concluido.asc,criado_em.desc&limit=30`, {
        headers: cfg.headers
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.message || 'Erro ao buscar lembretes.' });
      return res.status(200).json({ reminders: data });
    }

    // CRIAR LEMBRETE
    if (req.method === 'POST') {
      const { titulo, data_hora = null, prioridade = 'normal' } = req.body || {};
      if (!titulo || !titulo.trim()) {
        return res.status(400).json({ error: 'Título obrigatório.' });
      }
      const response = await fetch(cfg.baseUrl, {
        method: 'POST',
        headers: cfg.headers,
        body: JSON.stringify({
          titulo: titulo.trim(),
          data_hora: data_hora || null,
          prioridade
        })
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.message || 'Erro ao criar lembrete.' });
      return res.status(201).json({ reminder: data[0] });
    }

    // MARCAR COMO CONCLUÍDO / PENDENTE
    if (req.method === 'PATCH') {
      const { id, concluido } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
      const response = await fetch(`${cfg.baseUrl}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: cfg.headers,
        body: JSON.stringify({ concluido: Boolean(concluido) })
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.message || 'Erro ao atualizar.' });
      return res.status(200).json({ reminder: data[0] });
    }

    // REMOVER LEMBRETE
    if (req.method === 'DELETE') {
      const id = req.query.id || req.body?.id;
      if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
      const response = await fetch(`${cfg.baseUrl}?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: cfg.headers
      });
      if (!response.ok) return res.status(response.status).json({ error: 'Erro ao remover lembrete.' });
      return res.status(200).json({ deleted: true });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    return res.status(500).json({ error: 'Falha interna: ' + err.message });
  }
};
