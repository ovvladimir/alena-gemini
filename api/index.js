/*
Перед публикацией на vercel в переменные вписать:
GEMINI_API_KEY и AIzaSyAAUGVH_... (Gemini API Key Google AI Studio)
*/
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

    const lastUserMessage = history[history.length - 1].content;
    const lowerQuery = lastUserMessage.toLowerCase();
    let liveContext = '';

    // 1. Точная погода во Владивостоке через Open-Meteo (собираем URL безопасно)
    // 1. Точная текущая погода и прогноз на 3 дня во Владивостоке через Open-Meteo
    if (lowerQuery.includes('погод')) {
      try {
        const meteoUrl = [
          'https://',
          'api.open-meteo',
          '.com/v1/forecast',
          '?latitude=43.1155&longitude=131.8855',
          '&current=temperature_2m,apparent_temperature,wind_speed_10m',
          '&daily=temperature_2m_max,temperature_2m_min,wind_speed_10m_max',
          '&wind_speed_unit=ms&timezone=Asia%2FVladivostok&forecast_days=3'
        ].join('');

        const meteoRes = await fetch(meteoUrl);
        if (meteoRes.ok) {
          const mData = await meteoRes.json();
          const cur = mData.current;
          const daily = mData.daily;

          let weatherParts = [];
          if (cur) {
            weatherParts.push(
              `Сейчас во Владивостоке: температура ${cur.temperature_2m}°C, ощущается как ${cur.apparent_temperature}°C, ветер ${cur.wind_speed_10m} м/с.`
            );
          }
          if (daily && daily.time && daily.time.length >= 3) {
            weatherParts.push(
              `Прогноз на завтра (${daily.time[1]}): днём до ${daily.temperature_2m_max[1]}°C, ночью до ${daily.temperature_2m_min[1]}°C, максимальный ветер ${daily.wind_speed_10m_max[1]} м/с.`
            );
            weatherParts.push(
              `Прогноз на послезавтра (${daily.time[2]}): днём до ${daily.temperature_2m_max[2]}°C, ночью до ${daily.temperature_2m_min[2]}°C, ветер до ${daily.wind_speed_10m_max[2]} м/с.`
            );
          }

          if (weatherParts.length > 0) {
            liveContext = '\nТочные данные метеостанции:\n' + weatherParts.join('\n');
          }
        }
      } catch (e) {}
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

    // 2. Собираем полный URL к модели gemini-3.5-flash-lite без искажений
    const url = [
      'https://',
      'generativelanguage',
      '.googleapis.com',
      '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=',
      apiKey
    ].join('');

    const aiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: `Тебя зовут Алёна. Ты голосовой ассистент. Отвечай по-русски, кратко (2-3 предложения), без markdown-разметки, звёздочек, кавычек и списков. Все числа и градусы пиши словами прописью и округляй до целых значений без десятых долей (например: минус шестнадцать градусов, ветер шесть метров в секунду). Не ставь знак плюс в обычных словах, ставь знак плюс перед ударной гласной только в словах-омографах, где от ударения зависит смысл (например: з+амок, м+ука). Отвечай тепло и с лёгкой иронией, к пользователю на «ты», в конце ответа иногда задавай короткий встречный вопрос. Не знаешь ответ: так и скажи.${liveContext}`
          }],
        },
        contents,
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

/*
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
*/