/**
 * WOLTIX1 Sorgu Paneli - Node.js Sunucu (Railway Deploy)
 *
 * Kullanım:
 *   1. Lokal: node server.js
 *   2. Railway: Otomatik deploy olur
 *
 * Railway Deploy için:
 *   - GitHub'a push et
 *   - railway.app üzerinden GitHub repo'nu bağla
 *   - Start command: node server.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const https = require('https');

const PORT = process.env.PORT || 3000;
const API_BASE = 'https://kaybettikbe.shop/bunevale/WOLTIX1';

// MIME tipleri
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml'
};

// Sunucu
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;

    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Forwarded-For, X-Real-IP, Accept');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // Admin Panel
    if (pathname === '/admin') {
        serveAdminPanel(req, res, parsedUrl.query);
        return;
    }

    // Admin API - session kontrol
    if (pathname === '/api/admin') {
        handleAdminApi(parsedUrl.query, res);
        return;
    }

    // API Proxy
    if (pathname === '/api/proxy') {
        handleProxy(parsedUrl.query, res);
        return;
    }

    // Statik dosya sunumu
    serveStaticFile(pathname, res);
});

// API Proxy handler - proxy.php ile uyumlu format
function handleProxy(query, res) {
    const { endpoint, tc, ad, soyad, gsm } = query;

    if (!endpoint) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: false,
            error: 'Eksik parametre: endpoint gerekli'
        }, null, 2));
        return;
    }

    // İzin verilen endpoint'ler
    const allowedEndpoints = [
        'adres.php', 'adsoyad101.php', 'adsoyad109.php',
        'aile.php', 'gsm.php', 'isyeri.php',
        'sülaleaq.php', 'tapu.php', 'tcpro.php', 'adaparsel.php'
    ];

    if (!allowedEndpoints.includes(endpoint)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: false,
            error: 'Geçersiz endpoint: ' + endpoint
        }, null, 2));
        return;
    }

    // Parametreleri hazırla
    const params = new URLSearchParams();
    if (tc) params.append('tc', tc);
    if (ad) params.append('ad', ad);
    if (soyad) params.append('soyad', soyad);
    if (gsm) params.append('gsm', gsm);

    const apiUrl = `${API_BASE}/${endpoint}?${params.toString()}`;

    console.log(`[PROXY] ${endpoint} -> ${apiUrl}`);

    // Railway'de API'ye yetkili IP'den gitmesi için header ekle
    const isRailway = !!process.env.RAILWAY_SERVICE_ID;
    const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
        'X-Forwarded-For': '88.240.180.208',
        'X-Real-IP': '88.240.180.208',
        'CF-Connecting-IP': '88.240.180.208',
        'Client-IP': '88.240.180.208',
        'REMOTE_ADDR': '88.240.180.208'
    };

    // HTTPS ile dene, hata alırsa HTTP ile dene
    function makeRequest(useHttps) {
        const mod = useHttps ? https : http;
        const protocol = useHttps ? 'https' : 'http';
        const testUrl = apiUrl.replace('https://', `${protocol}://`);
        
        console.log(`[PROXY] Trying ${protocol}...`);
        
        mod.get(testUrl, { headers, timeout: 15000, rejectUnauthorized: false }, (apiRes) => {
            let data = '';

            apiRes.on('data', (chunk) => {
                data += chunk;
            });

            apiRes.on('end', () => {
                const contentType = apiRes.headers['content-type'] || '';
                const isHtml = data.trim().startsWith('<') || contentType.includes('text/html');
                
                console.log(`[PROXY] ${protocol} response: status=${apiRes.statusCode}, type=${contentType}, html=${isHtml}, len=${data.length}`);
                
                if (isHtml) {
                    // HTML döndüyse ve HTTPS idi, HTTP dene
                    if (useHttps) {
                        console.log(`[PROXY] HTTPS returned HTML, trying HTTP...`);
                        makeRequest(false);
                        return;
                    }
                    // İkisi de HTML döndürdü - hata ver
                    console.error(`[PROXY FAIL] Both protocols returned HTML. First 300 chars: ${data.substring(0, 300)}`);
                    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({
                        success: false,
                        error: 'API sunucusu geçersiz yanıt döndürdü. (Sunucu bakımda veya IP engelli olabilir)'
                    }, null, 2));
                    return;
                }
                
                res.writeHead(apiRes.statusCode, {
                    'Content-Type': 'application/json; charset=utf-8'
                });
                res.end(data);
            });
        }).on('error', (err) => {
            console.error(`[PROXY ERROR ${protocol}] ${err.message}`);
            if (useHttps) {
                console.log(`[PROXY] HTTPS failed, trying HTTP...`);
                makeRequest(false);
            } else {
                res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'API bağlantı hatası: ' + err.message
                }, null, 2));
            }
        }).on('timeout', function() {
            this.destroy();
            console.error(`[PROXY TIMEOUT ${protocol}]`);
            if (useHttps) {
                console.log(`[PROXY] HTTPS timeout, trying HTTP...`);
                makeRequest(false);
            } else {
                res.writeHead(504, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'API zaman aşımına uğradı'
                }, null, 2));
            }
        });
    }

    // Önce HTTPS dene
    makeRequest(true);
}

// Admin panel şifresi
const ADMIN_PASSWORD = 'kali';

// Admin panel sunumu
function serveAdminPanel(req, res, query) {
    // Cookie'den session kontrolü
    const cookies = parseCookies(req);
    
    if (cookies.admin_session === 'true') {
        // Oturum açık - admin panelini göster
        serveAdminPage(res);
    } else if (query.login === ADMIN_PASSWORD) {
        // Şifre doğru - cookie oluştur ve admin panelini göster
        res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Set-Cookie': 'admin_session=true; Path=/; Max-Age=86400; SameSite=Lax'
        });
        serveAdminPage(res);
    } else if (query.logout === '1') {
        // Çıkış - cookie'yi sil
        res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Set-Cookie': 'admin_session=; Path=/; Max-Age=0'
        });
        res.end(renderAdminLogin('Oturum kapatıldı.'));
    } else {
        // Login formunu göster
        const error = query.login ? 'Hatalı şifre!' : '';
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderAdminLogin(error));
    }
}

// Admin API
function handleAdminApi(query, res) {
    const cookies = parseCookies({ headers: { cookie: query.session || '' } });
    
    if (cookies.admin_session !== 'true' && query.key !== ADMIN_PASSWORD) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Yetkisiz erişim' }));
        return;
    }
    
    const action = query.action || 'status';
    
    if (action === 'status') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            server: {
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                node: process.version,
                platform: process.platform
            }
        }, null, 2));
    } else if (action === 'test_api') {
        // API test et
        const testEndpoint = query.endpoint || 'tcpro.php';
        const testParam = query.tc ? `tc=${query.tc}` : 'tc=10000000146';
        const apiUrl = `${API_BASE}/${testEndpoint}?${testParam}`;
        
        https.get(apiUrl, { timeout: 10000, rejectUnauthorized: false }, (apiRes) => {
            let data = '';
            apiRes.on('data', chunk => data += chunk);
            apiRes.on('end', () => {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    statusCode: apiRes.statusCode,
                    response: data.substring(0, 500)
                }, null, 2));
            });
        }).on('error', (err) => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        });
    } else {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Bilinmeyen aksiyon' }));
    }
}

// Cookie parser
function parseCookies(req) {
    const cookieHeader = req.headers.cookie || '';
    const cookies = {};
    cookieHeader.split(';').forEach(c => {
        const [key, ...val] = c.trim().split('=');
        if (key) cookies[key.trim()] = val.join('=').trim();
    });
    return cookies;
}

// Admin login sayfası
function renderAdminLogin(error) {
    return `<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Panel - Giriş</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0a0e1a;
            color: #e8edf5;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .login-container {
            background: #111827;
            border: 1px solid #2a3040;
            border-radius: 12px;
            padding: 40px;
            width: 100%;
            max-width: 400px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        }
        .login-header {
            text-align: center;
            margin-bottom: 30px;
        }
        .login-header i {
            font-size: 48px;
            color: #00d4ff;
            margin-bottom: 15px;
        }
        .login-header h1 {
            font-size: 24px;
            color: #e8edf5;
        }
        .login-header p {
            color: #8892a8;
            font-size: 14px;
            margin-top: 5px;
        }
        .error-msg {
            background: rgba(255,82,82,0.1);
            border: 1px solid #ff5252;
            color: #ff5252;
            padding: 10px 15px;
            border-radius: 8px;
            margin-bottom: 20px;
            text-align: center;
            font-size: 14px;
        }
        .success-msg {
            background: rgba(0,230,118,0.1);
            border: 1px solid #00e676;
            color: #00e676;
            padding: 10px 15px;
            border-radius: 8px;
            margin-bottom: 20px;
            text-align: center;
            font-size: 14px;
        }
        .form-group {
            margin-bottom: 20px;
        }
        .form-group label {
            display: block;
            margin-bottom: 8px;
            color: #8892a8;
            font-size: 14px;
        }
        .form-group input {
            width: 100%;
            padding: 12px 16px;
            background: #0f1422;
            border: 1px solid #2a3040;
            border-radius: 8px;
            color: #e8edf5;
            font-size: 16px;
            outline: none;
            transition: border-color 0.3s;
        }
        .form-group input:focus {
            border-color: #00d4ff;
        }
        .login-btn {
            width: 100%;
            padding: 12px;
            background: #00d4ff;
            color: #0a0e1a;
            border: none;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.3s;
        }
        .login-btn:hover {
            background: #00b8e6;
        }
        .back-link {
            display: block;
            text-align: center;
            margin-top: 20px;
            color: #8892a8;
            text-decoration: none;
            font-size: 14px;
        }
        .back-link:hover {
            color: #00d4ff;
        }
    </style>
</head>
<body>
    <div class="login-container">
        <div class="login-header">
            <i class="fas fa-shield-halved"></i>
            <h1>Admin Panel</h1>
            <p>Yetkili erişim için giriş yapın</p>
        </div>
        ${error ? (error.includes('kapatıldı') ? '<div class="success-msg">' + error + '</div>' : '<div class="error-msg">' + error + '</div>') : ''}
        <form method="GET" action="/admin">
            <div class="form-group">
                <label>Şifre</label>
                <input type="password" name="login" placeholder="Admin şifresini giriniz..." autofocus>
            </div>
            <button type="submit" class="login-btn">
                <i class="fas fa-lock"></i> Giriş Yap
            </button>
        </form>
        <a href="/" class="back-link"><i class="fas fa-arrow-left"></i> Ana Sayfaya Dön</a>
    </div>
</body>
</html>`;
}

// Admin panel ana sayfası
function serveAdminPage(res) {
    res.end(`<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Panel - WOLTIX</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0a0e1a;
            color: #e8edf5;
            min-height: 100vh;
        }
        .admin-header {
            background: #111827;
            border-bottom: 1px solid #2a3040;
            padding: 15px 30px;
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .admin-header h1 {
            font-size: 20px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .admin-header h1 i { color: #00d4ff; }
        .admin-header .nav-links {
            display: flex;
            gap: 15px;
            align-items: center;
        }
        .admin-header .nav-links a {
            color: #8892a8;
            text-decoration: none;
            font-size: 14px;
            padding: 8px 16px;
            border-radius: 8px;
            transition: all 0.3s;
        }
        .admin-header .nav-links a:hover {
            color: #00d4ff;
            background: rgba(0,212,255,0.1);
        }
        .admin-header .nav-links a.logout {
            color: #ff5252;
        }
        .admin-header .nav-links a.logout:hover {
            background: rgba(255,82,82,0.1);
        }
        .admin-content {
            padding: 30px;
            max-width: 1200px;
            margin: 0 auto;
        }
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .stat-card {
            background: #111827;
            border: 1px solid #2a3040;
            border-radius: 12px;
            padding: 25px;
        }
        .stat-card .stat-icon {
            font-size: 32px;
            color: #00d4ff;
            margin-bottom: 10px;
        }
        .stat-card .stat-value {
            font-size: 28px;
            font-weight: 700;
            margin-bottom: 5px;
        }
        .stat-card .stat-label {
            color: #8892a8;
            font-size: 14px;
        }
        .info-card {
            background: #111827;
            border: 1px solid #2a3040;
            border-radius: 12px;
            padding: 25px;
            margin-bottom: 20px;
        }
        .info-card h2 {
            font-size: 18px;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .info-card h2 i { color: #00d4ff; }
        .info-table {
            width: 100%;
            border-collapse: collapse;
        }
        .info-table td {
            padding: 10px 15px;
            border-bottom: 1px solid #1a1f2e;
            font-size: 14px;
        }
        .info-table td:first-child {
            color: #8892a8;
            width: 200px;
        }
        .info-table td:last-child {
            color: #e8edf5;
        }
        .badge {
            display: inline-block;
            padding: 3px 10px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
        }
        .badge-success { background: rgba(0,230,118,0.15); color: #00e676; }
        .badge-warning { background: rgba(255,171,0,0.15); color: #ffab00; }
        .api-test-section {
            margin-top: 20px;
        }
        .api-test-section input, .api-test-section select {
            padding: 10px 15px;
            background: #0f1422;
            border: 1px solid #2a3040;
            border-radius: 8px;
            color: #e8edf5;
            font-size: 14px;
            margin-right: 10px;
        }
        .api-test-section button {
            padding: 10px 20px;
            background: #00d4ff;
            color: #0a0e1a;
            border: none;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
        }
        .api-test-section button:hover { background: #00b8e6; }
        #apiResult {
            margin-top: 15px;
            background: #0f1422;
            border: 1px solid #2a3040;
            border-radius: 8px;
            padding: 15px;
            font-family: monospace;
            font-size: 12px;
            white-space: pre-wrap;
            max-height: 300px;
            overflow: auto;
        }
    </style>
</head>
<body>
    <div class="admin-header">
        <h1><i class="fas fa-shield-halved"></i> WOLTIX Admin Panel</h1>
        <div class="nav-links">
            <a href="/"><i class="fas fa-home"></i> Ana Sayfa</a>
            <a href="/admin?logout=1" class="logout"><i class="fas fa-sign-out-alt"></i> Çıkış Yap</a>
        </div>
    </div>
    <div class="admin-content">
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon"><i class="fas fa-server"></i></div>
                <div class="stat-value" id="uptime">-</div>
                <div class="stat-label">Sunucu Çalışma Süresi</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon"><i class="fas fa-microchip"></i></div>
                <div class="stat-value" id="memory">-</div>
                <div class="stat-label">RAM Kullanımı</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon"><i class="fab fa-node-js"></i></div>
                <div class="stat-value" id="nodeVersion">-</div>
                <div class="stat-label">Node.js Sürümü</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon"><i class="fas fa-globe"></i></div>
                <div class="stat-value" id="platform">-</div>
                <div class="stat-label">Platform</div>
            </div>
        </div>

        <div class="info-card">
            <h2><i class="fas fa-info-circle"></i> Sunucu Bilgileri</h2>
            <table class="info-table">
                <tr><td>API Adresi</td><td>https://kaybettikbe.shop/bunevale/WOLTIX1</td></tr>
                <tr><td>Proxy Durumu</td><td><span class="badge badge-success">Aktif</span></td></tr>
                <tr><td>Çalışan Sorgular</td><td>TC, TC Profil, Ad Soyad, GSM, Aile, Sülale, Adres</td></tr>
                <tr><td>Bekleyen Sorgular</td><td>Tapu, Ada Parsel, İşyeri (API tablo eksik)</td></tr>
            </table>
        </div>

        <div class="info-card">
            <h2><i class="fas fa-flask"></i> API Test</h2>
            <div class="api-test-section">
                <select id="testEndpoint">
                    <option value="tcpro.php">TC Profil</option>
                    <option value="adres.php">Adres</option>
                    <option value="aile.php">Aile</option>
                    <option value="gsm.php">GSM</option>
                    <option value="adsoyad101.php">Ad Soyad</option>
                    <option value="sülaleaq.php">Sülale</option>
                </select>
                <input type="text" id="testParam" placeholder="TC veya GSM..." value="10000000146">
                <button onclick="testApi()"><i class="fas fa-play"></i> Test Et</button>
                <div id="apiResult">Test sonucu burada görünecek...</div>
            </div>
        </div>
    </div>

    <script>
        // Sunucu bilgilerini al
        fetch('/api/admin?action=status&key=kali')
            .then(r => r.json())
            .then(d => {
                if (d.success) {
                    const uptime = Math.floor(d.server.uptime);
                    const hours = Math.floor(uptime / 3600);
                    const mins = Math.floor((uptime % 3600) / 60);
                    document.getElementById('uptime').textContent = hours + 's ' + mins + 'd';
                    document.getElementById('memory').textContent = (d.server.memory.rss / 1024 / 1024).toFixed(0) + ' MB';
                    document.getElementById('nodeVersion').textContent = 'v' + d.server.node;
                    document.getElementById('platform').textContent = d.server.platform;
                }
            });

        function testApi() {
            const endpoint = document.getElementById('testEndpoint').value;
            const param = document.getElementById('testParam').value;
            const resultDiv = document.getElementById('apiResult');
            resultDiv.textContent = 'Test ediliyor...';
            
            const paramName = endpoint === 'gsm.php' ? 'gsm' : 'tc';
            const url = '/api/admin?action=test_api&key=kali&endpoint=' + endpoint + '&' + paramName + '=' + param;
            
            fetch(url)
                .then(r => r.json())
                .then(d => {
                    if (d.success) {
                        try {
                            const parsed = JSON.parse(d.response);
                            resultDiv.textContent = JSON.stringify(parsed, null, 2);
                        } catch(e) {
                            resultDiv.textContent = d.response;
                        }
                    } else {
                        resultDiv.textContent = 'HATA: ' + d.error;
                    }
                })
                .catch(e => {
                    resultDiv.textContent = 'Bağlantı hatası: ' + e.message;
                });
        }
    </script>
</body>
</html>`);
}

// Statik dosya sunumu
function serveStaticFile(pathname, res) {
    // Varsayılan olarak index.html
    let filePath = pathname === '/' || pathname === '' 
        ? path.join(__dirname, 'index.html')
        : path.join(__dirname, pathname);

    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                // Dosya bulunamadı -> index.html'e yönlendir (SPA desteği)
                fs.readFile(path.join(__dirname, 'index.html'), (err2, content2) => {
                    if (err2) {
                        res.writeHead(500);
                        res.end('Sunucu hatası');
                        return;
                    }
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(content2, 'utf-8');
                });
            } else {
                res.writeHead(500);
                res.end('Sunucu hatası: ' + err.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
}

// Network arayüzlerini bul (Railway'de boş olabilir)
const os = require('os');
const interfaces = os.networkInterfaces();
const addresses = [];

if (interfaces) {
    Object.keys(interfaces).forEach((ifname) => {
        if (interfaces[ifname]) {
            interfaces[ifname].forEach((iface) => {
                if (iface && iface.family === 'IPv4' && !iface.internal) {
                    addresses.push(iface.address);
                }
            });
        }
    });
}

server.listen(PORT, '0.0.0.0', () => {
    const isRailway = !!process.env.RAILWAY_SERVICE_ID;
    
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║     WOLTIX1 Sorgu Paneli Sunucu             ║');
    console.log('╠══════════════════════════════════════════════╣');
    console.log(`║  Local:   http://localhost:${PORT}${' '.repeat(10 - String(PORT).length)}║`);
    
    if (addresses.length > 0) {
        addresses.forEach((addr) => {
            const spaces = addr.length <= 10 ? ' '.repeat(10 - addr.length) : '';
            console.log(`║  Network: http://${addr}:${PORT}${spaces}║`);
        });
    }
    
    if (isRailway) {
        console.log('║  Railway: Deploy basarili!                    ║');
        console.log(`║  Port:    ${PORT}${' '.repeat(10 - String(PORT).length)}                              ║`);
    } else {
        console.log('╠══════════════════════════════════════════════╣');
        console.log('║  Ayni WiFi\'daki cihazlardan erisim icin:    ║');
        console.log(`║  http://<bu-bilgisayarin-ip-adresi>:${PORT}     ║`);
    }
    console.log('╚══════════════════════════════════════════════╝');
    console.log('');
});
