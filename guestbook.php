<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const BOOK_OPEN_AT = '2026-12-29T00:00:00+00:00';
const STORAGE_PREFIX = "<?php exit; ?>\n";

function sendJson(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function cleanText($value, int $maximum, string $label): string
{
    if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
        throw new InvalidArgumentException($label . ' is required.');
    }

    $text = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value));

    if ($text === '' || mb_strlen($text, 'UTF-8') > $maximum) {
        throw new InvalidArgumentException($label . ' must be between 1 and ' . $maximum . ' characters.');
    }

    return $text;
}

function readPostcard(): array
{
    $type = isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '';
    if (stripos($type, 'application/json') !== 0) {
        throw new InvalidArgumentException('Please submit your postcard through the birthday page.');
    }

    $raw = file_get_contents('php://input', false, null, 0, 8193);
    if ($raw === false || strlen($raw) > 8192) {
        throw new InvalidArgumentException('The postcard is too long.');
    }

    $input = json_decode($raw, true);
    if (!is_array($input)) {
        throw new InvalidArgumentException('Please enter a valid postcard.');
    }

    $requestId = isset($input['requestId']) ? $input['requestId'] : '';
    if (!is_string($requestId) || !preg_match('/^[a-f0-9]{32}$/D', $requestId)) {
        throw new InvalidArgumentException('Please reload the birthday page and try again.');
    }

    $kind = isset($input['kind']) ? $input['kind'] : '';
    if (!in_array($kind, ['wish', 'dua', 'memory', 'guest'], true)) {
        throw new InvalidArgumentException('Choose a guest signature, birthday wish, dua or memory.');
    }

    $message = isset($input['message']) ? $input['message'] : '';
    $message = $kind === 'guest' && is_string($message) && trim($message) === ''
        ? '' : cleanText($message, 500, 'Your message');

    return [
        'id' => $requestId,
        'name' => cleanText(isset($input['name']) ? $input['name'] : null, 60, 'Your name'),
        'kind' => $kind,
        'message' => $message,
        'createdAt' => gmdate('c')
    ];
}

function optionalText($value, int $maximum, string $label): string
{
    return $value === null || (is_string($value) && trim($value) === '')
        ? '' : cleanText($value, $maximum, $label);
}

function readSuggestion(): array
{
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        throw new InvalidArgumentException('Please submit your suggestion through the wishlist.');
    }
    $raw = file_get_contents('php://input', false, null, 0, 8193);
    if ($raw === false || strlen($raw) > 8192) {
        throw new InvalidArgumentException('The suggestion is too long.');
    }
    $input = json_decode($raw, true);
    if (!is_array($input) || !is_string($input['requestId'] ?? null) || !preg_match('/^[a-f0-9]{32}$/D', $input['requestId'])) {
        throw new InvalidArgumentException('Please reload the wishlist and try again.');
    }
    $link = optionalText($input['link'] ?? null, 500, 'Shopping link');
    if ($link !== '') {
        $parts = parse_url($link);
        if ($parts === false || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) ||
            empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) || filter_var($link, FILTER_VALIDATE_URL) === false) {
            throw new InvalidArgumentException('Enter a valid shopping link beginning with https:// or http://.');
        }
    }
    return [
        'id' => $input['requestId'],
        'name' => cleanText($input['name'] ?? null, 60, 'Your name'),
        'gift' => cleanText($input['gift'] ?? null, 120, 'Gift idea'),
        'budget' => optionalText($input['budget'] ?? null, 60, 'Estimated price'),
        'link' => $link,
        'note' => optionalText($input['note'] ?? null, 500, 'Your note'),
        'createdAt' => gmdate('c')
    ];
}

function readBook(string $file): array
{
    if (!is_file($file)) {
        return [];
    }
    $raw = file_get_contents($file);
    if ($raw === false || substr($raw, 0, strlen(STORAGE_PREFIX)) !== STORAGE_PREFIX) {
        throw new RuntimeException('Unable to read guestbook storage.');
    }
    $messages = json_decode(substr($raw, strlen(STORAGE_PREFIX)), true);
    if (!is_array($messages)) {
        throw new RuntimeException('Invalid guestbook storage.');
    }
    return $messages;
}

