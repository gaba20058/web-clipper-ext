const DEFAULT_SETTINGS = {
  badgeColor: '#1f1f1f',
  maxItems: 50,
  autoMarkRead: true,
};

export async function getSettings() {
  const data = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  return {
    badgeColor: data.badgeColor || DEFAULT_SETTINGS.badgeColor,
    maxItems: Number(data.maxItems) || DEFAULT_SETTINGS.maxItems,
    autoMarkRead: Boolean(data.autoMarkRead),
  };
}

export async function saveSettings(newSettings) {
  const current = await getSettings();
  const updated = {
    badgeColor: newSettings.badgeColor ?? current.badgeColor,
    maxItems: Math.min(500, Math.max(5, Number(newSettings.maxItems) || current.maxItems)),
    autoMarkRead: typeof newSettings.autoMarkRead === 'boolean' ? newSettings.autoMarkRead : current.autoMarkRead,
  };
  await chrome.storage.sync.set(updated);
  return updated;
}

export async function getClips() {
  const { clips = [] } = await chrome.storage.local.get({ clips: [] });
  return Array.isArray(clips) ? clips : [];
}

export async function addClip({ type = 'page', text = '', title = '', url = '' }) {
  const cleanText = String(text || '').trim();
  const cleanTitle = String(title || url || 'Без названия').trim();
  const cleanUrl = String(url || '').trim();

  if (!cleanUrl) {
    return { added: false, reason: 'invalid_url' };
  }

  const clips = await getClips();
  const settings = await getSettings();

  const isDuplicate = clips.some(
    (item) => item.url === cleanUrl && item.text === cleanText && item.type === type
  );

  if (isDuplicate) {
    return { added: false, reason: 'duplicate' };
  }

  const newClip = {
    id: crypto.randomUUID(),
    type,
    text: cleanText,
    title: cleanTitle,
    url: cleanUrl,
    createdAt: new Date().toISOString(),
    read: false,
  };

  const nextClips = [newClip, ...clips].slice(0, settings.maxItems);
  await chrome.storage.local.set({ clips: nextClips });

  return { added: true, clip: newClip };
}

export async function removeClip(id) {
  const clips = await getClips();
  const nextClips = clips.filter((item) => item.id !== id);
  await chrome.storage.local.set({ clips: nextClips });
}

export async function toggleClipRead(id, forceRead = null) {
  const clips = await getClips();
  const nextClips = clips.map((item) => {
    if (item.id !== id) return item;
    const nextState = typeof forceRead === 'boolean' ? forceRead : !item.read;
    return { ...item, read: nextState };
  });
  await chrome.storage.local.set({ clips: nextClips });
}

export async function clearReadClips() {
  const clips = await getClips();
  const nextClips = clips.filter((item) => !item.read);
  await chrome.storage.local.set({ clips: nextClips });
}
