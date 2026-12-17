import { getSettings, saveSettings } from '../utils/storage.js';

const form = document.getElementById('settings-form');
const badgeColorInput = document.getElementById('badge-color');
const maxItemsInput = document.getElementById('max-items');
const autoMarkReadInput = document.getElementById('auto-mark-read');
const savedMsg = document.getElementById('saved-msg');

async function load() {
  const settings = await getSettings();
  badgeColorInput.value = settings.badgeColor;
  maxItemsInput.value = settings.maxItems;
  autoMarkReadInput.checked = settings.autoMarkRead;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  await saveSettings({
    badgeColor: badgeColorInput.value,
    maxItems: Number(maxItemsInput.value),
    autoMarkRead: autoMarkReadInput.checked,
  });
  savedMsg.textContent = 'Настройки сохранены!';
  setTimeout(() => { savedMsg.textContent = ''; }, 2000);
});

load();
