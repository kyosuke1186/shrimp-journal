const SPREADSHEET_ID = '15Lmy1CxmJ8lcHzxhNwmU4Pq0Sf2ksF-5FYPrFc8JtTU';
const SHEET_NAME = '日誌';
const HEADERS = ['記録日', '水温', '足し水', '水換え', 'メモ', '端末保存日時', '同期日時'];
const TIME_ZONE = 'Asia/Tokyo';

function doPost(e) {
  const payload = JSON.parse(e.postData.contents || '{}');
  const entries = Array.isArray(payload.entries) ? payload.entries : [];
  const sheet = getSheet();
  const syncAt = new Date();
  const syncAtText = Utilities.formatDate(syncAt, TIME_ZONE, 'yyyy-MM-dd HH:mm:ss');
  const rows = entries
    .filter((entry) => entry && entry.date)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((entry) => [
      entry.date,
      entry.temperature ?? '',
      entry.topOff ? 'あり' : 'なし',
      entry.waterChange ? 'あり' : 'なし',
      entry.memo || '',
      entry.updatedAt || '',
      syncAtText
    ]);

  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    sheet.getRange(2, 1, lastRow - 1, HEADERS.length).clearContent();
  }

  if (rows.length) {
    sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, count: rows.length }))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);

  const currentHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  const needsHeaders = HEADERS.some((header, index) => currentHeaders[index] !== header);
  if (needsHeaders) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }

  return sheet;
}
