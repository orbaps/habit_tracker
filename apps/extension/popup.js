async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function restoreConfig() {
  const data = await chrome.storage.sync.get(['forgeApiBase', 'forgeToken']);
  document.getElementById('apiBase').value = data.forgeApiBase || 'http://localhost:8000';
  document.getElementById('token').value = data.forgeToken || '';
}

async function saveConfig() {
  await chrome.storage.sync.set({
    forgeApiBase: document.getElementById('apiBase').value,
    forgeToken: document.getElementById('token').value.trim()
  });
  await refreshSyncStatus();
}

async function summarizeCurrentPage() {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  const extracted = await chrome.tabs.sendMessage(tab.id, { type: 'extract-page' });
  const result = await chrome.runtime.sendMessage({ type: 'summarize-page', text: extracted.text });
  document.getElementById('summary').textContent = result.summary || result.error || 'No summary generated.';
}

async function saveHighlight() {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  const payload = await chrome.tabs.sendMessage(tab.id, { type: 'get-selection' });
  if (!payload.selectedText) {
    document.getElementById('highlightStatus').textContent = 'No selected text found.';
    return;
  }
  const res = await chrome.runtime.sendMessage({
    type: 'save-highlight',
    selectedText: payload.selectedText,
    title: payload.title,
    url: payload.url
  });
  document.getElementById('highlightStatus').textContent = res.ok ? 'Saved highlight.' : `Failed: ${res.error}`;
  await refreshSyncStatus();
}

async function openPanel() {
  const tab = await getActiveTab();
  if (tab?.windowId) {
    await chrome.sidePanel.open({ windowId: tab.windowId });
  }
}

async function refreshSyncStatus() {
  const status = await chrome.runtime.sendMessage({ type: 'get-sync-status' });
  const lines = [
    `Token configured: ${status.tokenConfigured ? 'Yes' : 'No'}`,
    `Pending queue: ${status.pendingQueue || 0}`,
    `Last updated: ${status.lastUpdatedAt || 'N/A'}`,
    `Last error: ${status.lastError || 'None'}`
  ];
  document.getElementById('syncStatus').textContent = lines.join('\n');
}

document.getElementById('saveConfig').addEventListener('click', saveConfig);
document.getElementById('summarize').addEventListener('click', summarizeCurrentPage);
document.getElementById('saveHighlight').addEventListener('click', saveHighlight);
document.getElementById('openPanel').addEventListener('click', openPanel);
document.getElementById('refreshStatus').addEventListener('click', refreshSyncStatus);

restoreConfig();
refreshSyncStatus();
