/**
 * WOLTIX1 Sorgu Paneli - Ana Uygulama
 * API: https://kaybettikbe.shop/bunevale/WOLTIX1/
 * Proxy: proxy.php (CORS çözümü)
 */

class QueryPanel {
    constructor() {
        // API Konfigürasyonu
        this.apiBase = 'https://kaybettikbe.shop/bunevale/WOLTIX1';
        this.serverIp = '88.240.180.208';
        
        // Proxy kullan - her zaman proxy.php kullan (PHP built-in server)
        this.useProxy = true;
        this.proxyEndpoint = 'proxy.php';
        
        // Sorgu tipleri ve dosya eşleştirmeleri
        this.queryTypes = {
            adaparsel: { file: 'adaparsel.php', param: 'tc', label: 'Ada Parsel', icon: '🏠', paramLabel: 'TC Kimlik No' },
            adres: { file: 'adres.php', param: 'tc', label: 'Adres', icon: '📍', paramLabel: 'TC Kimlik No' },
            'adsoyad101': { file: 'adsoyad101.php', param: 'tc', label: 'Ad Soyad (101)', icon: '👤', paramLabel: 'TC Kimlik No veya İsim', allowName: true },
            'adsoyad109': { file: 'adsoyad109.php', param: 'tc', label: 'Ad Soyad (109)', icon: '👤', paramLabel: 'TC Kimlik No veya İsim', allowName: true },
            aile: { file: 'aile.php', param: 'tc', label: 'Aile', icon: '👨‍👩‍👧‍👦', paramLabel: 'TC Kimlik No' },
            gsm: { file: 'gsm.php', param: 'gsm', label: 'GSM', icon: '📱', paramLabel: 'Telefon Numarası (en az 3 hane)' },
            isyeri: { file: 'isyeri.php', param: 'tc', label: 'İş Yeri', icon: '🏢', paramLabel: 'TC Kimlik No' },
            sülaleaq: { file: 'sülaleaq.php', param: 'tc', label: 'Sülale Ağacı', icon: '🌳', paramLabel: 'TC Kimlik No' },
            tapu: { file: 'tapu.php', param: 'tc', label: 'Tapu', icon: '📄', paramLabel: 'TC Kimlik No' },
            tcpro: { file: 'tcpro.php', param: 'tc', label: 'TC Profil', icon: '🆔', paramLabel: 'TC Kimlik No' }
        };

        // Geçmiş
        this.history = JSON.parse(localStorage.getItem('queryHistory') || '[]');
        
        // DOM elementleri
        this.elements = {
            queryType: document.getElementById('queryType'),
            queryParam: document.getElementById('queryParam'),
            sendBtn: document.getElementById('sendQuery'),
            resultContainer: document.getElementById('resultContainer'),
            resultPlaceholder: document.getElementById('resultPlaceholder'),
            resultContent: document.getElementById('resultContent'),
            resultData: document.getElementById('resultData'),
            resultType: document.getElementById('resultType'),
            resultTime: document.getElementById('resultTime'),
            loadingSpinner: document.getElementById('loadingSpinner'),
            errorMessage: document.getElementById('errorMessage'),
            errorText: document.getElementById('errorText'),
            paramHint: document.getElementById('paramHint'),
            historyList: document.getElementById('historyList'),
            copyBtn: document.getElementById('copyResult'),
            clearBtn: document.getElementById('clearResult'),
            toastContainer: document.getElementById('toastContainer'),
            serverIp: document.getElementById('serverIp'),
            localUrl: document.getElementById('localUrl')
        };

        this.init();
    }

    init() {
        this.bindEvents();
        this.renderHistory();
        this.updateButtonState();
        this.showLocalUrl();
    }

