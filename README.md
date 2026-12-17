# 🥗 輕食記 — 個人三餐熱量紀錄 App

純前端、免資料庫、支援離線使用的三餐飲食熱量記錄工具，專為 **GitHub Pages 公開網頁** 與 **iPhone 14（PWA / Capacitor `.ipa`）** 設計。

## 主要功能
- **⚡ 一鍵接關聯字**：輸入關鍵字（如 `雞胸`、`拿鐵`、`便當`）即時聯想食物，並依使用頻率自動排序，支援「半份 / +1」一鍵加入。
- **📷 營養標示 OCR**：使用 `Tesseract.js` 辨識包裝背面的營養標示照片，自動抓取熱量、蛋白質、碳水化合物與脂肪。
- **📋 一鍵複製昨日餐點**：快速帶入昨天的三餐紀錄。
- **💾 純本機儲存 + JSON 備份**：所有資料皆儲存在手機本機 `LocalStorage`，支援匯出與匯入 `.json` 備份檔。

## 部署到 GitHub Pages
1. 將本資料夾上傳到你的 GitHub 公開儲存庫（Repository）。
2. 前往 **Settings → Pages → Source**，選擇 `main` 分支的 `/ (root)`，儲存後即可透過 `https://<你的帳號>.github.io/<repo名稱>/` 在 iPhone Safari 開啟並「加入主畫面」。

## 打包成 iPhone 14 `.ipa`
本專案為純靜態網頁，若要打包為原生 `.ipa`（透過 AltStore / Sideloadly 安裝）：
1. 在有 Node.js 與 Xcode（或 GitHub Actions `macos-latest`）的環境執行：
   ```bash
   npm init -y
   npm install @capacitor/core @capacitor/cli @capacitor/ios
   npx cap init "輕食記" "com.personal.qingshiji" --web-dir .
   npx cap add ios
   npx cap sync
   ```
2. 使用 `xcodebuild` 匯出 `.ipa` 即可。
