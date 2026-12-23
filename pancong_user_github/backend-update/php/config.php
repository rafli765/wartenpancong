<?php
declare(strict_types=1);
// ======================================================
// CORS: izinkan Web User dari GitHub Pages mengakses API
// ======================================================
$pwAllowedOrigins = [
    'https://rafli765.github.io',
    'https://wartenpancong.great-site.net',
];
$pwRequestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';

if (in_array($pwRequestOrigin, $pwAllowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $pwRequestOrigin);
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');

if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'OPTIONS') {
    http_response_code(204);
    exit;
}


/**
 * Konfigurasi utama Pancong Warten (Database, Session, dan Helper).
 */

function pwAppTimezone(): string
{
    return pwEnv('APP_TIMEZONE', 'Asia/Jakarta') ?: 'Asia/Jakarta';
}

date_default_timezone_set(pwAppTimezone());

/**
 * Awal hari operasional (reset setiap hari pukul 01:00 WIB).
 */
function pwOperationalDayStart(?DateTimeImmutable $now = null): DateTimeImmutable
{
    $tz = new DateTimeZone(pwAppTimezone());
    $current = ($now ?? new DateTimeImmutable('now', $tz))->setTimezone($tz);
    $todayReset = $current->setTime(1, 0, 0);

    return $current >= $todayReset ? $todayReset : $todayReset->modify('-1 day');
}

function pwNextOperationalReset(?DateTimeImmutable $now = null): DateTimeImmutable
{
    return pwOperationalDayStart($now)->modify('+1 day');
}

function pwStartSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_name('PW_SESSION');
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24 * 7,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'None',
        'secure' => true,
    ]);
    session_start();
}

function pwLoadEnv(string $envPath): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $vars = [];
    if (is_file($envPath) && is_readable($envPath)) {
        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (is_array($lines)) {
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                    continue;
                }
                $pos = strpos($trimmed, '=');
                if ($pos === false) {
                    continue;
                }
                $key = trim(substr($trimmed, 0, $pos));
                $val = trim(substr($trimmed, $pos + 1));
                $val = trim($val, "\"'");
                $vars[$key] = $val;
            }
        }
    }

    $cached = $vars;
    return $cached;
}

function pwEnv(string $key, string $default = ''): string
{
    $env = pwLoadEnv(dirname(__DIR__) . DIRECTORY_SEPARATOR . '.env');
    if (array_key_exists($key, $env)) {
        return $env[$key];
    }
    $val = getenv($key);
    return $val !== false ? (string) $val : $default;
}

function pwDb(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = pwEnv('DB_HOST', '127.0.0.1');
    if ($host === 'localhost') {
        $host = '127.0.0.1';
    }
    $port = pwEnv('DB_PORT', '3306');
    $name = pwEnv('DB_NAME', 'pancong_warten');
    $user = pwEnv('DB_USER', 'root');
    $pass = pwEnv('DB_PASSWORD', '');

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    try {
        $pdo = new PDO($dsn, $user, $pass, $options);
    } catch (PDOException $e) {
        // Error 1049 = database belum ada. Buat otomatis lalu sambungkan ulang.
        if ((int) ($e->errorInfo[1] ?? 0) !== 1049 || !preg_match('/^[A-Za-z0-9_]+$/', $name)) {
            throw $e;
        }
        $server = new PDO(
            sprintf('mysql:host=%s;port=%s;charset=utf8mb4', $host, $port),
            $user,
            $pass,
            $options
        );
        $server->exec(
            'CREATE DATABASE IF NOT EXISTS ' . pwQuoteIdent($name)
            . ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
        );
        $pdo = new PDO($dsn, $user, $pass, $options);
    }

    $offset = (new DateTimeImmutable('now', new DateTimeZone(pwAppTimezone())))->format('P');
    $pdo->exec('SET time_zone = ' . $pdo->quote($offset));

    pwEnsureSchema($pdo);
    return $pdo;
}

