<?php
// Receives the website enquiry form and forwards it to the Google Apps Script web app.
ini_set('display_errors', '0'); // PHP warnings must never corrupt the JSON reply.

const MAX_BODY_BYTES = 16384;

function reply(int $status, array $data): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data);
    exit;
}

function fail(int $status, string $error): void
{
    reply($status, ['ok' => false, 'error' => $error]);
}

function field(array $lead, string $key, int $max = 2000): string
{
    $value = $lead[$key] ?? '';
    return is_scalar($value) ? mb_substr(trim((string) $value), 0, $max, 'UTF-8') : '';
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'Method not allowed.');
}
// Requiring JSON also stops other sites from posting to this endpoint with a plain HTML form.
if (strpos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
    fail(415, 'Expected JSON.');
}

try {
    $configPath = __DIR__ . '/config.local.php';
    $config = is_file($configPath) ? require $configPath : [];
} catch (Throwable $e) {
    error_log('config.local.php could not be loaded on line ' . $e->getLine());
    fail(503, 'The enquiry service configuration could not be loaded.');
}
if (!is_array($config)) {
    $config = [];
}
$scriptUrlValue = $config['google_apps_script_url'] ?? $config['GOOGLE_SCRIPT_URL'] ?? getenv('GOOGLE_SCRIPT_URL');
$secretValue = $config['google_apps_script_secret'] ?? $config['GOOGLE_FORM_SECRET'] ?? getenv('GOOGLE_FORM_SECRET');
$spreadsheetIdValue = $config['google_spreadsheet_id'] ?? getenv('GOOGLE_SPREADSHEET_ID');
$scriptUrl = trim((string) ($scriptUrlValue ?: ''));
$secret = trim((string) ($secretValue ?: ''));
$spreadsheetId = trim((string) ($spreadsheetIdValue ?: ''));
if ($scriptUrl === '' || $secret === '' || $spreadsheetId === '' || !function_exists('curl_init')) {
    fail(503, 'Lead service is not configured. Check config.local.php and the PHP cURL extension.');
}
if (!preg_match('~^https://script\.google\.com/macros/s/[^/?#]+/exec$~', $scriptUrl)) {
    fail(503, 'Google Apps Script URL is invalid.');
}

$body = (string) file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
if (strlen($body) > MAX_BODY_BYTES) {
    fail(413, 'Request too large.');
}
$lead = json_decode($body, true);
if (!is_array($lead)) {
    fail(400, 'Invalid JSON.');
}

// Ignore automated submissions caught by the hidden honeypot field.
if (field($lead, 'website') !== '') {
    fail(400, 'Unable to process this enquiry. Please try again.');
}

$name = field($lead, 'name', 120);
$phone = field($lead, 'phone', 24);
$phoneDigits = preg_replace('/\D/', '', $phone) ?? '';
$email = field($lead, 'email', 254);
$interest = field($lead, 'interest', 80);
$message = field($lead, 'message');
if ($name === '' || !preg_match('/^[0-9+\s().-]{8,20}$/', $phone)
    || strlen($phoneDigits) < 8
    || ($email !== '' && !preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/', $email))
    || $interest === '' || ($lead['consent'] ?? null) !== true) {
    fail(400, 'Required fields or consent are missing.');
}

// Apps Script matches these keys to the Sheet's row 1 headers, so send both letter cases.
$fields = [
    'name' => $name,
    'phone' => $phone,
    'email' => $email,
    'interest' => $interest,
    'message' => $message,
    'Name' => $name,
    'Phone' => $phone,
    'Email' => $email,
    'Interest' => $interest,
    'Message' => $message,
    'Country Code' => field($lead, 'countryCode', 8),
    'Configuration' => field($lead, 'configuration', 120),
    'Consent' => 'Yes',
    'Consent Recorded At' => gmdate('Y-m-d\TH:i:s\Z'),
    'Page URL' => field($lead, 'pageUrl', 1000),
    'Source' => field($lead, 'source', 120) ?: 'Tata Project website',
    'website' => '',
    'secret' => $secret,
    'spreadsheetId' => $spreadsheetId,
];

// Apps Script answers a POST with a 302 to the JSON result; cURL follows it with a GET.
$curl = curl_init($scriptUrl);
curl_setopt_array($curl, [
    CURLOPT_POSTFIELDS => http_build_query($fields, '', '&'),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_MAXREDIRS => 5,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_PROXY => '',
    CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded; charset=utf-8'],
]);
$response = curl_exec($curl);
if ($response === false) {
    error_log('Lead forwarding failed: ' . curl_error($curl));
    fail(502, 'Could not reach the Google Sheets service.');
}

$result = json_decode($response, true);
if (!is_array($result)) {
    error_log('Lead forwarding: non-JSON reply, HTTP ' . curl_getinfo($curl, CURLINFO_RESPONSE_CODE));
    fail(502, 'Google Sheets service returned an invalid response. Check the Apps Script deployment: latest Code.gs, access set to "Anyone".');
}

$saved = ($result['ok'] ?? false) === true
    || ($result['result'] ?? '') === 'success';
if (!$saved) {
    $upstreamError = (string) ($result['error'] ?? '');
    error_log('Lead forwarding rejected: ' . $upstreamError);
    if (stripos($upstreamError, 'Unauthorized') !== false) {
        fail(502, 'The Apps Script secret does not match google_apps_script_secret in config.local.php.');
    }
    if (stripos($upstreamError, 'initialSetup') !== false) {
        fail(502, 'Run initialSetup() from the bound Sheet, then deploy a new Apps Script version.');
    }
    fail(502, 'Google Sheets could not save this enquiry.');
}

reply(200, ['ok' => true]);
