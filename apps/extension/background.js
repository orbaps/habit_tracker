const DEFAULT_API_BASE = 'http://localhost:8000';
const QUEUE_KEY = 'forge_sync_queue';
const STATUS_KEY = 'forge_sync_status';

let activeTabId = null;
let activeStartedAt = Date.now();

async function readSettings() {
  const data = await chrome.storage.sync.get(['forgeApiBase', 'forgeToken']);
  return {
    apiBase: data.forgeApiBase || DEFAULT_API_BASE,
    token: data.forgeToken || ''
  };
}

async function updateStatus(partial) {
  const current = (await chrome.storage.local.get([STATUS_KEY]))[STATUS_KEY] || {};
  await chrome.storage.local.set({
    [STATUS_KEY]: {
      lastUpdatedAt: new Date().toISOString(),
      pendingQueue: current.pendingQueue || 0,
      lastError: '',
      ...current,
      ...partial
    }
  });
}

async function getQueue() {
  const payload = await chrome.storage.local.get([QUEUE_KEY]);
  return payload[QUEUE_KEY] || [];
}

async function setQueue(queue) {
  await chrome.storage.local.set({ [QUEUE_KEY]: queue });
  await updateStatus({ pendingQueue: queue.length });
}

async function enqueue(item) {
  const queue = await getQueue();
  queue.push({ ...item, enqueuedAt: Date.now() });
  await setQueue(queue);
}

async function sendToBackend(path, body) {
  const { apiBase, token } = await readSettings();
  if (!token) throw new Error('Missing extension token');

  const response = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`Backend sync failed (${response.status})`);
  }

  return response.json().catch(() => ({}));
}

async function flushQueue() {
  const queue = await getQueue();
  if (queue.length === 0) {
    await updateStatus({ lastError: '', pendingQueue: 0 });
    return;
  }

  const remaining = [];

  for (const item of queue) {
    try {
      if (item.kind === 'time-log') {
        await sendToBackend('/api/activity/time-log', item.payload);
      } else if (item.kind === 'highlight') {
        await sendToBackend('/api/activity/highlights', item.payload);
      }
    } catch (error) {
      remaining.push(item);
      await updateStatus({ lastError: String(error) });
    }
  }

  await setQueue(remaining);
}

async function sendTimeLog(tab, seconds) {
  if (!tab || seconds <= 0) return;
  const domain = (() => {
    try {
      return new URL(tab.url || '').hostname;
    } catch {
      return 'unknown';
    }
  })();

  await enqueue({
    kind: 'time-log',
    payload: {
      domain,
      url: tab.url || '',
      title: tab.title || '',
      seconds
    }
  });

  await flushQueue();
}

async function flushCurrentTab() {
  if (activeTabId === null) return;
  const now = Date.now();
  const elapsedSeconds = Math.max(Math.floor((now - activeStartedAt) / 1000), 0);
  activeStartedAt = now;

  const tab = await chrome.tabs.get(activeTabId).catch(() => null);
  if (tab) await sendTimeLog(tab, elapsedSeconds);
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.create({
    id: 'forge-save-highlight',
    title: 'Save highlight to Forge',
    contexts: ['selection']
  });
  chrome.alarms.create('forge-sync-activity', { periodInMinutes: 1 });
  await setQueue([]);
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await flushCurrentTab();
  activeTabId = tabId;
  activeStartedAt = Date.now();
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (tabId !== activeTabId) return;
  if (changeInfo.status === 'complete') {
    await flushCurrentTab();
    activeStartedAt = Date.now();
    if (tab) await sendTimeLog(tab, 1);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'forge-sync-activity') {
    await flushCurrentTab();
    await flushQueue();
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'forge-save-highlight' || !info.selectionText || !tab) return;

  await enqueue({
    kind: 'highlight',
    payload: {
      url: tab.url || '',
      title: tab.title || '',
      selected_text: info.selectionText,
      note: ''
    }
  });

  await flushQueue();
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.windowId) return;
  await chrome.sidePanel.open({ windowId: tab.windowId });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'summarize-page') {
    (async () => {
      const { apiBase, token } = await readSettings();
      const res = await fetch(`${apiBase}/api/activity/summarize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          text: message.text || '',
          max_sentences: 4
        })
      });
      const data = await res.json();
      sendResponse(data);
    })().catch((err) => sendResponse({ summary: '', error: String(err) }));
    return true;
  }

  if (message.type === 'save-highlight') {
    (async () => {
      const tab = sender.tab;
      await enqueue({
        kind: 'highlight',
        payload: {
          url: tab?.url || message.url || '',
          title: tab?.title || message.title || '',
          selected_text: message.selectedText,
          note: message.note || ''
        }
      });
      await flushQueue();
      sendResponse({ ok: true });
    })().catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  }

  if (message.type === 'get-sync-status') {
    (async () => {
      const { token } = await readSettings();
      const status = (await chrome.storage.local.get([STATUS_KEY]))[STATUS_KEY] || {};
      sendResponse({
        tokenConfigured: Boolean(token),
        ...status
      });
    })();
    return true;
  }
});
