import { getClips, addClip, getSettings } from './utils/storage.js';

let feedbackTimer = null;

async function updateBadge() {
  const [clips, settings] = await Promise.all([getClips(), getSettings()]);
  const unreadCount = clips.filter((c) => !c.read).length;

  let text = '';
  if (unreadCount > 99) {
    text = '99+';
  } else if (unreadCount > 0) {
    text = String(unreadCount);
  }

  await chrome.action.setBadgeBackgroundColor({ color: settings.badgeColor });
  await chrome.action.setBadgeText({ text });
}

async function flashBadge(text, color) {
  if (feedbackTimer) clearTimeout(feedbackTimer);
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  feedbackTimer = setTimeout(() => {
    feedbackTimer = null;
    updateBadge();
  }, 800);
}

function isRestrictedUrl(url) {
  return !url || /^(chrome|edge|about|brave|opera|vivaldi|chrome-extension):\/\//i.test(url);
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'save-selection',
      title: 'Сохранить цитату в Web Clipper',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: 'save-page',
      title: 'Сохранить страницу в Web Clipper',
      contexts: ['page'],
    });
  });
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if ((areaName === 'local' && changes.clips) || (areaName === 'sync' && changes.badgeColor)) {
    if (!feedbackTimer) {
      updateBadge();
    }
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || isRestrictedUrl(tab.url)) return;

  if (info.menuItemId === 'save-selection' && info.selectionText) {
    const res = await addClip({
      type: 'quote',
      text: info.selectionText,
      title: tab.title,
      url: tab.url,
    });
    if (res.added) {
      await flashBadge('OK', '#16a34a');
    } else if (res.reason === 'duplicate') {
      await flashBadge('DUP', '#d97706');
    }
  }

  if (info.menuItemId === 'save-page') {
    const res = await addClip({
      type: 'page',
      text: '',
      title: tab.title,
      url: tab.url,
    });
    if (res.added) {
      await flashBadge('OK', '#16a34a');
    } else if (res.reason === 'duplicate') {
      await flashBadge('DUP', '#d97706');
    }
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'quick-clip') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || isRestrictedUrl(tab.url)) return;

  let selectedText = '';
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection().toString(),
    });
    selectedText = results?.[0]?.result?.trim() || '';
  } catch {
    selectedText = '';
  }

  const res = await addClip({
    type: selectedText ? 'quote' : 'page',
    text: selectedText,
    title: tab.title,
    url: tab.url,
  });

  if (res.added) {
    await flashBadge('OK', '#16a34a');
  } else if (res.reason === 'duplicate') {
    await flashBadge('DUP', '#d97706');
  }
});
