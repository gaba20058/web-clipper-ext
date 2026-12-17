import { getClips, addClip, removeClip, toggleClipRead, clearReadClips, getSettings } from '../utils/storage.js';

const saveTabBtn = document.getElementById('save-tab-btn');
const statusMsg = document.getElementById('status-msg');
const searchInput = document.getElementById('search-input');
const filterSelect = document.getElementById('filter-select');
const clipsList = document.getElementById('clips-list');
const clearReadBtn = document.getElementById('clear-read-btn');
const exportBtn = document.getElementById('export-btn');
const optionsLink = document.getElementById('options-link');

let allClips = [];

function showStatus(text, isError = false) {
  statusMsg.textContent = text;
  statusMsg.className = 'status ' + (isError ? 'error' : 'info');
  setTimeout(() => { statusMsg.className = 'status hidden'; }, 2500);
}

function getHostname(url) {
  try { return new URL(url).hostname; } catch { return url; }
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

function renderClips() {
  const query = searchInput.value.trim().toLowerCase();
  const filter = filterSelect.value;

  const filtered = allClips.filter((clip) => {
    if (filter === 'unread' && clip.read) return false;
    if (filter === 'quotes' && clip.type !== 'quote') return false;
    if (query && !`${clip.title} ${clip.text} ${clip.url}`.toLowerCase().includes(query)) return false;
    return true;
  });

  clipsList.innerHTML = '';
  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'Записей не найдено';
    clipsList.appendChild(empty);
    return;
  }

  filtered.forEach((clip) => {
    const card = document.createElement('article');
    card.className = 'clip-card' + (clip.read ? ' read' : '');
    card.dataset.id = clip.id;

    const meta = document.createElement('div');
    meta.className = 'clip-meta';
    const badge = document.createElement('span');
    badge.className = 'badge ' + clip.type;
    badge.textContent = clip.type === 'quote' ? 'Цитата' : 'Страница';
    const infoSpan = document.createElement('span');
    infoSpan.textContent = `${getHostname(clip.url)} • ${formatDate(clip.createdAt)}`;
    meta.append(badge, infoSpan);

    const content = document.createElement('div');
    content.className = 'clip-content';
    if (clip.type === 'quote' && clip.text) {
      const q = document.createElement('div');
      q.className = 'clip-quote';
      q.textContent = clip.text;
      content.appendChild(q);
    }
    const link = document.createElement('a');
    link.className = 'clip-link';
    link.href = clip.url;
    link.textContent = clip.title || clip.url;
    link.dataset.action = 'open';
    content.appendChild(link);

    const actions = document.createElement('div');
    actions.className = 'clip-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.dataset.action = 'toggle-read';
    toggleBtn.textContent = clip.read ? 'Не прочитано' : 'Прочитано';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.dataset.action = 'copy';
    copyBtn.textContent = 'Копировать';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.dataset.action = 'delete';
    delBtn.textContent = 'Удалить';

    actions.append(toggleBtn, copyBtn, delBtn);
    card.append(meta, content, actions);
    clipsList.appendChild(card);
  });
}

async function refresh() {
  allClips = await getClips();
  renderClips();
}

saveTabBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || /^(chrome|edge|about|brave|chrome-extension):\/\//i.test(tab.url)) {
    showStatus('Системные страницы сохранять нельзя', true);
    return;
  }
  const res = await addClip({ type: 'page', text: '', title: tab.title, url: tab.url });
  if (res.added) {
    showStatus('Вкладка сохранена');
    await refresh();
  } else {
    showStatus('Эта вкладка уже сохранена', true);
  }
});

clipsList.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  const id = target.closest('.clip-card')?.dataset.id;
  const clip = allClips.find((c) => c.id === id);
  if (!clip) return;

  const action = target.dataset.action;
  if (action === 'open') {
    e.preventDefault();
    const settings = await getSettings();
    if (settings.autoMarkRead && !clip.read) await toggleClipRead(clip.id, true);
    await chrome.tabs.create({ url: clip.url });
  }
  if (action === 'toggle-read') {
    await toggleClipRead(clip.id);
    await refresh();
  }
  if (action === 'copy') {
    const payload = clip.type === 'quote' && clip.text ? `"${clip.text}" — ${clip.url}` : clip.url;
    await navigator.clipboard.writeText(payload);
    showStatus('Скопировано');
  }
  if (action === 'delete') {
    await removeClip(clip.id);
    await refresh();
  }
});

clearReadBtn.addEventListener('click', async () => {
  await clearReadClips();
  showStatus('Прочитанные удалены');
  await refresh();
});

exportBtn.addEventListener('click', async () => {
  const clips = await getClips();
  const blob = new Blob([JSON.stringify(clips, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'web-clipper-export.json';
  a.click();
  URL.revokeObjectURL(url);
});

optionsLink.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

searchInput.addEventListener('input', renderClips);
filterSelect.addEventListener('change', renderClips);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.clips) {
    allClips = changes.clips.newValue || new Array();
    renderClips();
  }
});

refresh();
