import { DEFAULT_FOODS } from './foods.js';

const KEYS = {
  LOGS: 'qing_shi_logs_v1',
  CUSTOM_FOODS: 'qing_shi_custom_foods_v1',
  FREQ: 'qing_shi_freq_v1',
  SETTINGS: 'qing_shi_settings_v1',
};

export function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayStr(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    return raw ? { goalKcal: 1800, geminiApiKey: '', ...JSON.parse(raw) } : { goalKcal: 1800, geminiApiKey: '' };
  } catch {
    return { goalKcal: 1800, geminiApiKey: '' };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadAllLogs() {
  try {
    const raw = localStorage.getItem(KEYS.LOGS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getLogsForDate(dateStr) {
  const all = loadAllLogs();
  return all[dateStr] || [];
}

export function addLogEntry(dateStr, entry) {
  const all = loadAllLogs();
  if (!all[dateStr]) all[dateStr] = [];
  all[dateStr].push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    ...entry,
    createdAt: Date.now(),
  });
  localStorage.setItem(KEYS.LOGS, JSON.stringify(all));
  bumpFoodFrequency(entry.name);
}

export function removeLogEntry(dateStr, entryId) {
  const all = loadAllLogs();
  if (!all[dateStr]) return;
  all[dateStr] = all[dateStr].filter((item) => item.id !== entryId);
  localStorage.setItem(KEYS.LOGS, JSON.stringify(all));
}

export function copyYesterdayLogs(targetDateStr) {
  const yesterday = getYesterdayStr(targetDateStr);
  const all = loadAllLogs();
  const yLogs = all[yesterday] || [];
  if (yLogs.length === 0) return 0;
  if (!all[targetDateStr]) all[targetDateStr] = [];
  const copied = yLogs.map((item) => ({
    ...item,
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    createdAt: Date.now(),
  }));
  all[targetDateStr].push(...copied);
  localStorage.setItem(KEYS.LOGS, JSON.stringify(all));
  return copied.length;
}

export function loadCustomFoods() {
  try {
    const raw = localStorage.getItem(KEYS.CUSTOM_FOODS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomFood(food) {
  const list = loadCustomFoods();
  const existsIdx = list.findIndex((f) => f.name === food.name);
  if (existsIdx >= 0) {
    list[existsIdx] = { ...list[existsIdx], ...food };
  } else {
    list.unshift({ id: 'c_' + Date.now(), ...food, tags: food.tags || [] });
  }
  localStorage.setItem(KEYS.CUSTOM_FOODS, JSON.stringify(list));
}

export function getAllFoods() {
  const custom = loadCustomFoods();
  const freq = loadFrequency();
  const combined = [...custom, ...DEFAULT_FOODS];
  return combined.sort((a, b) => (freq[b.name] || 0) - (freq[a.name] || 0));
}

function loadFrequency() {
  try {
    const raw = localStorage.getItem(KEYS.FREQ);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function bumpFoodFrequency(name) {
  const freq = loadFrequency();
  freq[name] = (freq[name] || 0) + 1;
  localStorage.setItem(KEYS.FREQ, JSON.stringify(freq));
}

export function exportAllData() {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: loadSettings(),
      logs: loadAllLogs(),
      customFoods: loadCustomFoods(),
      freq: loadFrequency(),
    },
    null,
    2
  );
}

export function importAllData(jsonStr) {
  const data = JSON.parse(jsonStr);
  if (data.settings) localStorage.setItem(KEYS.SETTINGS, JSON.stringify(data.settings));
  if (data.logs) localStorage.setItem(KEYS.LOGS, JSON.stringify(data.logs));
  if (data.customFoods) localStorage.setItem(KEYS.CUSTOM_FOODS, JSON.stringify(data.customFoods));
  if (data.freq) localStorage.setItem(KEYS.FREQ, JSON.stringify(data.freq));
}
