import {
  getTodayStr,
  loadSettings,
  saveSettings,
  getLogsForDate,
  addLogEntry,
  removeLogEntry,
  copyYesterdayLogs,
  getAllFoods,
  saveCustomFood,
  exportAllData,
  importAllData,
} from './storage.js';
import { recognizeFoodWithGemini } from './vision.js';

const MEAL_LABELS = {
  breakfast: { label: '早餐', icon: '🌅' },
  lunch: { label: '午餐', icon: '☀️' },
  dinner: { label: '晚餐', icon: '🌙' },
  snack: { label: '點心', icon: '🍪' },
};

let currentDate = getTodayStr();
let currentMeal = guessDefaultMeal();
let searchQuery = '';

function guessDefaultMeal() {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 14) return 'lunch';
  if (h < 20) return 'dinner';
  return 'snack';
}

// DOM Elements
const datePicker = document.getElementById('date-picker');
const dateLabel = document.getElementById('current-date-label');
const totalKcalEl = document.getElementById('total-kcal');
const goalKcalEl = document.getElementById('goal-kcal');
const remainingKcalEl = document.getElementById('remaining-kcal');
const progressEl = document.getElementById('kcal-progress');
const totalProteinEl = document.getElementById('total-protein');
const totalCarbsEl = document.getElementById('total-carbs');
const totalFatEl = document.getElementById('total-fat');
const foodSearchInput = document.getElementById('food-search');
const suggestionsBox = document.getElementById('suggestions-box');
const mealLogContainer = document.getElementById('meal-log-container');
const ocrFileInput = document.getElementById('ocr-file-input');
const ocrStatus = document.getElementById('ocr-status');
const ocrStatusText = document.getElementById('ocr-status-text');
const ocrProgressPct = document.getElementById('ocr-progress-pct');
const ocrProgressBar = document.getElementById('ocr-progress-bar');

// Modals
const modalFood = document.getElementById('modal-food');
const modalSettings = document.getElementById('modal-settings');

function init() {
  datePicker.value = currentDate;
  updateMealTabsUI();
  renderAll();
  bindEvents();
  registerSW();
}

function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function bindEvents() {
  datePicker.addEventListener('change', (e) => {
    currentDate = e.target.value || getTodayStr();
    renderAll();
  });

  document.querySelectorAll('.meal-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentMeal = btn.dataset.meal;
      updateMealTabsUI();
    });
  });

  foodSearchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.trim();
    renderSuggestions();
  });

  document.getElementById('btn-copy-yesterday').addEventListener('click', () => {
    const count = copyYesterdayLogs(currentDate);
    if (count === 0) {
      alert('昨天沒有紀錄可以複製喔！');
    } else {
      renderAll();
    }
  });

  // AI 拍照認餐點
  ocrFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const settings = loadSettings();
    ocrStatus.classList.remove('hidden');
    ocrStatusText.textContent = 'AI 正在辨識餐點與估算熱量...';
    ocrProgressPct.textContent = '處理中';
    ocrProgressBar.style.width = '75%';

    try {
      const result = await recognizeFoodWithGemini(file, settings.geminiApiKey);
      ocrStatus.classList.add('hidden');
      openFoodModal({
        title: 'AI 辨識結果（請確認）',
        name: result.name,
        kcal: result.kcal,
        protein: result.protein,
        carbs: result.carbs,
        fat: result.fat,
      });
    } catch (err) {
      ocrStatus.classList.add('hidden');
      alert(err.message || 'AI 辨識失敗，請確認 API Key 或網路連線。');
    } finally {
      ocrFileInput.value = '';
    }
  });

  // Custom Food Modal
  document.getElementById('btn-custom-add').addEventListener('click', () => {
    openFoodModal({ title: '自訂食物', name: searchQuery });
  });
  document.getElementById('btn-close-food-modal').addEventListener('click', () => {
    modalFood.classList.add('hidden');
    modalFood.classList.remove('flex');
  });
  document.getElementById('btn-save-food').addEventListener('click', handleSaveFoodModal);

  // Settings Modal
  document.getElementById('btn-settings').addEventListener('click', () => {
    const settings = loadSettings();
    document.getElementById('input-goal-kcal').value = settings.goalKcal;
    document.getElementById('input-gemini-key').value = settings.geminiApiKey || '';
    modalSettings.classList.remove('hidden');
    modalSettings.classList.add('flex');
  });
  document.getElementById('btn-close-settings').addEventListener('click', () => {
    modalSettings.classList.add('hidden');
    modalSettings.classList.remove('flex');
  });
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    const goalKcal = Math.max(500, parseInt(document.getElementById('input-goal-kcal').value, 10) || 1800);
    const geminiApiKey = document.getElementById('input-gemini-key').value.trim();
    saveSettings({ goalKcal, geminiApiKey });
    modalSettings.classList.add('hidden');
    modalSettings.classList.remove('flex');
    renderAll();
  });

  // Export / Import
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([exportAllData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qingshiji-backup-${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importAllData(text);
      alert('備份還原成功！');
      renderAll();
    } catch {
      alert('匯入失敗，請確認檔案格式是否正確。');
    }
  });
}

