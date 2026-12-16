# Google Sheets enquiry integration

The flow is **website form → `submit-enquiry.php` → Apps Script web app → Google Sheet**. The browser never receives the shared secret. PHP validates the enquiry and reports success only after Apps Script confirms the destination spreadsheet, tab, and written row.

## Configure the Google Sheet

1. Create a spreadsheet in Drive and keep its worksheet tab named `Sheet1`.
2. Add these headings to row 1 to match the fields sent by `submit-enquiry.php` (the receiver also recognizes `Timestamp` and `Mobile Number` as alternatives):

   `Received At` | `Name` | `Phone` | `Email` | `Interest` | `Message` | `Consent` | `Consent Recorded At` | `Source` | `Page URL`

3. Open **Extensions → Apps Script** from that spreadsheet. Replace the editor contents with [`google-apps-script.gs`](google-apps-script.gs) and save.
4. Run `initialSetup()` once and approve access. It stores the active spreadsheet ID in Apps Script properties as `SPREADSHEET_ID`.
5. In **Project Settings → Script Properties**, add `PRESTIGE_ENQUIRY_SECRET`. Use the exact value already set as `google_apps_script_secret` in `config.local.php`. This is a private PHP-to-Apps-Script key for the custom website form; it is not a Google Forms setting. The script still accepts the older `GOOGLE_FORM_SECRET` property as a fallback.
6. Deploy as a **Web app**, choose **Execute as: Me** and **Who has access: Anyone**, authorize, then copy the `/exec` URL. After later code changes, deploy a new version.

## Configure PHP

Copy `config.local.php.example` to `config.local.php`, then replace its placeholders with your values. The example file is safe to commit; `config.local.php` is ignored by Git. You can also set the matching server environment variables:

```php
return [
    'google_spreadsheet_id' => 'YOUR_SPREADSHEET_ID',
    'google_apps_script_url' => 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec',
    'google_apps_script_secret' => 'THE_SAME_PRIVATE_SECRET',
];
```

The spreadsheet ID is the part of its URL between `/d/` and `/edit`. Keep `config.local.php` private and do not commit it. PHP needs the cURL extension enabled. Use a long, random `google_apps_script_secret` that is separate from the spreadsheet ID, and set the same value as `PRESTIGE_ENQUIRY_SECRET` in Apps Script Script Properties. Rotate both values together during a maintenance window.

## Confirm the connection

Open the site through Apache, not as a `file://` page, submit an enquiry, and check that a new row appears in `Sheet1`. A success popup appears only after Apps Script confirms the write. If configuration, access, or a recognized sheet header is missing, the form reports an error instead of showing false success.

For production, copy the site files to an HTTPS-enabled Apache host with PHP 8+, cURL, and `mbstring`; provision `config.local.php` on the server (it is intentionally ignored by Git) or set `GOOGLE_SPREADSHEET_ID`, `GOOGLE_SCRIPT_URL`, and `GOOGLE_FORM_SECRET` as server environment variables. Make sure the host allows the included `.htaccess` rules. Deploy the latest `google-apps-script.gs` as a new Apps Script web-app version after changing it, and verify a test enquiry appears in the intended sheet before directing visitors to the production site. Do not deploy the development `.git` directory or local configuration.

To troubleshoot, open the Apps Script **Executions** page. Confirm `initialSetup()` completed, `PRESTIGE_ENQUIRY_SECRET` matches `google_apps_script_secret` in `config.local.php`, deployment access is **Anyone**, and the deployed version contains the latest code. The Apps Script must be bound to the intended sheet, and the `SPREADSHEET_ID` saved by `initialSetup()` must match the ID in `config.local.php`. Visiting the `/exec` URL should show **“Prestige enquiry endpoint is ready.”**; a different message means the deployed version is stale.