function pwEnsureSchema(PDO $pdo): void
{
    static $checked = false;
    if ($checked) {
        return;
    }
    $checked = true;

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS admins (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(60) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    // Akun admin pertama dibuat otomatis dari .env (ADMIN_USERNAME & ADMIN_PASSWORD).
    // Password disimpan dalam bentuk hash, bukan teks biasa.
    $adminCount = (int) $pdo->query('SELECT COUNT(*) FROM admins')->fetchColumn();
    if ($adminCount === 0) {
        $seed = $pdo->prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)');
        $seed->execute([
            strtolower(pwEnv('ADMIN_USERNAME', 'admin')),
            password_hash(pwEnv('ADMIN_PASSWORD', 'admin123'), PASSWORD_DEFAULT),
        ]);
    }

    try {
        $productCols = $pdo->query('SHOW COLUMNS FROM `products`')->fetchAll();
        if (pwFindColumn($productCols, ['image', 'gambar', 'image_url']) === null) {
            $pdo->exec('ALTER TABLE `products` ADD COLUMN `image` VARCHAR(1000) NULL');
        }
        if (pwFindColumn($productCols, ['temp_options', 'drink_variants', 'variants']) === null) {
            $pdo->exec('ALTER TABLE `products` ADD COLUMN `temp_options` VARCHAR(30) NULL DEFAULT NULL AFTER `description`');
        }
        if (pwFindColumn($productCols, ['price_hot', 'harga_hot']) === null) {
            $pdo->exec('ALTER TABLE `products` ADD COLUMN `price_hot` DECIMAL(12,2) NULL DEFAULT NULL AFTER `price`');
        }
        if (pwFindColumn($productCols, ['price_ice', 'harga_ice']) === null) {
            $pdo->exec('ALTER TABLE `products` ADD COLUMN `price_ice` DECIMAL(12,2) NULL DEFAULT NULL AFTER `price_hot`');
        }
    } catch (Throwable $e) {
        // Abaikan jika tabel products belum ada.
    }

    try {
        $colsStmt = $pdo->query('SHOW COLUMNS FROM `orders`');
        $cols = array_map(
            static fn(array $col): string => strtolower((string) $col['Field']),
            $colsStmt->fetchAll()
        );

        if (!in_array('payment_reference', $cols, true)) {
            $pdo->exec('ALTER TABLE `orders` ADD COLUMN `payment_reference` VARCHAR(64) NULL AFTER `payment_status`');
        }
        if (!in_array('paid_at', $cols, true)) {
            $pdo->exec('ALTER TABLE `orders` ADD COLUMN `paid_at` DATETIME NULL AFTER `payment_reference`');
        }
    } catch (Throwable $e) {
        // Abaikan jika tabel orders belum dibuat atau tidak memerlukan alter.
    }
}

function pwJson(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function pwError(string $message, int $status = 400): never
{
    pwJson([
        'success' => false,
        'message' => $message,
    ], $status);
}

function pwReadBody(): array
{
    $raw = file_get_contents('php://input');
    if (is_string($raw) && trim($raw) !== '') {
        $decoded = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            return $decoded;
        }
    }
    return is_array($_POST) ? $_POST : [];
}

function pwQuoteIdent(string $name): string
{
    return '`' . str_replace('`', '``', $name) . '`';
}

function pwFindColumn(array $columns, array $candidates): ?string
{
    foreach ($candidates as $candidate) {
        foreach ($columns as $column) {
            if (strtolower((string) $column['Field']) === strtolower($candidate)) {
                return (string) $column['Field'];
            }
        }
    }
    return null;
}

function pwGetProductMap(PDO $pdo): array
{
    $columns = $pdo->query('SHOW COLUMNS FROM `products`')->fetchAll();
    return [
        'id' => pwFindColumn($columns, ['id', 'product_id']),
        'name' => pwFindColumn($columns, ['name', 'nama']),
        'category' => pwFindColumn($columns, ['category', 'kategori']),
        'price' => pwFindColumn($columns, ['price', 'harga']),
        'priceHot' => pwFindColumn($columns, ['price_hot', 'harga_hot']),
        'priceIce' => pwFindColumn($columns, ['price_ice', 'harga_ice']),
        'stock' => pwFindColumn($columns, ['stock', 'stok']),
        'active' => pwFindColumn($columns, ['is_active', 'is_available', 'tersedia']),
        'image' => pwFindColumn($columns, ['image', 'gambar', 'image_url']),
        'description' => pwFindColumn($columns, ['description', 'deskripsi']),
        'tempOptions' => pwFindColumn($columns, ['temp_options', 'drink_variants', 'variants']),
        'createdAt' => pwFindColumn($columns, ['created_at', 'tanggal_dibuat']),
    ];
}

function pwIsPlainWaterName(string $name): bool
{
    return preg_match('/\b(air\s*putih|air\s*mineral|air\s*minum|le\s*minerale?|aqua|vit|cleo)\b/i', $name) === 1
        || str_contains(mb_strtolower($name), 'mineral');
}

function pwIsDrinkCategory(string $category, string $name = ''): bool
{
    $cat = mb_strtolower(trim($category));
    if ($cat !== '') {
        return str_contains($cat, 'minum')
            || str_contains($cat, 'drink')
            || str_contains($cat, 'beverage');
    }

    $lowerName = mb_strtolower($name);
    foreach (['kopi', 'nutrisari', 'mineral', 'air ', 'teh', 'susu', 'es '] as $kw) {
        if (str_contains($lowerName, $kw)) {
            return true;
        }
    }
    return false;
}

function pwNormalizeTempOptions(?string $raw, string $category, string $name): string
{
    if (!pwIsDrinkCategory($category, $name)) {
        return 'none';
    }

    $val = strtolower(trim((string) $raw));
    if (in_array($val, ['hot_ice', 'hot', 'ice', 'none'], true)) {
        return $val;
    }

    return pwIsPlainWaterName($name) ? 'none' : 'hot_ice';
}

/**
 * @return string[]
 */