function updateMealTabsUI() {
  document.querySelectorAll('.meal-tab').forEach((btn) => {
    if (btn.dataset.meal === currentMeal) {
      btn.className = 'meal-tab py-1.5 text-xs font-semibold rounded-lg transition bg-emerald-500 text-slate-950';
    } else {
      btn.className = 'meal-tab py-1.5 text-xs font-medium rounded-lg transition text-slate-400 hover:text-white';
    }
  });
}

function openFoodModal({ title = '新增食物', name = '', kcal = '', protein = '', carbs = '', fat = '', rawText = '' }) {
  document.getElementById('modal-food-title').textContent = title;
  document.getElementById('input-food-name').value = name;
  document.getElementById('input-food-kcal').value = kcal;
  document.getElementById('input-food-protein').value = protein;
  document.getElementById('input-food-carbs').value = carbs;
  document.getElementById('input-food-fat').value = fat;
  document.getElementById('input-food-portion').value = '1';
  const rawBox = document.getElementById('ocr-raw-box');
  const rawEl = document.getElementById('ocr-raw-text');
  if (rawText) {
    rawEl.textContent = rawText;
    rawBox.classList.remove('hidden');
  } else {
    rawBox.classList.add('hidden');
  }
  modalFood.classList.remove('hidden');
  modalFood.classList.add('flex');
}

function handleSaveFoodModal() {
  const name = document.getElementById('input-food-name').value.trim();
  const baseKcal = parseFloat(document.getElementById('input-food-kcal').value) || 0;
  const portion = parseFloat(document.getElementById('input-food-portion').value) || 1;
  const baseProtein = parseFloat(document.getElementById('input-food-protein').value) || 0;
  const baseCarbs = parseFloat(document.getElementById('input-food-carbs').value) || 0;
  const baseFat = parseFloat(document.getElementById('input-food-fat').value) || 0;
  const saveToDb = document.getElementById('input-save-to-db').checked;

  if (!name) {
    alert('請輸入食物名稱');
    return;
  }

  const entry = {
    meal: currentMeal,
    name: portion === 1 ? name : `${name} ×${portion}`,
    kcal: Math.round(baseKcal * portion),
    protein: Math.round(baseProtein * portion * 10) / 10,
    carbs: Math.round(baseCarbs * portion * 10) / 10,
    fat: Math.round(baseFat * portion * 10) / 10,
  };

  addLogEntry(currentDate, entry);

  if (saveToDb) {
    saveCustomFood({
      name,
      kcal: Math.round(baseKcal),
      protein: baseProtein,
      carbs: baseCarbs,
      fat: baseFat,
    });
  }

  modalFood.classList.add('hidden');
  modalFood.classList.remove('flex');
  foodSearchInput.value = '';
  searchQuery = '';
  renderAll();
}

function renderAll() {
  dateLabel.textContent = currentDate === getTodayStr() ? '今天 · 本機離線儲存' : `${currentDate} · 歷史紀錄`;
  renderSummary();
  renderSuggestions();
  renderMealLogs();
}

