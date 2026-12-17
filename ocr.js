// 使用 Tesseract.js 辨識營養標示圖片，並解析熱量、蛋白質、碳水、脂肪
export async function runNutritionOCR(file, onProgress) {
  if (!window.Tesseract) {
    throw new Error('OCR 引擎尚未載入，請確認網路連線後重試。');
  }

  const worker = await window.Tesseract.createWorker('chi_tra+eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });

  try {
    const { data } = await worker.recognize(file);
    return parseNutritionText(data.text || '');
  } finally {
    await worker.terminate();
  }
}

export function parseNutritionText(rawText) {
  const text = rawText
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/,/g, '.');

  const extractNumber = (patterns) => {
    for (const re of patterns) {
      const m = text.match(re);
      if (m && m[1]) {
        const val = parseFloat(m[1]);
        if (!Number.isNaN(val)) return val;
      }
    }
    return 0;
  };

  const kcal = extractNumber([
    /(?:熱量|能量|卡路里|Calories|Energy)[^\d]{0,12}(\d+(?:\.\d+)?)\s*(?:大卡|kcal|cal)?/i,
    /(\d+(?:\.\d+)?)\s*(?:大卡|kcal)/i,
  ]);

  const protein = extractNumber([
    /(?:蛋白質|Protein)[^\d]{0,12}(\d+(?:\.\d+)?)\s*(?:公克|克|g)?/i,
  ]);

  const carbs = extractNumber([
    /(?:碳水化合物|總碳水|Carbohydrate|Carbs)[^\d]{0,12}(\d+(?:\.\d+)?)\s*(?:公克|克|g)?/i,
  ]);

  const fat = extractNumber([
    /(?:脂肪|總脂肪|Total\s*Fat|Fat)[^\d]{0,12}(\d+(?:\.\d+)?)\s*(?:公克|克|g)?/i,
  ]);

  return {
    kcal: Math.round(kcal),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    rawText: rawText.trim(),
  };
}
