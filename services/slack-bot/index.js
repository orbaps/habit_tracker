require("dotenv").config();
const cron = require("node-cron");
const { App } = require("@slack/bolt");

const {
  SLACK_BOT_TOKEN,
  SLACK_SIGNING_SECRET,
  SLACK_APP_TOKEN,
  SLACK_SOCKET_MODE,
  SLACK_RECAP_CHANNEL,
  SLACK_RECAP_CRON,
  BACKEND_URL,
  FORGE_API_TOKEN,
} = process.env;

if (!SLACK_BOT_TOKEN || !SLACK_SIGNING_SECRET) {
  throw new Error("Missing Slack credentials in services/slack-bot/.env");
}

const app = new App({
  token: SLACK_BOT_TOKEN,
  signingSecret: SLACK_SIGNING_SECRET,
  socketMode: (SLACK_SOCKET_MODE || "true") === "true",
  appToken: SLACK_APP_TOKEN,
});

async function getDailyRecap() {
  const response = await fetch(`${BACKEND_URL || "http://localhost:8000"}/api/slack/recap`, {
    headers: {
      Authorization: `Bearer ${FORGE_API_TOKEN || ""}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Backend recap request failed (${response.status})`);
  }

  return response.json();
}

async function postWithRetry(channel, text, retries = 3) {
  let lastError = null;

  for (let i = 0; i < retries; i += 1) {
    try {
      await app.client.chat.postMessage({ channel, text });
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (i + 1)));
    }
  }

  throw lastError;
}

async function postDailyRecap() {
  const targetChannel = SLACK_RECAP_CHANNEL || "#daily-standup";
  const recap = await getDailyRecap();
  await postWithRetry(targetChannel, recap.recap, 3);
  console.log(`[SlackBot] Recap posted to ${targetChannel} at ${new Date().toISOString()}`);
}

app.command("/forge-standup", async ({ ack, respond }) => {
  await ack();
  try {
    const recap = await getDailyRecap();
    await respond({ text: recap.recap, response_type: "ephemeral" });
  } catch (error) {
    await respond({
      text: `Failed to generate recap: ${error.message || String(error)}`,
      response_type: "ephemeral",
    });
  }
});

app.event("app_mention", async ({ event, say }) => {
  if (!event?.text?.toLowerCase().includes("recap")) return;
  try {
    const recap = await getDailyRecap();
    await say(recap.recap);
  } catch (error) {
    await say(`I could not fetch recap right now: ${error.message || String(error)}`);
  }
});

(async () => {
  await app.start();
  console.log("[SlackBot] Bolt app started");

  const cronExpr = SLACK_RECAP_CRON || "0 21 * * *";
  cron.schedule(cronExpr, async () => {
    try {
      await postDailyRecap();
    } catch (error) {
      console.error("[SlackBot] Scheduled recap failed", error);
    }
  });

  console.log(`[SlackBot] Scheduled recap cron: ${cronExpr}`);
})();
