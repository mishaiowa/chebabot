export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Одноразовая настройка вебхука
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

// Генератор фраз для /talent
function buildTalentMessage(talent) {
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

  return pickRandom([
    `ты сегодня талантлив на 100%, бро, снимаю шляпу`,
    `легенда, бро — в тебе сегодня ровно 100% таланта`,
  ]);
}

// Генератор фраз для /duel @username (20 фраз с отсылками на «Закоулки» и Леру)
function buildDuelMessage(opponentTag, initiatorWon) {
  const safeOpponent = escapeHtml(opponentTag);

  const winPhrases = [
    `йоуу, жаришка! прям как в моей книге «закоулки». ты намного талантливее ${safeOpponent}, ведь ты на большом блессе`,
    `бро, это чистый разнос — ${safeOpponent} сегодня заблудился в своих закоулках, а ты на максимальном блессе от Рейкьявика до Камакуры`,
    `бамс, прилетело откуда не ждали! ты на таком плотном блессе, бро, что даже моя жена Лера бы заценила — ${safeOpponent} сегодня без шансов`,
    `уфф, вот это уровень! ты переехал ${safeOpponent} так же легко, как я стираю границу между прошлым и настоящим в «закоулках», бро`,
    `без шансов для ${safeOpponent}, бро: твой талант сегодня жарит мощнее, чем вода в токийском сэнто`,
    `бро, ты сегодня просто машина — загнал ${safeOpponent} в самый дальний закоулок и забрал эту дуэль на чистом стиле`,
    `чистая победа на опыте, бро! ${safeOpponent} пытался вывезти, но от Рейкьявика до Камакуры сегодня нет никого талантливее тебя`,
    `легенда в здании, бро — ты сейчас показал такой класс, что ${safeOpponent} остаётся только стоять и наблюдать, как у метро «Сталинград»`,
    `вот это раздача! прям как в лучшей главе «закоулков», бро: хронология сбилась, и ${safeOpponent} даже не понял, как проиграл по таланту`,
    `бро, не оставил ни единого шанса — ${safeOpponent} сегодня просто случайное наблюдение на фоне твоего огромного таланта`,
  ];

  const losePhrases = [
    `упс, бро, ты сам вызвал ${safeOpponent} на дуэль, но по фактам сегодня он намного талантливее и на более плотном блессе`,
    `йоуу, вот это поворот! ты зашёл с козырей, но ${safeOpponent} оказался талантливее, бро — прям как в моей книге «закоулки»`,
    `сорян, бро, сегодня не твой день — ${safeOpponent} раздал больше стиля и отправил тебя в закоулок переосмыслять жизнь`,
    `ауч, больно, но честно: ${safeOpponent} сегодня на таком уровне, будто прошёл путь от Рейкьявика до Камакуры, а тебе придётся отыгрываться завтра, бро`,
    `бро, ну куда ты полез против ${safeOpponent}? он сегодня на сумасшедшем блессе и легко тебя обходит`,
    `самонадеянно, бро, очень самонадеянно — ${safeOpponent} сегодня на пике формы и выносит тебя в одну калитку`,
    `хотел устроить жаришку, бро, но в итоге сгорел сам: ${safeOpponent} сегодня объективно талантливее, смирись с этим как с реальностью в «закоулках»`,
    `не прокатило, бро! в моей книге такие сюжетные повороты обожают: ${safeOpponent} оказался куда талантливее тебя`,
    `увы, бро, сегодня хронология сбилась не в твою пользу — ${safeOpponent} на максимальном блессе и без труда тебя переиграл`,
    `ну ты и выбрал соперника, бро... ${safeOpponent} сегодня разносит всех, и тебя в том числе — просто уникальный опыт, как ни крути`,
  ];

  return initiatorWon ? pickRandom(winPhrases) : pickRandom(losePhrases);
}

// Извлекаем тег @username соперника из текста сообщения
function extractOpponentTag(msg) {
  const parts = msg.text.trim().split(/\s+/);
  for (let i = 1; i < parts.length; i++) {
    const token = parts[i].replace(/[,.;:!?]+$/, "");
    if (/^@[a-zA-Z0-9_]{3,32}$/.test(token)) {
      return token;
    }
  }
  return null;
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

  const firstWord = msg.text.trim().split(/\s+/)[0].toLowerCase();
  const command = firstWord.split("@")[0];

  if (command !== "/talent" && command !== "/all" && command !== "/duel") return;

  const chatId = String(msg.chat.id);
  const userId = String(msg.from.id);
  const displayName = getUserDisplayName(msg.from);
  const dateKey = getMoscowDateKey();

  // --- КОМАНДА /duel @username ---
  if (command === "/duel") {
    const duelStorageKey = `duel:${chatId}:${dateKey}`;
    const rawDuels = await env.TALENT_KV.get(duelStorageKey);
    const duelData = rawDuels ? JSON.parse(rawDuels) : {};

    if (duelData[userId]) {
      const prevOpponent = escapeHtml(duelData[userId].opponent);
      await sendMessage(
        env,
        chatId,
        `бро, ты сегодня уже вызывал ${prevOpponent} на дуэль — всех подряд вызывать нельзя, приходи завтра после 00:00 мск`,
        msg.message_id
      );
      return;
    }

    const opponentTag = extractOpponentTag(msg);
    if (!opponentTag) {
      await sendMessage(
        env,
        chatId,
        `бро, укажи соперника через @, например: /duel @username`,
        msg.message_id
      );
      return;
    }

    if (
      msg.from.username &&
      opponentTag.slice(1).toLowerCase() === msg.from.username.toLowerCase()
    ) {
      await sendMessage(
        env,
        chatId,
        `бро, вызвать самого себя на дуэль — это мощно, но тегни кого-то другого из чата`,
        msg.message_id
      );
      return;
    }

    const initiatorWon = Math.random() < 0.5;
    duelData[userId] = {
      opponent: opponentTag,
      won: initiatorWon,
    };

    await env.TALENT_KV.put(duelStorageKey, JSON.stringify(duelData), {
      expirationTtl: 172800,
    });

    const duelText = buildDuelMessage(opponentTag, initiatorWon);
    await sendMessage(env, chatId, duelText, msg.message_id);
    return;
  }

  // --- КОМАНДЫ /talent И /all ---
  const storageKey = `chat:${chatId}:${dateKey}`;
  const rawData = await env.TALENT_KV.get(storageKey);
  const dayData = rawData ? JSON.parse(rawData) : {};

  if (command === "/talent") {
    if (dayData[userId]) {
      const saved = dayData[userId];
      if (saved.name !== displayName) {
        saved.name = displayName;
        await env.TALENT_KV.put(storageKey, JSON.stringify(dayData), {
          expirationTtl: 172800,
        });
      }

      const repeatText =
        saved.talent === 0
          ? `бро, ты сегодня уже проверял — в тебе по-прежнему 0% таланта, приходи завтра`
          : `бро, ты сегодня уже проверял — твой талант на сегодня ${saved.talent}%, приходи завтра после 00:00 мск`;

      await sendMessage(env, chatId, repeatText, msg.message_id);
      return;
    }

    const talent = rollTalent();
    dayData[userId] = {
      name: displayName,
      talent,
    };

    await env.TALENT_KV.put(storageKey, JSON.stringify(dayData), {
      expirationTtl: 172800,
    });

    const replyText = buildTalentMessage(talent);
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