    showLocalUrl() {
        // Local network URL'ini göster
        const localUrl = window.location.href;
        if (this.elements.localUrl) {
            this.elements.localUrl.textContent = localUrl;
        }
        
        // Network banner'ı güncelle
        const networkUrlEl = document.getElementById('networkUrl');
        if (networkUrlEl) {
            // Eğer localhost değilse (yani IP ile erişiliyorsa) banner'ı gizle
            if (!window.location.hostname.includes('localhost') &&
                !window.location.hostname.includes('127.0.0.1') &&
                window.location.hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
                // Zaten IP ile erişiliyor, banner'a gerek yok
                const banner = document.getElementById('networkBanner');
                if (banner) banner.style.display = 'none';
            } else {
                // Localhost'tan erişiliyor, IP adresini bul
                networkUrlEl.textContent = localUrl.replace('localhost', '192.168.x.x');
            }
        }
    }

    bindEvents() {
        // Sorgu tipi değişince
        this.elements.queryType.addEventListener('change', () => {
            this.updateParamHint();
            this.updateButtonState();
        });

        // Parametre girişi
        this.elements.queryParam.addEventListener('input', () => {
            this.updateButtonState();
        });

        // Enter tuşu ile sorgula
        this.elements.queryParam.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !this.elements.sendBtn.disabled) {
                this.executeQuery();
            }
        });

        // Sorgula butonu
        this.elements.sendBtn.addEventListener('click', () => {
            this.executeQuery();
        });

        // Hızlı sorgu butonları
        document.querySelectorAll('.btn-quick').forEach(btn => {
            btn.addEventListener('click', () => {
                const type = btn.dataset.type;
                const param = btn.dataset.param;
                this.elements.queryType.value = type;
                this.elements.queryParam.value = param;
                this.updateParamHint();
                this.updateButtonState();
                this.executeQuery();
            });
        });

        // Kopyala butonu
        this.elements.copyBtn.addEventListener('click', () => {
            this.copyResult();
        });

        // Temizle butonu
        this.elements.clearBtn.addEventListener('click', () => {
            this.clearResult();
        });
    }

    updateParamHint() {
        const type = this.elements.queryType.value;
        if (!type) {
            this.elements.paramHint.textContent = 'Önce bir sorgu türü seçin';
            return;
        }

        const queryType = this.queryTypes[type];
        let hint = queryType.paramLabel || 'Sorgu değerini girin';
        
        // Ad soyad sorguları için ek bilgi
        if (queryType.allowName) {
            hint += ' (TC ile sorgulama için 11 hane, isim ile sorgulama için ad soyad yazın)';
        } else if (queryType.param === 'tc') {
            hint = 'TC Kimlik Numarası (11 haneli)';
        } else if (queryType.param === 'tel') {
            hint = 'Telefon Numarası (10 haneli, başında 0 yok)';
        }

        this.elements.paramHint.textContent = hint;
        this.elements.queryParam.placeholder = hint;
    }

    updateButtonState() {
        const type = this.elements.queryType.value;
        const param = this.elements.queryParam.value.trim();
        this.elements.sendBtn.disabled = !type || !param;
    }

    async executeQuery() {
        const type = this.elements.queryType.value;
        const param = this.elements.queryParam.value.trim();

        if (!type || !param) {
            this.showToast('Lütfen sorgu türü ve parametre girin', 'error');
            return;
        }

        const queryType = this.queryTypes[type];
        
        // Proxy üzerinden
        let url;
        if (this.useProxy) {
            // PHP proxy.php formatı: ?endpoint=dosya.php&param=değer
            const paramKey = queryType.param;
            url = `${this.proxyEndpoint}?endpoint=${encodeURIComponent(queryType.file)}&${paramKey}=${encodeURIComponent(param)}`;
        } else {
            // Direkt API
            url = `${this.apiBase}/${queryType.file}?${queryType.param}=${encodeURIComponent(param)}`;
        }

        // UI durumu
        this.showLoading();
        this.elements.sendBtn.disabled = true;
        this.elements.sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sorgulanıyor...';

        try {
            const startTime = Date.now();
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json, text/plain, */*'
                }
            });

            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const text = await response.text();
            let data;
            
            // JSON mı değil mi kontrol et
            try {
                data = JSON.parse(text);
                data = JSON.stringify(data, null, 2);
            } catch {
                data = text;
            }

            this.showResult(type, param, data, elapsed);
            this.addToHistory(type, param);
            this.showToast('Sorgu başarıyla tamamlandı', 'success');

        } catch (error) {
            this.showError(`Sorgu hatası: ${error.message}`);
            this.showToast('Sorgu başarısız oldu', 'error');
        } finally {
            this.elements.sendBtn.disabled = false;
            this.elements.sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Sorgula';
        }
    }

    showLoading() {
        this.elements.resultPlaceholder.style.display = 'none';
        this.elements.resultContent.style.display = 'none';
        this.elements.errorMessage.style.display = 'none';
        this.elements.loadingSpinner.style.display = 'flex';
    }

    showResult(type, param, data, elapsed) {
        this.elements.loadingSpinner.style.display = 'none';
        this.elements.errorMessage.style.display = 'none';
        
        const queryType = this.queryTypes[type];
        this.elements.resultType.textContent = `${queryType.icon} ${queryType.label} [${param}]`;
        this.elements.resultTime.textContent = `${elapsed}s`;
        this.elements.resultData.textContent = data;
        
        this.elements.resultContent.style.display = 'block';
    }

    showError(message) {
        this.elements.loadingSpinner.style.display = 'none';
        this.elements.resultContent.style.display = 'none';
        this.elements.resultPlaceholder.style.display = 'none';
        
        this.elements.errorText.textContent = message;
        this.elements.errorMessage.style.display = 'flex';
    }

    clearResult() {
        this.elements.resultContent.style.display = 'none';
        this.elements.errorMessage.style.display = 'none';
        this.elements.loadingSpinner.style.display = 'none';
        this.elements.resultPlaceholder.style.display = 'flex';
    }

    async copyResult() {
        const data = this.elements.resultData.textContent;
        if (!data) {
            this.showToast('Kopyalanacak veri yok', 'error');
            return;
        }

        try {
            await navigator.clipboard.writeText(data);
            this.showToast('Sonuç panoya kopyalandı', 'success');
        } catch {
            // Fallback
            const textarea = document.createElement('textarea');
            textarea.value = data;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            this.showToast('Sonuç panoya kopyalandı', 'success');
        }
    }

    addToHistory(type, param) {
        const queryType = this.queryTypes[type];
        const entry = {
            type,
            label: queryType.label,
            icon: queryType.icon,
            param,
            time: new Date().toLocaleString('tr-TR')
        };

        this.history.unshift(entry);
        if (this.history.length > 20) {
            this.history.pop();
        }

        localStorage.setItem('queryHistory', JSON.stringify(this.history));
        this.renderHistory();
    }

    renderHistory() {
        if (this.history.length === 0) {
            this.elements.historyList.innerHTML = '<p class="history-empty">Henüz sorgu yapılmadı</p>';
            return;
        }

        this.elements.historyList.innerHTML = this.history.map((entry, index) => `
            <div class="history-item" data-index="${index}">
                <div class="history-item-info">
                    <span class="history-item-type">${entry.icon} ${entry.label}</span>
                    <span class="history-item-param">${entry.param}</span>
                </div>
                <span class="history-item-time">${entry.time}</span>
            </div>
        `).join('');

        // Geçmiş öğelerine tıklama
        this.elements.historyList.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => {
                const index = parseInt(item.dataset.index);
                const entry = this.history[index];
                this.elements.queryType.value = entry.type;
                this.elements.queryParam.value = entry.param;
                this.updateParamHint();
                this.updateButtonState();
                this.executeQuery();
            });
        });
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-times-circle',
            info: 'fa-info-circle'
        };
        
        toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${message}`;
        this.elements.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// Uygulamayı başlat
document.addEventListener('DOMContentLoaded', () => {
    new QueryPanel();
});
