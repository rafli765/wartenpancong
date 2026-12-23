<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

// Melihat menu boleh siapa saja. Tambah, ubah, dan hapus produk khusus admin.
if ($method !== 'GET') {
    pwRequireAdmin();
}

try {
    $pdo = pwDb();
    $map = pwGetProductMap($pdo);

    if (!$map['id'] || !$map['name'] || !$map['price']) {
        pwError('Tabel products harus memiliki kolom id, name, dan price.', 500);
    }

    $idCol = pwQuoteIdent($map['id']);
    $nameCol = pwQuoteIdent($map['name']);
    $priceCol = pwQuoteIdent($map['price']);
    $priceHotCol = $map['priceHot'] ? pwQuoteIdent($map['priceHot']) : null;
    $priceIceCol = $map['priceIce'] ? pwQuoteIdent($map['priceIce']) : null;
    $catCol = $map['category'] ? pwQuoteIdent($map['category']) : null;
    $stockCol = $map['stock'] ? pwQuoteIdent($map['stock']) : null;
    $activeCol = $map['active'] ? pwQuoteIdent($map['active']) : null;
    $imageCol = $map['image'] ? pwQuoteIdent($map['image']) : null;
    $descCol = $map['description'] ? pwQuoteIdent($map['description']) : null;
    $tempCol = $map['tempOptions'] ? pwQuoteIdent($map['tempOptions']) : null;

    $selectFields = [
        "$idCol AS id",
        "$nameCol AS name",
        "$priceCol AS price",
        $priceHotCol ? "$priceHotCol AS price_hot" : 'NULL AS price_hot',
        $priceIceCol ? "$priceIceCol AS price_ice" : 'NULL AS price_ice',
        $catCol ? "$catCol AS category" : 'NULL AS category',
        $stockCol ? "$stockCol AS stock" : 'NULL AS stock',
        $imageCol ? "$imageCol AS image" : 'NULL AS image',
        $descCol ? "$descCol AS description" : 'NULL AS description',
        $tempCol ? "$tempCol AS temp_options" : 'NULL AS temp_options',
    ];

    if ($method === 'GET') {
        $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

        if ($id > 0) {
            $sql = 'SELECT ' . implode(', ', $selectFields) . " FROM `products` WHERE $idCol = ?";
            if ($activeCol) {
                $sql .= " AND $activeCol = 1";
            }
            $sql .= ' LIMIT 1';

            $stmt = $pdo->prepare($sql);
            $stmt->execute([$id]);
            $row = $stmt->fetch();

            if (!$row) {
                pwError('Produk tidak ditemukan.', 404);
            }

            pwJson(['success' => true, 'data' => pwNormalizeProductRow($row)]);
        }

        $sql = 'SELECT ' . implode(', ', $selectFields) . ' FROM `products`';
        if ($activeCol) {
            $sql .= " WHERE $activeCol = 1";
        }
        $sql .= " ORDER BY $idCol ASC";

        $rows = array_map('pwNormalizeProductRow', $pdo->query($sql)->fetchAll());
        pwJson(['success' => true, 'data' => $rows]);
    }

    if ($method === 'POST') {
        $body = pwReadBody();
        $name = trim((string) ($body['name'] ?? $body['nama'] ?? ''));
        $rawPrice = $body['price'] ?? $body['harga'] ?? null;
        $rawHot = $body['price_hot'] ?? $body['harga_hot'] ?? null;
        $rawIce = $body['price_ice'] ?? $body['harga_ice'] ?? null;
        $rawStock = $body['stock'] ?? $body['stok'] ?? 0;
        $category = trim((string) ($body['category'] ?? $body['kategori'] ?? ''));
        $image = trim((string) ($body['image'] ?? $body['gambar'] ?? $body['image_url'] ?? ''));
        $description = trim((string) ($body['description'] ?? $body['deskripsi'] ?? ''));
        $rawTemp = $body['temp_options'] ?? $body['drink_variants'] ?? null;
        if ($rawTemp !== null && $rawTemp !== '' && !in_array(strtolower(trim((string) $rawTemp)), ['hot_ice', 'hot', 'ice', 'none'], true)) {
            pwError('Opsi varian minuman tidak valid.', 400);
        }
        $tempOptions = pwNormalizeTempOptions(
            $rawTemp !== null ? (string) $rawTemp : null,
            $category,
            $name
        );

        if ($name === '' || mb_strlen($name) > 150) {
            pwError('Nama produk wajib diisi dan maksimal 150 karakter.', 400);
        }
        if ($rawHot !== null && $rawHot !== '' && (!is_numeric($rawHot) || (float) $rawHot < 0)) {
            pwError('Harga Hot harus berupa angka nol atau lebih.', 400);
        }
        if ($rawIce !== null && $rawIce !== '' && (!is_numeric($rawIce) || (float) $rawIce < 0)) {
            pwError('Harga Ice harus berupa angka nol atau lebih.', 400);
        }
        if ($rawPrice !== null && $rawPrice !== '' && (!is_numeric($rawPrice) || (float) $rawPrice < 0)) {
            pwError('Harga harus berupa angka nol atau lebih.', 400);
        }
        if (!is_numeric($rawStock) || (int) $rawStock < 0) {
            pwError('Stok harus berupa bilangan bulat nol atau lebih.', 400);
        }
        if (mb_strlen($category) > 100 || mb_strlen($image) > 1000 || mb_strlen($description) > 2000) {
            pwError('Kategori, gambar, atau deskripsi terlalu panjang.', 400);
        }

        $priceHot = ($rawHot !== null && $rawHot !== '') ? (float) $rawHot : null;
        $priceIce = ($rawIce !== null && $rawIce !== '') ? (float) $rawIce : null;
        $basePrice = ($rawPrice !== null && $rawPrice !== '') ? (float) $rawPrice : null;

        if ($tempOptions === 'hot_ice') {
            $priceHot ??= $basePrice;
            $priceIce ??= $basePrice;
            if ($priceHot === null || $priceIce === null) {
                pwError('Harga Hot dan Harga Ice wajib diisi.', 400);
            }
            $price = min($priceHot, $priceIce);
        } elseif ($tempOptions === 'hot') {
            $price = $priceHot ?? $basePrice;
            if ($price === null) {
                pwError('Harga Hot wajib diisi.', 400);
            }
            $priceHot = $price;
            $priceIce = null;
        } elseif ($tempOptions === 'ice') {
            $price = $priceIce ?? $basePrice;
            if ($price === null) {
                pwError('Harga Ice wajib diisi.', 400);
            }
            $priceIce = $price;
            $priceHot = null;
        } else {
            if ($basePrice === null) {
                pwError('Harga harus berupa angka nol atau lebih.', 400);
            }
            $price = $basePrice;
            $priceHot = null;
            $priceIce = null;
        }

        $stock = (int) $rawStock;

        $columnsToInsert = [$map['name'] => $name, $map['price'] => $price];
        if ($map['priceHot']) {
            $columnsToInsert[$map['priceHot']] = $priceHot;
        }
        if ($map['priceIce']) {
            $columnsToInsert[$map['priceIce']] = $priceIce;
        }
        if ($map['category']) {
            $columnsToInsert[$map['category']] = $category !== '' ? $category : null;
        }
        if ($map['stock']) {
            $columnsToInsert[$map['stock']] = $stock;
        }
        if ($map['image']) {
            $columnsToInsert[$map['image']] = $image !== '' ? $image : null;
        }
        if ($map['description']) {
            $columnsToInsert[$map['description']] = $description !== '' ? $description : null;
        }
        if ($map['tempOptions']) {
            $columnsToInsert[$map['tempOptions']] = $tempOptions;
        }
        if ($map['active']) {
            $columnsToInsert[$map['active']] = 1;
        }

        $colNames = array_map(static fn(string $col): string => pwQuoteIdent($col), array_keys($columnsToInsert));
        $placeholders = implode(', ', array_fill(0, count($columnsToInsert), '?'));
        $sql = 'INSERT INTO `products` (' . implode(', ', $colNames) . ") VALUES ($placeholders)";

        $stmt = $pdo->prepare($sql);
        $stmt->execute(array_values($columnsToInsert));

        pwJson([
            'success' => true,
            'message' => 'Produk berhasil ditambahkan.',
            'data' => [
                'id' => (int) $pdo->lastInsertId(),
                'name' => $name,
                'category' => $category !== '' ? $category : null,
                'price' => $price,
                'price_hot' => $priceHot,
                'price_ice' => $priceIce,
                'stock' => $stock,
                'image' => $image !== '' ? $image : null,
                'description' => $description !== '' ? $description : null,
                'temp_options' => $tempOptions,
            ],
        ], 201);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $body = pwReadBody();
        $id = (int) ($_GET['id'] ?? $body['id'] ?? 0);
        if ($id < 1) {
            pwError('ID produk tidak valid.', 400);
        }

        $currStmt = $pdo->prepare('SELECT ' . implode(', ', $selectFields) . " FROM `products` WHERE $idCol = ? LIMIT 1");
        $currStmt->execute([$id]);
        $currRow = $currStmt->fetch();
        if (!$currRow) {
            pwError('Produk tidak ditemukan.', 404);
        }

        $updates = [];
        $values = [];

        $nextName = (string) $currRow['name'];
        if (array_key_exists('name', $body) || array_key_exists('nama', $body)) {
            $nextName = trim((string) ($body['name'] ?? $body['nama'] ?? ''));
            if ($nextName === '' || mb_strlen($nextName) > 150) {
                pwError('Nama produk tidak valid.', 400);
            }
            $updates[] = "$nameCol = ?";
            $values[] = $nextName;
        }

        $nextCategory = (string) ($currRow['category'] ?? '');
        if ($catCol && (array_key_exists('category', $body) || array_key_exists('kategori', $body))) {
            $nextCategory = trim((string) ($body['category'] ?? $body['kategori'] ?? ''));
            if (mb_strlen($nextCategory) > 100) {
                pwError('Kategori terlalu panjang.', 400);
            }
            $updates[] = "$catCol = ?";
            $values[] = $nextCategory !== '' ? $nextCategory : null;
        }

        $hasTempInBody = array_key_exists('temp_options', $body) || array_key_exists('drink_variants', $body);
        $rawTemp = $hasTempInBody
            ? ($body['temp_options'] ?? $body['drink_variants'] ?? null)
            : ($currRow['temp_options'] ?? null);
        if ($hasTempInBody && $rawTemp !== null && $rawTemp !== '' && !in_array(strtolower(trim((string) $rawTemp)), ['hot_ice', 'hot', 'ice', 'none'], true)) {
            pwError('Opsi varian minuman tidak valid.', 400);
        }
        $nextTempOptions = pwNormalizeTempOptions(
            $rawTemp !== null ? (string) $rawTemp : null,
            $nextCategory,
            $nextName
        );

        if ($tempCol && ($hasTempInBody || array_key_exists('category', $body) || array_key_exists('kategori', $body))) {
            $updates[] = "$tempCol = ?";
            $values[] = $nextTempOptions;
        }

        $hasBasePrice = array_key_exists('price', $body) || array_key_exists('harga', $body);
        $hasHotPrice = array_key_exists('price_hot', $body) || array_key_exists('harga_hot', $body);
        $hasIcePrice = array_key_exists('price_ice', $body) || array_key_exists('harga_ice', $body);

        if ($hasBasePrice || $hasHotPrice || $hasIcePrice || $hasTempInBody || array_key_exists('category', $body) || array_key_exists('kategori', $body)) {
            $rawPrice = $hasBasePrice ? ($body['price'] ?? $body['harga']) : $currRow['price'];
            $rawHot = $hasHotPrice ? ($body['price_hot'] ?? $body['harga_hot']) : $currRow['price_hot'];
            $rawIce = $hasIcePrice ? ($body['price_ice'] ?? $body['harga_ice']) : $currRow['price_ice'];

            if ($rawPrice !== null && $rawPrice !== '' && (!is_numeric($rawPrice) || (float) $rawPrice < 0)) {
                pwError('Harga produk tidak valid.', 400);
            }
            if ($rawHot !== null && $rawHot !== '' && (!is_numeric($rawHot) || (float) $rawHot < 0)) {
                pwError('Harga Hot tidak valid.', 400);
            }
            if ($rawIce !== null && $rawIce !== '' && (!is_numeric($rawIce) || (float) $rawIce < 0)) {
                pwError('Harga Ice tidak valid.', 400);
            }

            $basePrice = ($rawPrice !== null && $rawPrice !== '') ? (float) $rawPrice : (float) $currRow['price'];
            $priceHot = ($rawHot !== null && $rawHot !== '') ? (float) $rawHot : null;
            $priceIce = ($rawIce !== null && $rawIce !== '') ? (float) $rawIce : null;

            if ($nextTempOptions === 'hot_ice') {
                $priceHot ??= $basePrice;
                $priceIce ??= $basePrice;
                $basePrice = min($priceHot, $priceIce);
            } elseif ($nextTempOptions === 'hot') {
                $priceHot = $hasBasePrice && !$hasHotPrice ? $basePrice : ($priceHot ?? $basePrice);
                $basePrice = $priceHot;
                $priceIce = null;
            } elseif ($nextTempOptions === 'ice') {
                $priceIce = $hasBasePrice && !$hasIcePrice ? $basePrice : ($priceIce ?? $basePrice);
                $basePrice = $priceIce;
                $priceHot = null;
            } else {
                $priceHot = null;
                $priceIce = null;
            }

            $updates[] = "$priceCol = ?";
            $values[] = $basePrice;
            if ($priceHotCol) {
                $updates[] = "$priceHotCol = ?";
                $values[] = $priceHot;
            }
            if ($priceIceCol) {
                $updates[] = "$priceIceCol = ?";
                $values[] = $priceIce;
            }
        }

        if ($stockCol && (array_key_exists('stock', $body) || array_key_exists('stok', $body))) {
            $rawStock = $body['stock'] ?? $body['stok'];
            if (!is_numeric($rawStock) || (int) $rawStock < 0) {
                pwError('Stok produk tidak valid.', 400);
            }
            $updates[] = "$stockCol = ?";
            $values[] = (int) $rawStock;
        }

        if ($imageCol && (array_key_exists('image', $body) || array_key_exists('gambar', $body) || array_key_exists('image_url', $body))) {
            $image = trim((string) ($body['image'] ?? $body['gambar'] ?? $body['image_url'] ?? ''));
            if (mb_strlen($image) > 1000) {
                pwError('URL gambar terlalu panjang.', 400);
            }
            $updates[] = "$imageCol = ?";
            $values[] = $image !== '' ? $image : null;
        }

        if ($descCol && (array_key_exists('description', $body) || array_key_exists('deskripsi', $body))) {
            $description = trim((string) ($body['description'] ?? $body['deskripsi'] ?? ''));
            if (mb_strlen($description) > 2000) {
                pwError('Deskripsi terlalu panjang.', 400);
            }
            $updates[] = "$descCol = ?";
            $values[] = $description !== '' ? $description : null;
        }

        if ($updates === []) {
            pwError('Tidak ada data produk yang dapat diperbarui.', 400);
        }

        $values[] = $id;
        $sql = 'UPDATE `products` SET ' . implode(', ', $updates) . " WHERE $idCol = ?";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($values);

        if ($stmt->rowCount() === 0) {
            $exists = $pdo->prepare("SELECT $idCol FROM `products` WHERE $idCol = ? LIMIT 1");
            $exists->execute([$id]);
            if (!$exists->fetch()) {
                pwError('Produk tidak ditemukan.', 404);
            }
        }

        pwJson([
            'success' => true,
            'message' => 'Produk berhasil diperbarui.',
        ]);
    }

    if ($method === 'DELETE') {
        $body = pwReadBody();
        $id = (int) ($_GET['id'] ?? $body['id'] ?? 0);
        if ($id < 1) {
            pwError('ID produk tidak valid.', 400);
        }

        if ($activeCol) {
            $stmt = $pdo->prepare("UPDATE `products` SET $activeCol = 0 WHERE $idCol = ?");
            $stmt->execute([$id]);
            if ($stmt->rowCount() === 0) {
                $exists = $pdo->prepare("SELECT $idCol FROM `products` WHERE $idCol = ? LIMIT 1");
                $exists->execute([$id]);
                if (!$exists->fetch()) {
                    pwError('Produk tidak ditemukan.', 404);
                }
            }
        } else {
            $stmt = $pdo->prepare("DELETE FROM `products` WHERE $idCol = ?");
            $stmt->execute([$id]);
            if ($stmt->rowCount() === 0) {
                pwError('Produk tidak ditemukan.', 404);
            }
        }

        pwJson([
            'success' => true,
            'message' => 'Produk berhasil dihapus dari daftar aktif.',
        ]);
    }

    pwError('Metode HTTP tidak didukung.', 405);
} catch (Throwable $e) {
    pwError('Terjadi kesalahan pada server produk: ' . $e->getMessage(), 500);
}
