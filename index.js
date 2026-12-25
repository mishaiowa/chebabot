export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Одноразовая настройка вебхука (откроешь в браузере один раз)
    if (url.pathname === "/setup") {
      const webhookUrl = `${url.origin}/webhook`;
      const res = await fetch(
        `https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook?url=${encodeURIComponent(webhookUrl)}`
      );
      const data = await res.json();
      return new Response(JSON.stringify(data, null, 2), {
        headers: { "content-type": "application/json;charset=UTF-8" },
      });
    }

    // 2. Приём сообщений от Telegram
    if (url.pathname === "/webhook" && request.method === "POST") {
      try {
        const update = await request.json();
        await handleUpdate(update, env);
      } catch (err) {
        console.error("Ошибка обработки апдейта:", err);
      }
      return new Response("OK", { status: 200 });
    }

    return new Response("чеба на связи, бро", { status: 200 });
  },
};

// Текущая дата по Москве (YYYY-MM-DD), сбрасывается ровно в 00:00 МСК
function getMoscowDateKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getUserDisplayName(user) {
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return fullName || (user.username ? `@${user.username}` : "безымянный бро");
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Генерация таланта: 10% шанс на 0%, 90% шанс на 1..100%
function rollTalent() {
  if (Math.random() < 0.1) {
    return 0;
  }
  return Math.floor(Math.random() * 100) + 1;
}

// Генератор фраз с маленькой буквы и в стиле "бро"
function buildTalentMessage(name, talent) {
  const safeName = escapeHtml(name);

  if (talent === 0) {
    return pickRandom([
      `прости бро, в тебе нет таланта`,
      `прости бро, сегодня без таланта — ровно 0%`,
      `бро, неловко вышло, но в тебе сегодня 0% таланта`,
    ]);
  }

  if (talent <= 15) {
    return pickRandom([
      `ты сегодня талантлив всего на ${talent}%, бро, но даже это не приговор`,
      `бро, твой талант сегодня на донышке — всего ${talent}%`,
      `ну такое, бро, сегодня в тебе всего ${talent}% таланта`,
    ]);
  }

  if (talent <= 40) {
    return pickRandom([
      `ты сегодня талантлив на ${talent}%, бро, для разгона пойдёт`,
      `бро, стабильные ${talent}% таланта — не густо, но и не ноль`,
      `сегодня в тебе ${talent}% таланта, бро, держимся на чистом энтузиазме`,
    ]);
  }

  if (talent <= 70) {
    return pickRandom([
      `неплохо, бро, ты сегодня талантлив на ${talent}%`,
      `бро, уверенные ${talent}% таланта — уже можно двигать горы`,
      `ты сегодня талантлив на ${talent}%, вполне солидный результат, бро`,
    ]);
  }

  if (talent <= 95) {
    return pickRandom([
      `мощно, бро, ты сегодня талантлив на ${talent}%`,
      `бро, да ты сегодня в прайме — целых ${talent}% таланта`,
      `ты сегодня талантлив на ${talent}%, раздаёшь стиль, бро`,
    ]);
  }

  if (talent <= 99) {
    return pickRandom([
      `почти абсолют, бро — ты сегодня талантлив на ${talent}%`,
      `бро, в тебе ${talent}% таланта, до идеала не хватило буквально капли`,
    ]);
  }

  // 100%
  return pickRandom([
    `ты сегодня талантлив на 100%, бро, снимаю шляпу`,
    `легенда, бро — в тебе сегодня ровно 100% таланта`,
  ]);
}

async function sendMessage(env, chatId, text, replyToMessageId = null) {
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (replyToMessageId) {
    payload.reply_to_message_id = replyToMessageId;
  }

  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function handleUpdate(update, env) {
  const msg = update.message;
  if (!msg || !msg.text || !msg.from) return;

  // Разбираем команду (учитываем формат /talent@bot_username в группах)
  const firstWord = msg.text.trim().split(/\s+/)[0].toLowerCase();
  const command = firstWord.split("@")[0];

  if (command !== "/talent" && command !== "/all") return;

  const chatId = String(msg.chat.id);
  const userId = String(msg.from.id);
  const displayName = getUserDisplayName(msg.from);
  const dateKey = getMoscowDateKey();
  const storageKey = `chat:${chatId}:${dateKey}`;

  // Загружаем данные чата за текущий московский день
  const rawData = await env.TALENT_KV.get(storageKey);
  const dayData = rawData ? JSON.parse(rawData) : {};

  if (command === "/talent") {
    // Проверяем, нажимал ли пользователь команду сегодня
    if (dayData[userId]) {
      const saved = dayData[userId];
      // Актуализируем имя на случай, если человек поменял ник в Telegram
      if (saved.name !== displayName) {
        saved.name = displayName;
        await env.TALENT_KV.put(storageKey, JSON.stringify(dayData), {
          expirationTtl: 172800, // Автоочистка через 48 часов
        });
      }

      const repeatText =
        saved.talent === 0
          ? `бро, ты сегодня уже проверял — в тебе по-прежнему 0% таланта, приходи завтра`
          : `бро, ты сегодня уже проверял — твой талант на сегодня ${saved.talent}%, приходи завтра после 00:00 мск`;

      await sendMessage(env, chatId, repeatText, msg.message_id);
      return;
    }

    // Первый замер за сегодня
    const talent = rollTalent();
    dayData[userId] = {
      name: displayName,
      talent,
    };

    await env.TALENT_KV.put(storageKey, JSON.stringify(dayData), {
      expirationTtl: 172800, // Запись сама удалится через 2 дня, не забивая KV
    });

    const replyText = buildTalentMessage(displayName, talent);
    await sendMessage(env, chatId, replyText, msg.message_id);
    return;
  }

  if (command === "/all") {
    const entries = Object.values(dayData);

    if (entries.length === 0) {
      await sendMessage(
        env,
        chatId,
        `бро, сегодня ещё никто не проверял свой талант — жми /talent первым`
      );
      return;
    }

    // Сортируем всех участников дня от большего процента к меньшему
    entries.sort((a, b) => b.talent - a.talent);

    const lines = entries.map((item, idx) => {
      const rank = idx + 1;
      const badge =
        rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}.`;
      const safeName = escapeHtml(item.name);
      return `${badge} <b>${safeName}</b> — ${item.talent}%`;
    });

    const leaderboard = `талантливые бро за сегодня:\n\n${lines.join("\n")}`;
    await sendMessage(env, chatId, leaderboard);
  }
}