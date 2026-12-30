<?php
/* Voyni contact form handler (the form in contact.html posts here).
   Steps: 1) only accept POST  2) clean and check every field
          3) save the message to data/messages.csv  4) show a thank-you or error page */
declare(strict_types=1);
header('Content-Type: text/html; charset=utf-8');

/* turns text into something safe to print in HTML */
function clean(string $value): string {
    return trim(htmlspecialchars(strip_tags($value), ENT_QUOTES, 'UTF-8'));
}
/* text length that works even on servers without the optional mbstring extension */
function len(string $value): int {
    return function_exists('mb_strlen') ? mb_strlen($value) : strlen($value);
}
/* stops spreadsheet programs treating a value as a formula */
function csvSafe(string $value): string {
    return preg_match('/^[=+\-@]/', $value) ? "'" . $value : $value;
}
function show(string $title, string $html, int $status = 200): void {
    http_response_code($status);
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
       . '<meta name="viewport" content="width=device-width, initial-scale=1">'
       . '<title>' . $title . ' | Voyni</title><link rel="stylesheet" href="CSS/site.css"></head>'
       . '<body><main class="narrow"><header class="page-head"><h1>' . $title . '</h1></header>'
       . $html . '<p><a class="btn" href="index.html">Back to Voyni</a></p></main></body></html>';
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    show('Please use the form', '<p class="notice error">This page only receives messages from the <a href="contact.html">contact form</a>.</p>', 405);
}

/* spam trap: real people never fill the hidden "website" field */
if (trim($_POST['website'] ?? '') !== '') {
    show('Thank you', '<p class="notice">Your message has been received.</p>');
}

$name    = clean((string)($_POST['name'] ?? ''));
$email   = trim((string)($_POST['email'] ?? ''));
$who     = (string)($_POST['who'] ?? '');
$trips   = (string)($_POST['trips'] ?? '');
$message = clean((string)($_POST['message'] ?? ''));
$consent = ($_POST['consent'] ?? '') === 'yes';
$topics  = array_map('clean', array_map('strval', (array)($_POST['topics'] ?? [])));

$allowedWho   = ['first-time', 'experienced', 'family', 'other'];
$allowedTrips = ['none', '1-3', '4+'];
$allowedTopic = ['safety', 'budget', 'memories', 'bug'];

$errors = [];
if ($name === '' || len($name) > 60)                        { $errors[] = 'Please enter your name (up to 60 characters).'; }
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) { $errors[] = 'Please enter a valid email address.'; }
if (!in_array($who, $allowedWho, true))                            { $errors[] = 'Please choose who you are.'; }
if (!in_array($trips, $allowedTrips, true))                        { $errors[] = 'Please choose how many solo trips you have taken.'; }
if (len($message) < 10 || len($message) > 1000)        { $errors[] = 'Your message must be between 10 and 1000 characters.'; }
if (!$consent)                                                     { $errors[] = 'Please tick the box so we can store your message.'; }
$topics = array_values(array_intersect($topics, $allowedTopic));

if ($errors) {
    $list = '<ul>' . implode('', array_map(fn($e) => '<li>' . htmlspecialchars($e, ENT_QUOTES, 'UTF-8') . '</li>', $errors)) . '</ul>';
    show('Almost there', '<div class="notice error">' . $list . '</div><p><a href="contact.html">Go back and fix these</a></p>', 422);
}

/* save the message (the data folder is blocked from the web by data/.htaccess) */
$dir = __DIR__ . '/data';
if (!is_dir($dir) && !mkdir($dir, 0750, true)) {
    show('Sorry', '<p class="notice error">We could not save your message just now. Please try again later.</p>', 500);
}
$isNew = !file_exists($dir . '/messages.csv');
$fh = fopen($dir . '/messages.csv', 'ab');
if ($fh === false || !flock($fh, LOCK_EX)) {
    show('Sorry', '<p class="notice error">We could not save your message just now. Please try again later.</p>', 500);
}
if ($isNew) { fputcsv($fh, ['received', 'name', 'email', 'who', 'trips', 'topics', 'message']); }
fputcsv($fh, [date('c'), csvSafe($name), csvSafe($email), $who, $trips, implode('|', $topics), csvSafe($message)]);
flock($fh, LOCK_UN);
fclose($fh);

show('Thank you, ' . $name, '<p class="notice">Your message has been received. We read every one.</p>');
