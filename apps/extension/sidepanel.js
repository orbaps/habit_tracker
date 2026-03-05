async function fetchData() {
  const data = await chrome.storage.sync.get(['forgeApiBase', 'forgeToken']);
  const base = data.forgeApiBase || 'http://localhost:8000';
  const token = data.forgeToken || '';
  if (!token) return { summary: null, highlights: [] };

  const headers = { Authorization: `Bearer ${token}` };

  const [summaryRes, highlightsRes] = await Promise.all([
    fetch(`${base}/api/activity/summary`, { headers }).then((r) => r.json()),
    fetch(`${base}/api/activity/highlights`, { headers }).then((r) => r.json())
  ]);

  return { summary: summaryRes, highlights: highlightsRes };
}

function renderDomains(summary) {
  const node = document.getElementById('domains');
  node.innerHTML = '';
  if (!summary?.top_domains?.length) {
    node.innerHTML = '<li>No time data yet.</li>';
    return;
  }

  summary.top_domains.forEach((item) => {
    const li = document.createElement('li');
    li.textContent = `${item.domain}: ${Math.round(item.seconds / 60)}m`;
    node.appendChild(li);
  });
}

function renderHighlights(highlights) {
  const filterText = (document.getElementById('highlightFilter').value || '').toLowerCase();
  const node = document.getElementById('highlights');
  node.innerHTML = '';
  if (!highlights?.length) {
    node.innerHTML = '<li>No highlights yet.</li>';
    return;
  }

  highlights
    .filter((item) => {
      if (!filterText) return true;
      return `${item.title || ''} ${item.selected_text || ''} ${item.url || ''}`.toLowerCase().includes(filterText);
    })
    .slice(0, 40)
    .forEach((item) => {
      const li = document.createElement('li');
      li.innerHTML = `<strong>${item.title || 'Untitled'}</strong><br>${item.selected_text.slice(0, 160)}`;
      node.appendChild(li);
    });
}

let state = { summary: null, highlights: [] };

async function refresh() {
  state = await fetchData();
  renderDomains(state.summary);
  renderHighlights(state.highlights);
}

document.getElementById('refresh').addEventListener('click', refresh);
document.getElementById('highlightFilter').addEventListener('input', () => renderHighlights(state.highlights));

refresh();
