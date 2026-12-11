Saves every song posted in your Telegram channel, then lets people find them with /search.
Telegram bots can't read a channel's old history. The bot only saves songs posted after it was added as an admin.
1. Create a bot with @BotFather and copy the token.
2. Add the bot to your channel as an admin.
npm install
cp .env.example .env   # then paste your token into .env
npm start
Commands
Command
What it does
/search name
Finds up to 5 matching songs (title, artist, or file name)
/count
Shows how many songs are saved
Old songs
Forward or re-post old songs into the channel while the bot is running and it will save them.
Hosting
Runs on any Node.js 18+ host (VPS, Railway, Render, etc.). Keep songs.json on persistent storage.