function writeBook(string $file, array $messages): void
{
    $json = json_encode($messages, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException('Unable to encode guestbook.');
    }
    $temporary = dirname($file) . '/book-' . bin2hex(random_bytes(16)) . '.php';
    try {
        // Temporary files carry the same PHP guard before being moved into place.
        $contents = STORAGE_PREFIX . $json;
        if (file_put_contents($temporary, $contents) !== strlen($contents)) {
            throw new RuntimeException('Unable to write guestbook.');
        }
        if (!rename($temporary, $file)) {
            throw new RuntimeException('Unable to update guestbook.');
        }
    } finally {
        if (is_file($temporary)) {
            unlink($temporary);
        }
    }
}

function requireGuestbookAdmin(): void
{
    $provided = isset($_SERVER['HTTP_X_GUESTBOOK_ADMIN']) ? $_SERVER['HTTP_X_GUESTBOOK_ADMIN'] : '';
    $secret = getenv('GUESTBOOK_ADMIN_PASSWORD');
    $config = __DIR__ . '/guestbook-data/admin-config.php';
    $hash = is_file($config) ? require $config : null;

    if ((!is_string($secret) || $secret === '') && !is_string($hash)) {
        sendJson(['error' => 'Organizer access is not configured on this server.'], 503);
    }

    if (!is_string($provided) || $provided === '' || strlen($provided) > 256) {
        sendJson(['error' => 'Enter the organizer password.'], 401);
    }

    $authorized = is_string($secret) && $secret !== ''
        ? hash_equals(hash('sha256', $secret), hash('sha256', $provided))
        : password_verify($provided, $hash);

    if (!$authorized) {
        sendJson(['error' => 'The organizer password is incorrect.'], 401);
    }
}

$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';
$adminView = isset($_GET['view']) && $_GET['view'] === 'admin';
$suggestionView = isset($_GET['view']) && $_GET['view'] === 'suggestions';
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    sendJson(['error' => 'Method not supported.'], 405);
}

if ($adminView) {
    if ($method !== 'GET') {
        header('Allow: GET');
        sendJson(['error' => 'Method not supported.'], 405);
    }
    requireGuestbookAdmin();
}

if ($suggestionView && $method === 'GET') {
    sendJson(['suggestionsAvailable' => true]);
}

try {
    $postcard = $method === 'POST' ? ($suggestionView ? readSuggestion() : readPostcard()) : null;
} catch (InvalidArgumentException $error) {
    sendJson(['error' => $error->getMessage()], 400);
}

$directory = __DIR__ . '/guestbook-data';
$lock = @fopen($directory . '/lock.php', 'c+');
if ($lock === false) {
    sendJson(['error' => 'The birthday book is temporarily unavailable. Please try again.'], 503);
}

try {
    if (!flock($lock, $postcard === null ? LOCK_SH : LOCK_EX)) {
        throw new RuntimeException('Unable to lock guestbook.');
    }

    $file = $directory . ($suggestionView ? '/suggestions.php' : '/messages.php');
    $messages = readBook($file);
    if ($postcard !== null) {
        $duplicate = false;
        foreach ($messages as $message) {
            if ($message['id'] === $postcard['id']) {
                $duplicate = true;
                break;
            }
        }

        if (!$duplicate) {
            $messages[] = $postcard;
            writeBook($file, $messages);
        }
    }

    $opened = time() >= strtotime(BOOK_OPEN_AT);
    $response = $suggestionView ? ['saved' => true] : [
        'count' => count($messages),
        'unlocked' => $opened,
        'opensAt' => BOOK_OPEN_AT,
        'messages' => $opened || $adminView ? array_reverse($messages) : []
    ];
    if ($adminView) {
        $response['admin'] = true;
        $response['suggestions'] = array_reverse(readBook($directory . '/suggestions.php'));
    }
    if ($postcard !== null) {
        $response['saved'] = true;
    }
} catch (Throwable $error) {
    error_log('Waliyah guestbook: ' . $error->getMessage());
    $response = ['error' => 'The birthday book is temporarily unavailable. Please try again.'];
    $status = 503;
} finally {
    flock($lock, LOCK_UN);
    fclose($lock);
}

sendJson($response, isset($status) ? $status : 200);
