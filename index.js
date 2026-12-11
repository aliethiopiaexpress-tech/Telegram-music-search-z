require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Telegraf } = require("telegraf");

const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  console.error("Missing BOT_TOKEN. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const DB_FILE = path.join(__dirname, "songs.json");
const MAX_RESULTS = 20;

// ---------- tiny JSON storage ----------
function loadSongs() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch {
    return [];
  }
}

function saveSongs(songs) {
  fs.writeFileSync(DB_FILE, JSON.stringify(songs, null, 2));
}

let songs = loadSongs();

function addSong(song) {
  if (songs.some((s) => s.uniqueId === song.uniqueId)) return false;
  songs.push(song);
  saveSongs(songs);
  return true;
}

// ---------- bot ----------
const bot = new Telegraf(BOT_TOKEN);

// Save every audio file posted in a channel where the bot is admin
bot.on("channel_post", (ctx) => {
  const post = ctx.channelPost;
  let file = post.audio;

  // Also catch audio sent as a "document"
  if (!file && post.document && (post.document.mime_type || "").startsWith("audio/")) {
    file = post.document;
  }
  if (!file) return;

  const added = addSong({
    uniqueId: file.file_unique_id,
    fileId: file.file_id,
    title: file.title || file.file_name || "Unknown",
    artist: file.performer || "",
    fileName: file.file_name || "",
    chatId: post.chat.id,
    messageId: post.message_id,
  });

  if (added) console.log("Saved:", file.title || file.file_name);
});

bot.start((ctx) =>
  ctx.reply("Hi! Use /search song name to find songs from the channel.")
);

bot.command("search", async (ctx) => {
  const query = ctx.message.text.split(" ").slice(1).join(" ").trim().toLowerCase();

  if (!query) {
    return ctx.reply("Usage: /search song name");
  }

  const results = songs
    .filter((s) =>
      `${s.title} ${s.artist} ${s.fileName}`.toLowerCase().includes(query)
    )
    .slice(0, MAX_RESULTS);

  if (results.length === 0) {
    return ctx.reply(`No songs found for: ${query}`);
  }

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

bot.command("count", (ctx) => ctx.reply(`Songs saved: ${songs.length}`));

bot.catch((err) => console.error("Bot error:", err));

bot.launch().then(() => console.log("Bot is running..."));

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
