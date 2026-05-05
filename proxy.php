<?php
// CORS headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// API base URL
define('API_BASE', 'https://kaybettikbe.shop/bunevale/WOLTIX1/');

// İzin verilen endpoint'ler
$allowedEndpoints = [
    'adres.php',
    'adsoyad101.php',
    'adsoyad109.php',
    'aile.php',
    'gsm.php',
    'isyeri.php',
    'sülaleaq.php',
    'tapu.php',
    'tcpro.php',
    'adaparsel.php'
];

// Endpoint kontrolü
$endpoint = isset($_GET['endpoint']) ? $_GET['endpoint'] : '';
if (!in_array($endpoint, $allowedEndpoints)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => 'Geçersiz endpoint.'
    ]);
    exit;
}

// Parametreleri hazırla
$params = [];
if (isset($_GET['tc'])) {
    $params['tc'] = $_GET['tc'];
}
if (isset($_GET['ad'])) {
    $params['ad'] = $_GET['ad'];
}
if (isset($_GET['soyad'])) {
    $params['soyad'] = $_GET['soyad'];
}
if (isset($_GET['gsm'])) {
    $params['gsm'] = $_GET['gsm'];
}

// URL'yi oluştur
$url = API_BASE . $endpoint;
if (!empty($params)) {
    $url .= '?' . http_build_query($params);
}

// Stream context oluştur
$options = [
    'http' => [
        'method' => 'GET',
        'header' => [
            'Accept-Language: tr-TR,tr;q=0.9',
            'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        ],
        'timeout' => 30,
        'ignore_errors' => true
    ],
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false
    ]
];

$context = stream_context_create($options);

// API'ye istek gönder
$response = @file_get_contents($url, false, $context);

if ($response === false) {
    $error = error_get_last();
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'API bağlantı hatası: ' . ($error['message'] ?? 'Bilinmeyen hata')
    ]);
    exit;
}

// HTTP yanıt kodunu kontrol et
if (isset($http_response_header)) {
    $statusLine = $http_response_header[0];
    preg_match('/\d{3}/', $statusLine, $matches);
    $httpCode = isset($matches[0]) ? (int)$matches[0] : 200;
    
    if ($httpCode !== 200) {
        http_response_code($httpCode);
    }
}

// Yanıtı kontrol et
$data = json_decode($response, true);
if ($data === null && json_last_error() !== JSON_ERROR_NONE) {
    // JSON değilse direkt yanıtı döndür
    echo $response;
} else {
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}
