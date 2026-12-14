const SHEET_TAB_NAME = "Sheet1";
const scriptProperties = PropertiesService.getScriptProperties();

/** Run once from the Apps Script project opened through the target spreadsheet. */
function initialSetup() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error("Open Apps Script from the target Google Sheet and run initialSetup() again.");
  }

  scriptProperties.setProperty("SPREADSHEET_ID", spreadsheet.getId());
  return spreadsheet.getUrl();
}

/** Health check for the deployed web app. */
function doGet() {
  return jsonOutput_({ ok: true, message: "Prestige enquiry endpoint is ready." });
}

/** Receives the exact enquiry fields forwarded by submit-enquiry.php. */
function doPost(event) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return jsonOutput_({ result: "error", error: "Could not acquire the sheet lock." });
  }

  try {
    const fields = event && event.parameter ? event.parameter : {};
    const expectedSecret = scriptProperties.getProperty("PRESTIGE_ENQUIRY_SECRET")
      || scriptProperties.getProperty("GOOGLE_FORM_SECRET");
    if (!expectedSecret || fields.secret !== expectedSecret) {
      return jsonOutput_({ result: "error", error: "Unauthorized request." });
    }
    if (String(fields.website || "").trim() !== "") {
      return jsonOutput_({ result: "error", error: "Submission rejected." });
    }

    const spreadsheetId = scriptProperties.getProperty("SPREADSHEET_ID");
    if (!spreadsheetId) {
      return jsonOutput_({ result: "error", error: "Run initialSetup() from the target spreadsheet first." });
    }
    if (fields.spreadsheetId !== spreadsheetId) {
      return jsonOutput_({ result: "error", error: "The configured spreadsheet does not match this Apps Script." });
    }

    // Keep the PHP endpoint's field names intact; accept its lowercase and title-case aliases.
    const name = String(fields.name || fields.Name || "").trim();
    const phone = String(fields.phone || fields.Phone || "").trim();
    const email = String(fields.email || fields.Email || "").trim();
    const interest = String(fields.interest || fields.Interest || "").trim();
    const message = String(fields.message || fields.Message || "");
    if (
      !name || !/^[0-9+\s().-]{8,20}$/.test(phone) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !interest || fields.Consent !== "Yes"
    ) {
      return jsonOutput_({ result: "error", error: "Required fields or consent are missing." });
    }

    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(SHEET_TAB_NAME);
    if (!sheet) {
      return jsonOutput_({ result: "error", error: "The Sheet1 tab was not found in the configured spreadsheet." });
    }

    const lastColumn = sheet.getLastColumn();
    if (lastColumn < 1) {
      return jsonOutput_({ result: "error", error: "Add the enquiry column headers to row 1 of Sheet1." });
    }

    const headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];
    const receivedAt = Utilities.formatDate(new Date(), "Asia/Kolkata", "dd/MM/yyyy HH:mm:ss");
    const valuesByHeader = {
      "received at": receivedAt,
      "timestamp": receivedAt,
      "name": name,
      "country code": String(fields["Country Code"] || ""),
      "phone": phone,
      "phone number": phone,
      "mobile number": phone,
      "email": email,
      "email address": email,
      "interest": interest,
      "interested in": interest,
      "message": message,
      "consent": "Yes",
      "consent recorded at": String(fields["Consent Recorded At"] || receivedAt),
      "source": String(fields.Source || "website"),
      "configuration": String(fields.Configuration || ""),
      "page url": String(fields["Page URL"] || "")
    };

    const rowValues = headers.map((header) => {
      const key = String(header || "").trim().toLowerCase().replace(/\s+/g, " ");
      return Object.prototype.hasOwnProperty.call(valuesByHeader, key)
        ? safeCell_(valuesByHeader[key])
        : "";
    });
    if (rowValues.every((value) => value === "")) {
      return jsonOutput_({ result: "error", error: "No recognized enquiry columns were found in row 1." });
    }

    const rowNumber = sheet.getLastRow() + 1;
    sheet.getRange(rowNumber, 1, 1, rowValues.length).setValues([rowValues]);
    SpreadsheetApp.flush();
    return jsonOutput_({ result: "success", row: rowNumber, spreadsheetId: spreadsheetId, sheetName: SHEET_TAB_NAME });
  } catch (error) {
    console.error(error);
    return jsonOutput_({ result: "error", error: "The enquiry could not be written to the spreadsheet." });
  } finally {
    lock.releaseLock();
  }
}

/** Prevent user-entered values from being interpreted as spreadsheet formulas. */
function safeCell_(value) {
  const text = String(value == null ? "" : value);
  return /^[=+@-]/.test(text) ? "'" + text : text;
}

function jsonOutput_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
