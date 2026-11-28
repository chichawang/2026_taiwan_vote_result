# 2026 九合一選舉｜臺灣三層級開票結果 GIS 地圖

互動式 2026 年中華民國九合一選舉開票結果 GIS 視覺化地圖，同步串接 [中選會 115 年地方公職人員選舉計票資訊查詢網站](https://vote.cec.gov.tw/2026-local/zh-TW/indexM.html)（`TC`、`T1`–`T6`、`TD`、`TV` 共 9,274 頁即時累計開票資料），並整合全臺 **18,248** 處投開票所定位與 **115 年選舉公報 PDF**。

## 三層級開票 GIS 視覺化架構

1. **第一層級｜縣市**：
   - **縣市長**：支援 22 縣市面量圖與 368 鄉鎮市區細分面量切換，依領先政黨色標與得票率濃淡著色。
   - **縣市議員**：支援縣市議會領先席次總覽與各縣市議員選區分佈（含區域 `T1`、平地原住民 `T2`、山地原住民 `T3`）。
2. **第二層級｜鄉鎮市區**：
   - **鄉鎮市區長**：呈現 204 民選鄉鎮市區／山地原住民區開票面量，並可勾選「非民選市區顯示縣市長得票」。
   - **鄉鎮市區民代表**：呈現 204 鄉鎮市區代表席次多數政黨，點選鄉鎮市區可展開村里層級的代表選區（`T4`／`T5`／`T6`）分佈。
3. **第三層級｜村里**：
   - **村里長**：全臺視野以 Canvas 快速繪製 7,781 個村里開票點位，放大或選取縣市後自動載入該縣市村里邊界面量圖（含 106 個新設村里點位補齊）。
4. **投開票所圖層疊加**：可於右上角隨時切換顯示全臺 18,248 所投開票所，點擊任一投開票所即可同時查看交通定位、115 年選舉公報 PDF 與各級對應即時得票。

## 更新即時開票資料

執行下列腳本即可重新向中選會計票網站同步最新開票進度（寫入 `docs/data/results/`）：

```bash
python scripts/fetch-cec-2026-results.py
```

若需重建行政區與村里 TopoJSON 幾何模組（`docs/data/geo/`）：

```bash
python scripts/build-geo-assets.py
```

## 目錄結構（免主機直接開啟 ＋ GitHub Pages 分割版）

網站主程式與分割資料位於 [`docs/`](docs/) 目錄，採用動態 `<script>` 載入分割 JS 資料模組，因此**本機雙擊 `docs/index.html` 即可直接瀏覽（不需啟動網頁伺服器）**，同時已依縣市切割為小型檔案以符合 GitHub 上傳與快速載入需求：

- `docs/index.html`、`docs/style.css`、`docs/app.js`：前端三層級 GIS 地圖應用
- `docs/vendor/`：內嵌 Leaflet 與 `topojson-client` 元件
- `docs/data/index.js`：全臺 22 縣市索引與總覽
- `docs/data/geo/`：縣市、鄉鎮市區、分縣市村里 TopoJSON 與村里中心點模組
- `docs/data/results/`：中選會 2026 開票結果總覽（`summary.js`、`villages-overview.js`）與分縣市村里長開票結果（`villages/{countyCode}.js`）
- `docs/data/stations/{countyCode}.js`：依縣市分割的 22 份投開票所資料
- `docs/data/candidates/{countyCode}.js`：依縣市分割的 22 份候選人名單與選舉公報 PDF 連結

## 功能特色

- **100% 投開票所定位**：整合中選會官方座標、臺灣歷史門牌比對、消防署避難收容處所、ArcGIS 地理編碼與 Google 地圖補遺，全臺 18,248 所全數定位完成。
- **選區候選人與政見公報**：點擊任一投開票所即可依該所服務的行政區、村里與選舉人類型，即時載入對應的所有層級候選人名單、號次、政黨色標與官方 115 年選舉公報 PDF（市長／縣長與縣市議員）。
- **多樣化底圖切換（含國土測繪灰階、彩色與衛星影像）**：
  - `國土測繪 灰階`（`EMAP01`，預設，凸顯開票色塊）
  - `國土測繪 彩色`（`EMAP`）
  - `國土衛星混合`（`PHOTO_MIX`）
  - `國土衛星影像`（`PHOTO2`）
  - `簡潔彩色`（Carto Voyager）
  - `OpenStreetMap`
- **行政區邊界圖層（可複選疊加）**：支援內政部國土測繪中心 `縣市界`（`CITY`，預設開啟）、`鄉鎮區界`（`TOWN`）、`村里界`（`Village`）透明圖層，於左下角「圖層」內自由切換。

## 上傳至 GitHub 並啟用 GitHub Pages 自動同步

本專案已內建 [`.github/workflows/sync-cec-results.yml`](.github/workflows/sync-cec-results.yml)，推送至 GitHub 後即可**每 5 分鐘自動向中選會抓取最新開票資料並更新網站**，網頁端於線上的 `http/https` 環境預設每 60 秒自動重載（無需手動 F5），亦可按右上角「`↻ 更新`」手動檢查：

1. 將此專案推送至 GitHub Repository：
   ```bash
   git init
   git add .
   git commit -m "Add 2026 Taiwan 3-tier election GIS map with auto-sync"
   git branch -M main
   git remote add origin <你的 GitHub Repository URL>
   git push -u origin main
   ```
2. **啟用 GitHub Pages**：
   - 前往 Repository 的 **Settings → Pages**。
   - **Source** 選擇 **Deploy from a branch**，Branch 選 `main`、資料夾選 **`/docs`**，按下 **Save**。
3. **確認 GitHub Actions 寫入權限（讓自動更新可以 push 資料）**：
   - 前往 **Settings → Actions → General**，在 **Workflow permissions** 選擇 **Read and write permissions**，按下 **Save**。
4. **如何手動觸發或停止自動同步**：
   - **手動立即同步**：前往 GitHub Repository 的 **Actions** → 點選 **Sync 2026 CEC Election Results** → 按右上角 **Run workflow**（1 分鐘內抓取並推回 `docs/data/results/`，GitHub Pages 隨後自動部署）。
   - **自動跳過無異動**：中選會全數開票完成後，`--skip-if-unchanged` 會自動比對 `dataHash` 並跳過寫入，不會產生多餘 commit；若欲完全停止排程，可於 **Actions → Sync 2026 CEC Election Results → `...` → Disable workflow** 關閉。

## 本機直接瀏覽方式

不需要啟動任何代理或網頁伺服器，**直接雙擊開啟 `docs/index.html`**（`file://`）即可使用完整清單、篩選、候選人名單與國土測繪彩色地圖（底圖圖磚與外部公報連結需網際網路連線）。

## 資料來源

- 投開票所與候選人資料：[中央選舉委員會 2026 選舉專區](https://info.cec.gov.tw/vote2026/)
- 選舉公報 PDF：[中央選舉委員會選舉公報](https://bulletin.cec.gov.tw/)
- 臺灣通用電子地圖與正射影像：[內政部國土測繪中心 WMTS](https://maps.nlsc.gov.tw/)