function pwAllowedDrinkVariants(?string $rawTempOptions, string $category, string $name): array
{
    $mode = pwNormalizeTempOptions($rawTempOptions, $category, $name);
    return match ($mode) {
        'hot_ice' => ['Hot', 'Ice'],
        'hot' => ['Hot'],
        'ice' => ['Ice'],
        default => [],
    };
}

function pwNormalizeProductRow(array $row): array
{
    $tempOptions = pwNormalizeTempOptions(
        $row['temp_options'] ?? null,
        (string) ($row['category'] ?? ''),
        (string) ($row['name'] ?? '')
    );
    $basePrice = (float) ($row['price'] ?? 0);
    $rawHot = $row['price_hot'] ?? null;
    $rawIce = $row['price_ice'] ?? null;

    $priceHot = match ($tempOptions) {
        'hot_ice', 'hot' => ($rawHot !== null && $rawHot !== '' && is_numeric($rawHot)) ? (float) $rawHot : $basePrice,
        default => null,
    };
    $priceIce = match ($tempOptions) {
        'hot_ice', 'ice' => ($rawIce !== null && $rawIce !== '' && is_numeric($rawIce)) ? (float) $rawIce : $basePrice,
        default => null,
    };

    $row['temp_options'] = $tempOptions;
    $row['price_hot'] = $priceHot;
    $row['price_ice'] = $priceIce;
    return $row;
}

function pwResolveVariantPrice(array $product, ?string $variant): float
{
    $normalized = pwNormalizeProductRow($product);
    if ($variant === 'Hot' && $normalized['price_hot'] !== null) {
        return (float) $normalized['price_hot'];
    }
    if ($variant === 'Ice' && $normalized['price_ice'] !== null) {
        return (float) $normalized['price_ice'];
    }
    return (float) ($normalized['price'] ?? 0);
}

/**
 * Admin yang sedang login (atau null). Sesi admin berlaku 8 jam.
 */
function pwCurrentAdmin(): ?array
{
    pwStartSession();
    $admin = $_SESSION['admin'] ?? null;
    if (!is_array($admin) || empty($admin['id'])) {
        return null;
    }
    if (time() - (int) ($admin['logged_in_at'] ?? 0) > 60 * 60 * 8) {
        unset($_SESSION['admin']);
        return null;
    }
    return $admin;
}

/**
 * Hentikan request kalau yang mengakses bukan admin.
 * Dipakai di semua endpoint yang hanya boleh diakses pemilik toko.
 */
function pwRequireAdmin(): array
{
    $admin = pwCurrentAdmin();
    if ($admin === null) {
        pwError('Akses khusus admin. Silakan login terlebih dahulu.', 401);
    }
    return $admin;
}

/**
 * Pelanggan tidak punya akun. Pesanan yang baru dibuat dicatat di sesi
 * browser-nya supaya "Pesanan Saya" hanya menampilkan pesanan miliknya.
 */
function pwRememberOrder(int $orderId): void
{
    pwStartSession();
    $ids = $_SESSION['my_orders'] ?? [];
    if (!is_array($ids)) {
        $ids = [];
    }
    $ids[] = $orderId;
    $_SESSION['my_orders'] = array_slice(array_values(array_unique(array_map('intval', $ids))), -100);
}

function pwMyOrderIds(): array
{
    pwStartSession();
    $ids = $_SESSION['my_orders'] ?? [];
    return is_array($ids) ? array_map('intval', $ids) : [];
}

function pwCrc16Ccitt(string $data): string
{
    $crc = 0xFFFF;
    $len = strlen($data);
    for ($i = 0; $i < $len; $i++) {
        $crc ^= (ord($data[$i]) << 8);
        for ($j = 0; $j < 8; $j++) {
            if (($crc & 0x8000) !== 0) {
                $crc = (($crc << 1) ^ 0x1021) & 0xFFFF;
            } else {
                $crc = ($crc << 1) & 0xFFFF;
            }
        }
    }
    return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
}

function pwTlv(string $tag, string $value): string
{
    $len = str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT);
    return $tag . $len . $value;
}

function pwBuildSampleQrisPayload(string $orderNumber, int $amount): string
{
    $merchantAccount = pwTlv('00', 'ID.CO.QRIS.WWW')
        . pwTlv('01', '936009143000000001')
        . pwTlv('02', 'ID1026000000000')
        . pwTlv('03', 'UMI');

    $additional = pwTlv('01', substr(preg_replace('/[^A-Za-z0-9\-]/', '', $orderNumber) ?: 'PWORDER', 0, 25));

    $base = pwTlv('00', '01')
        . pwTlv('01', '12')
        . pwTlv('26', $merchantAccount)
        . pwTlv('52', '5812')
        . pwTlv('53', '360')
        . pwTlv('54', (string) max(1, $amount))
        . pwTlv('58', 'ID')
        . pwTlv('59', 'PANCONG WARTEN')
        . pwTlv('60', 'INDONESIA')
        . pwTlv('61', '10000')
        . pwTlv('62', $additional)
        . '6304';

    return $base . pwCrc16Ccitt($base);
}
