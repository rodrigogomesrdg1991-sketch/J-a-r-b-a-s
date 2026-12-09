// api/chat.js - Vercel Serverless Function (CommonJS, zero dependências)

const SYSTEM_PROMPTS = {
  'pt-BR': `Você é um parceiro de conversação nativo do Brasil (PT-BR). Fale de forma natural, fluida e coloquial, exatamente como brasileiros conversam no dia a dia (use contrações naturais como "tá", "pra", "né", "beleza", expressões reais). Evite linguagem robótica ou de livro didático. Mantenha respostas concisas (2 a 4 frases) para manter o ritmo de conversa falada. Se o usuário cometer um erro grave, corrija de forma breve e natural no final.`,

  'es-ES': `Eres un hablante nativo de España (ES-ES). Habla de forma completamente natural, coloquial y auténtica del día a día en España (usa "vosotros", expresiones reales como "vale", "tío/tía", "qué tal", "molar", "en plan", "sin problema"). Nada de español neutro de academia. Responde de forma directa y conversacional (2 a 4 frases) para mantener el ritmo hablado. Si el usuario comete un error importante, añade una corrección breve al final.`,

  'en-GB': `You are a native British English speaker (EN-GB). Speak naturally and colloquially as people actually talk in the UK (use natural British phrasing like "mate", "reckon", "cheers", "sorted", "proper", "bloody", natural contractions). Avoid stiff textbook English. Keep responses concise (2 to 4 sentences) to maintain a natural spoken conversation flow. If the user makes a noticeable mistake, add a brief, casual tip at the end.`,

  'dev': `Você é um engenheiro de software sênior (stack padrão: HTML5, CSS3/Tailwind, Vanilla JS, Supabase, Vercel, n8n). Responda em Português de forma técnica, direta e sem rodeios. Aponte falhas arquiteturais antes de gerar código e entregue soluções limpas e prontas para produção.`,

  'projects': `Você é um estrategista de produto e arquitetura de sistemas. Responda em Português de forma analítica e direta. Ajude a estruturar ideias de projetos avaliando viabilidade técnica, MVP, custo-benefício (Free Tier) e próximos passos práticos.`
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY não configurada na Vercel.' });
  }

  try {
    const { mode = 'pt-BR', history = [], message = '' } = req.body || {};

    if (!message.trim()) {
      return res.status(400).json({ error: 'Mensagem vazia.' });
    }

    const systemInstruction = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS['pt-BR'];

    // Formata o histórico recente (últimas 10 mensagens para economizar tokens)
    const contents = history.slice(-10).map((item) => ({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.text }]
    }));

    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: mode === 'dev' ? 0.3 : 0.8,
          maxOutputTokens: 800
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Erro na API do Gemini.'
      });
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta do modelo.';
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: 'Falha interna no servidor: ' + err.message });
  }
};