function renderSummary() {
  const settings = loadSettings();
  const logs = getLogsForDate(currentDate);
  const totals = logs.reduce(
    (acc, item) => {
      acc.kcal += item.kcal || 0;
      acc.protein += item.protein || 0;
      acc.carbs += item.carbs || 0;
      acc.fat += item.fat || 0;
      return acc;
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const remaining = settings.goalKcal - totals.kcal;
  const pct = Math.min(100, Math.round((totals.kcal / settings.goalKcal) * 100));

  totalKcalEl.textContent = Math.round(totals.kcal);
  goalKcalEl.textContent = settings.goalKcal;
  remainingKcalEl.textContent = `${remaining} kcal`;
  remainingKcalEl.className = `text-lg font-bold tabular-nums ${remaining >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
  progressEl.style.width = `${pct}%`;
  progressEl.className = `h-full rounded-full transition-all duration-300 ${
    remaining >= 0 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-rose-500 to-orange-400'
  }`;

  totalProteinEl.textContent = `${Math.round(totals.protein)}g`;
  totalCarbsEl.textContent = `${Math.round(totals.carbs)}g`;
  totalFatEl.textContent = `${Math.round(totals.fat)}g`;
}

function renderSuggestions() {
  const allFoods = getAllFoods();
  const q = searchQuery.toLowerCase();
  const matched = q
    ? allFoods.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.tags && f.tags.some((t) => t.toLowerCase().includes(q)))
      )
    : allFoods.slice(0, 6);

  if (matched.length === 0) {
    suggestionsBox.innerHTML = `<div class="text-xs text-slate-500 py-2 text-center">找不到「${searchQuery}」，可點擊右上角「+ 自訂」新增</div>`;
    return;
  }

  suggestionsBox.innerHTML = matched
    .slice(0, 8)
    .map(
      (f) => `
      <div class="flex items-center justify-between bg-slate-900/75 hover:bg-slate-800/90 border border-slate-800 rounded-xl px-3 py-2 transition">
        <div class="min-w-0 pr-2">
          <div class="text-xs font-medium text-slate-100 truncate">${f.name}</div>
          <div class="text-[11px] text-slate-400">${f.kcal} kcal · 蛋${f.protein}g 碳${f.carbs}g 脂${f.fat}g</div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button data-quick-add="${f.id}" data-mult="0.5" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300">半份</button>
          <button data-quick-add="${f.id}" data-mult="1" class="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-[11px] font-semibold text-emerald-300 border border-emerald-500/30">+1</button>
        </div>
      </div>
    `
    )
    .join('');

  suggestionsBox.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const food = allFoods.find((x) => x.id === btn.dataset.quickAdd);
      if (!food) return;
      const mult = parseFloat(btn.dataset.mult) || 1;
      addLogEntry(currentDate, {
        meal: currentMeal,
        name: mult === 1 ? food.name : `${food.name} ×${mult}`,
        kcal: Math.round(food.kcal * mult),
        protein: Math.round(food.protein * mult * 10) / 10,
        carbs: Math.round(food.carbs * mult * 10) / 10,
        fat: Math.round(food.fat * mult * 10) / 10,
      });
      renderAll();
    });
  });
}

function renderMealLogs() {
  const logs = getLogsForDate(currentDate);
  const mealOrder = ['breakfast', 'lunch', 'dinner', 'snack'];

  mealLogContainer.innerHTML = mealOrder
    .map((mealKey) => {
      const items = logs.filter((l) => l.meal === mealKey);
      const mealKcal = items.reduce((s, i) => s + (i.kcal || 0), 0);
      const meta = MEAL_LABELS[mealKey];

      return `
        <div class="glass rounded-2xl p-3.5 space-y-2">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5 text-sm font-semibold text-slate-200">
              <span>${meta.icon}</span>
              <span>${meta.label}</span>
            </div>
            <span class="text-xs font-semibold text-slate-400 tabular-nums">${Math.round(mealKcal)} kcal</span>
          </div>
          ${
            items.length === 0
              ? `<div class="text-xs text-slate-500 py-1">尚未記錄</div>`
              : `<div class="space-y-1.5">
                  ${items
                    .map(
                      (item) => `
                    <div class="flex items-center justify-between bg-slate-900/60 rounded-xl px-3 py-2">
                      <div class="min-w-0 pr-2">
                        <div class="text-xs font-medium text-slate-100 truncate">${item.name}</div>
                        <div class="text-[11px] text-slate-400">${item.kcal} kcal · 蛋${item.protein}g 碳${item.carbs}g 脂${item.fat}g</div>
                      </div>
                      <button data-del-id="${item.id}" class="text-slate-500 hover:text-rose-400 text-xs px-1.5 py-1">✕</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
        </div>
      `;
    })
    .join('');

  mealLogContainer.querySelectorAll('[data-del-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeLogEntry(currentDate, btn.dataset.delId);
      renderAll();
    });
  });
}

init();
