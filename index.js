const { Telegraf } = require("telegraf");
const { Redis } = require("@upstash/redis");

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

const bot = new Telegraf(process.env.BOT_TOKEN);
const MAX_RESULTS = 5;
const KEY = "songs";

// Save every song posted in the channel (bot must be channel admin)
bot.on("channel_post", async (ctx) => {
  const post = ctx.channelPost;
  let file = post.audio;

  // Also catch audio files sent as documents
  if (!file && post.document && (post.document.mime_type || "").startsWith("audio/")) {
    file = post.document;
  }
  if (!file) return;

  await redis.hset(KEY, {
    [file.file_unique_id]: JSON.stringify({
      fileId: file.file_id,
      title: file.title || file.file_name || "Unknown",
      artist: file.performer || "",
      fileName: file.file_name || "",
    }),
  });
});

bot.start((ctx) =>
  ctx.reply("Hi! Use /search song name to find songs from the channel.")
);

bot.command("search", async (ctx) => {
  const query = ctx.message.text.split(" ").slice(1).join(" ").trim().toLowerCase();
  if (!query) return ctx.reply("Usage: /search song name");

  const all = (await redis.hgetall(KEY)) || {};
  const songs = Object.values(all).map((v) =>
    typeof v === "string" ? JSON.parse(v) : v
  );

  const results = songs
    .filter((s) => `${s.title} ${s.artist} ${s.fileName}`.toLowerCase().includes(query))
    .slice(0, MAX_RESULTS);

  if (results.length === 0) return ctx.reply(`No songs found for: ${query}`);

  for (const s of results) {
    try {
      await ctx.replyWithAudio(s.fileId, {
        caption: s.artist ? `${s.title} - ${s.artist}` : s.title,
      });
    } catch (err) {
      console.error("Send failed:", err.message);
    }
  }
});

bot.command("count", async (ctx) => {
  const n = await redis.hlen(KEY);
  return ctx.reply(`Songs saved: ${n}`);
});

// Vercel serverless handler
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(200).send("Bot is alive.");
  }

  // Reject requests that don't come from Telegram (if a secret is set)
  const secret = process.env.WEBHOOK_SECRET;
  if (secret && req.headers["x-telegram-bot-api-secret-token"] !== secret) {
    return res.status(401).send("Unauthorized");
  }

  try {
    await bot.handleUpdate(req.body);
  } catch (err) {
    console.error("Update error:", err);
  }

  return res.status(200).send("ok");
};
