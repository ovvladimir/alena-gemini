export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).send('OK');
  }

  try {
    const body = req.body || {};
    const history = Array.isArray(body.history) && body.history.length > 0
      ? body.history
      : [{ role: 'user', content: body.query || '' }];

    if (!history[0].content) {
      return res.status(200).json({ answer: 'Я не расслышала вопрос.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(200).json({ answer: 'Ошибка: не добавлен ключ GEMINI_API_KEY в настройки Vercel.' });
    }

    const contents = history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const todayStr = new Date().toLocaleDateString('ru-RU', {
      timeZone: 'Asia/Vladivostok',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const host = 'https://' + 'generativelanguage' + '.googleapis.com';
    const url = `${host}/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const aiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: `Тебя зовут Алёна. Ты голосовой ассистент. Сегодня ${todayStr} (зима). Отвечай по-русски, кратко (2-3 предложения), без markdown-разметки, звёздочек, кавычек и списков. Все числа, даты и градусы пиши строго словами прописью, без цифр (например: минус десять градусов).`,
          }],
        },
        contents,
        tools: [{ googleSearch: {} }],
      }),
    });

    const data = await aiRes.json();
    if (!aiRes.ok || data.error) {
      return res.status(200).json({ answer: `Ошибка Google: ${data.error?.message || aiRes.status}` });
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Пустой ответ от модели.';
    return res.status(200).json({ answer: reply });
  } catch (e) {
    return res.status(200).json({ answer: `Ошибка сервера: ${e.message}` });
  }
}
