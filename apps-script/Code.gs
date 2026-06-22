const SPREADSHEET_ID = '15Lmy1CxmJ8lcHzxhNwmU4Pq0Sf2ksF-5FYPrFc8JtTU';
const SHEET_NAME = '日誌';
const HEADERS = ['記録日', '水温', '足し水', '水換え', 'メモ', '端末保存日時', '同期日時'];

function doPost(e) {
  const payload = JSON.parse(e.postData.contents || '{}');
  const entries = Array.isArray(payload.entries) ? payload.entries : [];
  const sheet = getSheet();
  const syncAt = new Date();

  entries.forEach((entry) => upsertEntry(sheet, entry, syncAt));

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, count: entries.length }))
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

function upsertEntry(sheet, entry, syncAt) {
  if (!entry || !entry.date) return;

  const row = [
    entry.date,
    entry.temperature ?? '',
    entry.topOff ? 'あり' : 'なし',
    entry.waterChange ? 'あり' : 'なし',
    entry.memo || '',
    entry.updatedAt || '',
    syncAt
  ];

  const lastRow = sheet.getLastRow();
  let targetRow = lastRow + 1;

  if (lastRow >= 2) {
    const dates = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
    const index = dates.findIndex((value) => String(value).slice(0, 10) === entry.date);
    if (index >= 0) targetRow = index + 2;
  }

  sheet.getRange(targetRow, 1, 1, row.length).setValues([row]);
}
