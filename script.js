// API Proxy URL - Railway'de /api/proxy, Node.js (port 3000) /api/proxy, PHP server proxy.php
const API_BASE = window.location.port === '3000' || window.location.port === '8080'
    ? '/api/proxy'
    : 'proxy.php';

// Sorgu türleri ve parametre yapılandırması
const queryTypes = {
    tc: {
        label: 'TC Sorgu',
        icon: 'fa-id-card',
        endpoint: 'tcpro.php',
        params: { tc: '' },
        placeholder: 'TC Kimlik Numarası giriniz...',
        maxLength: 11,
        desc: 'TC Kimlik numarası ile sorgulama yapın',
        fields: ['TC', 'ADI', 'SOYADI', 'DOGUMTARIHI', 'NUFUSIL', 'NUFUSILCE', 'ANNEADI', 'ANNETC', 'BABAADI', 'BABATC', 'UYRUK']
    },
    tcpro: {
        label: 'TC Profil',
        icon: 'fa-user',
        endpoint: 'tcpro.php',
        params: { tc: '' },
        placeholder: 'TC Kimlik Numarası giriniz...',
        maxLength: 11,
        desc: 'TC Kimlik numarası ile detaylı profil sorgulaması yapın',
        fields: ['TC', 'ADI', 'SOYADI', 'DOGUMTARIHI', 'NUFUSIL', 'NUFUSILCE', 'ANNEADI', 'ANNETC', 'BABAADI', 'BABATC', 'UYRUK']
    },
    adisoyadi: {
        label: 'Ad Soyad',
        icon: 'fa-signature',
        endpoint: 'adsoyad101.php',
        params: { ad: '', soyad: '' },
        placeholder: 'Ad giriniz...',
        maxLength: 50,
        secondPlaceholder: 'Soyad giriniz...',
        desc: 'Ad ve soyad ile sorgulama yapın',
        fields: ['TC', 'ADI', 'SOYADI', 'DOGUMTARIHI', 'NUFUSIL', 'NUFUSILCE', 'ANNEADI', 'ANNETC', 'BABAADI', 'BABATC', 'UYRUK'],
        hasFilter: true
    },
    gsm: {
        label: 'GSM Sorgu',
        icon: 'fa-mobile',
        endpoint: 'gsm.php',
        params: { gsm: '' },
        placeholder: 'Telefon numarası giriniz...',
        maxLength: 20,
        desc: 'Telefon numarası ile sorgulama yapın',
        fields: ['ID', 'TC', 'GSM']
    },
    aile: {
        label: 'Aile Sorgu',
        icon: 'fa-people-group',
        endpoint: 'aile.php',
        params: { tc: '' },
        placeholder: 'TC Kimlik Numarası giriniz...',
        maxLength: 11,
        desc: 'TC Kimlik numarası ile aile bireylerini sorgulayın',
        fields: ['TC', 'AD', 'SOYAD', 'DOGUMTARIHI', 'ANNEADI', 'ANNETC', 'BABAADI', 'BABATC', 'ADRESIL', 'ADRESILCE', 'GSM', 'CINSIYET', 'AILESIRANO', 'BIREYSIRANO']
    },
    sulale: {
        label: 'Sülale Sorgu',
        icon: 'fa-tree',
        endpoint: 'sülaleaq.php',
        params: { tc: '' },
        placeholder: 'TC Kimlik Numarası giriniz...',
        maxLength: 11,
        desc: 'TC Kimlik numarası ile sülale bireylerini sorgulayın',
        fields: ['YAKINLIK', 'TC', 'AD', 'SOYAD', 'DOGUMTARIHI', 'ADRESIL', 'ADRESILCE', 'ANNEADI', 'BABAADI', 'BABATC', 'UYRUK'],
        isDirectArray: true
    },
    adres: {
        label: 'Adres Sorgu',
        icon: 'fa-location-dot',
        endpoint: 'adres.php',
        params: { tc: '' },
        placeholder: 'TC Kimlik Numarası giriniz...',
        maxLength: 11,
        desc: 'TC Kimlik numarası ile adres sorgulaması yapın',
        fields: ['TC', 'ADI', 'SOYADI', 'DOGUMTARIHI', 'NUFUSIL', 'NUFUSILCE', 'ANNEADI', 'ANNETC', 'BABAADI', 'BABATC', 'UYRUK'],
        isAddressQuery: true
    }
};

const fieldLabels = {
    'TC': 'TC Kimlik No',
    'ADI': 'Adı',
    'SOYADI': 'Soyadı',
    'AD': 'Adı',
    'SOYAD': 'Soyadı',
    'DOGUMTARIHI': 'Doğum Tarihi',
    'YAS': 'Yaş',
    'NUFUSIL': 'Nüfus İli',
    'NUFUSILCE': 'Nüfus İlçesi',
    'ANNEADI': 'Anne Adı',
    'ANNETC': 'Anne TC',
    'BABAADI': 'Baba Adı',
    'BABATC': 'Baba TC',
    'UYRUK': 'Uyruk',
    'ID': 'ID',
    'GSM': 'GSM',
    'ADRESIL': 'Adres İli',
    'ADRESILCE': 'Adres İlçesi',
    'CINSIYET': 'Cinsiyet',
    'AILESIRANO': 'Aile Sıra No',
    'BIREYSIRANO': 'Birey Sıra No',
    'YAKINLIK': 'Yakınlık Derecesi',
    'BABAATC': 'Baba ATC'
};

let currentType = 'tc';
let secondInput = null;
let currentData = [];
let currentConfig = null;

// DOM Elements
const menuBtns = document.querySelectorAll('.menu-btn:not([disabled])');
const menuToggle = document.getElementById('menuToggle');
const sidebar = document.getElementById('sidebar');
const queryInput = document.getElementById('queryInput');
const searchBtn = document.getElementById('searchBtn');
const clearBtn = document.getElementById('clearBtn');
const resultCard = document.getElementById('resultCard');
const resultContent = document.getElementById('resultContent');
const resultCount = document.getElementById('resultCount');
const loadingOverlay = document.getElementById('loadingOverlay');
const inputWrapper = document.getElementById('inputWrapper');
const filterArea = document.getElementById('filterArea');
const pageTitle = document.getElementById('pageTitle');
const pageDesc = document.getElementById('pageDesc');

// Mobil menü toggle
menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
});

// Menü dışına tıklayınca kapat
document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768) {
        if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    }
});

// Sorgu tipi değiştirme
menuBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        menuBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentType = btn.dataset.type;
        
        // Mobil menüyü kapat
        if (window.innerWidth <= 768) {
            sidebar.classList.remove('open');
        }
        
        updateInputField();
        resultCard.style.display = 'none';
        filterArea.style.display = 'none';
        currentData = [];
    });
});

// Input alanını güncelle
function updateInputField() {
    const config = queryTypes[currentType];
    if (!config) return;
    
    // Sayfa başlığını güncelle
    pageTitle.textContent = config.label;
    pageDesc.textContent = config.desc || '';
    
    if (secondInput) {
        secondInput.remove();
        secondInput = null;
    }

    queryInput.maxLength = config.maxLength;
    queryInput.placeholder = config.placeholder;
    queryInput.value = '';
    clearBtn.classList.remove('visible');

    // Input icon'u güncelle
    const icon = inputWrapper.querySelector('.input-icon');
    if (icon) {
        icon.className = `fas ${config.icon} input-icon`;
    }

    if (currentType === 'adisoyadi') {
        secondInput = document.createElement('input');
        secondInput.type = 'text';
        secondInput.id = 'secondInput';
        secondInput.placeholder = config.secondPlaceholder;
        secondInput.maxLength = 50;
        secondInput.style.cssText = `
            width: 100%;
            padding: 16px 16px 16px 48px;
            background: var(--bg-input);
            border: 1px solid var(--border-color);
            border-radius: var(--radius-sm);
            color: var(--text-primary);
            font-size: 15px;
            transition: all 0.3s ease;
            outline: none;
            margin-top: 10px;
        `;
        
        inputWrapper.appendChild(secondInput);
        
        secondInput.addEventListener('focus', () => {
            secondInput.style.borderColor = 'var(--accent)';
            secondInput.style.boxShadow = '0 0 20px var(--accent-glow)';
        });
        
        secondInput.addEventListener('blur', () => {
            secondInput.style.borderColor = 'var(--border-color)';
            secondInput.style.boxShadow = 'none';
        });
        
        secondInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') performSearch();
        });
    }
}

// Input olayları
queryInput.addEventListener('input', () => {
    clearBtn.classList.toggle('visible', queryInput.value.length > 0);
});

queryInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') performSearch();
});

clearBtn.addEventListener('click', () => {
    queryInput.value = '';
    clearBtn.classList.remove('visible');
    queryInput.focus();
});

searchBtn.addEventListener('click', performSearch);

// Sorgu yap
async function performSearch() {
    const config = queryTypes[currentType];
    if (!config) return;
    
    let value = queryInput.value.trim();
    
    if (!value) {
        showError('Lütfen sorgu değeri giriniz.');
        queryInput.focus();
        return;
    }

    let secondValue = '';
    if (currentType === 'adisoyadi' && secondInput) {
        secondValue = secondInput.value.trim();
        if (!secondValue) {
            showError('Lütfen soyad giriniz.');
            secondInput.focus();
            return;
        }
    }

    if ((currentType === 'tc' || currentType === 'tcpro' || currentType === 'aile' || currentType === 'sulale' || currentType === 'adres') && 
        (value.length !== 11 || !/^\d{11}$/.test(value))) {
        showError('Geçerli bir TC Kimlik Numarası giriniz (11 haneli).');
        queryInput.focus();
        return;
    }

    loadingOverlay.classList.add('active');
    searchBtn.disabled = true;
    filterArea.style.display = 'none';

    try {
        const params = new URLSearchParams();
        
        if (currentType === 'adisoyadi') {
            params.append('ad', value);
            params.append('soyad', secondValue);
        } else if (currentType === 'gsm') {
            params.append('gsm', value);
        } else {
            params.append('tc', value);
        }

        const url = `${API_BASE}?endpoint=${config.endpoint}&${params.toString()}`;
        
        const response = await fetch(url);
        const data = await response.json();

        // Sülale sorgusu - direkt array döndürür
        if (config.isDirectArray && Array.isArray(data)) {
            if (data.length > 0) {
                currentData = data;
                currentConfig = config;
                displayResults(data, config);
            } else {
                showNoResults();
            }
        }
        // Adres sorgusu - özel format
        else if (config.isAddressQuery && data.success && data.kendisi) {
            displayAddressResult(data);
        }
        // Normal sorgu - data array
        else if (data.success && data.data && data.data.length > 0) {
            currentData = data.data;
            currentConfig = config;
            displayResults(data.data, config);
        }
        // Normal sorgu - results array
        else if (data.success && data.results && data.results.length > 0) {
            currentData = data.results;
            currentConfig = config;
            displayResults(data.results, config);
        }
        // Sülale sorgusu - success wrapper içinde array
        else if (data.success && Array.isArray(data.data)) {
            currentData = data.data;
            currentConfig = config;
            displayResults(data.data, config);
        }
        // API başarısız ama mesaj varsa
        else if (data.success === false && data.message) {
            showError(data.message);
        }
        // API hata mesajı varsa göster
        else if (data.error) {
            showError('API Hatası: ' + data.error);
        }
        else if (data.message) {
            showError(data.message);
        }
        else {
            showNoResults();
        }
    } catch (error) {
        console.error('Sorgu hatası:', error);
        // Detaylı hata mesajı
        let errorMsg = 'Sorgu sırasında bir hata oluştu. Lütfen tekrar deneyin.';
        if (error instanceof TypeError && error.message === 'Failed to fetch') {
            errorMsg = 'Sunucuya bağlanılamadı. Proxy sunucusu çalışmıyor olabilir.';
        } else if (error.message) {
            errorMsg = 'Hata: ' + error.message;
        }
        showError(errorMsg);
    } finally {
        loadingOverlay.classList.remove('active');
        searchBtn.disabled = false;
    }
}

// Adres sorgusu sonuç gösterimi
function displayAddressResult(data) {
    resultCard.style.display = 'block';
    filterArea.style.display = 'none';
    
    const kisi = data.kendisi;
    const aileUyeleri = data.evsizoclar || [];
    
    let html = '<div class="result-item" style="border-color: var(--accent);">';
    html += '<h3 style="color: var(--accent); margin-bottom: 15px; font-size: 16px;"><i class="fas fa-user"></i> Kişi Bilgileri</h3>';
    
    const addressFields = [
        { label: 'TC Kimlik No', value: kisi.KimlikNo, highlight: true },
        { label: 'Ad Soyad', value: kisi.AdSoyad, highlight: true },
        { label: 'Doğum Yeri', value: kisi.DogumYeri },
        { label: 'Vergi Numarası', value: kisi.VergiNumarasi },
        { label: 'İkametgah Adresi', value: kisi.Ikametgah, highlight: true }
    ];
    
    addressFields.forEach(field => {
        if (field.value) {
            html += `
                <div class="field">
                    <span class="field-label">${field.label}</span>
                    <span class="field-value ${field.highlight ? 'highlight' : ''}">${field.value}</span>
                </div>
            `;
        }
    });
    
    html += '</div>';
    
    if (aileUyeleri.length > 0) {
        html += '<h3 style="color: var(--accent); margin: 20px 0 15px; font-size: 16px;"><i class="fas fa-people-group"></i> Aile Üyeleri (' + aileUyeleri.length + ')</h3>';
        
        aileUyeleri.forEach(uye => {
            html += '<div class="result-item">';
            const uyeFields = [
                { label: 'TC Kimlik No', value: uye.KimlikNo, highlight: true },
                { label: 'Ad Soyad', value: uye.AdSoyad, highlight: true },
                { label: 'Doğum Yeri', value: uye.DogumYeri },
                { label: 'Vergi Numarası', value: uye.VergiNumarasi },
                { label: 'İkametgah', value: uye.Ikametgah }
            ];
            
            uyeFields.forEach(field => {
                if (field.value) {
                    html += `
                        <div class="field">
                            <span class="field-label">${field.label}</span>
                            <span class="field-value ${field.highlight ? 'highlight' : ''}">${field.value}</span>
                        </div>
                    `;
                }
            });
            
            html += '</div>';
        });
    }
    
    resultContent.innerHTML = html;
    resultCount.textContent = `${1 + aileUyeleri.length} kayıt (1 kişi + ${aileUyeleri.length} aile üyesi)`;
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Doğum tarihinden yaş hesapla
function calculateAge(dogumTarihi) {
    if (!dogumTarihi) return null;
    let parts = dogumTarihi.split(/[.\-/]/);
    if (parts.length !== 3) return null;
    
    let gun, ay, yil;
    if (parts[0].length === 4) {
        yil = parseInt(parts[0]);
        ay = parseInt(parts[1]) - 1;
        gun = parseInt(parts[2]);
    } else {
        gun = parseInt(parts[0]);
        ay = parseInt(parts[1]) - 1;
        yil = parseInt(parts[2]);
    }
    
    if (isNaN(gun) || isNaN(ay) || isNaN(yil)) return null;
    
    const dogum = new Date(yil, ay, gun);
    const bugun = new Date();
    let yas = bugun.getFullYear() - dogum.getFullYear();
    const ayFark = bugun.getMonth() - dogum.getMonth();
    if (ayFark < 0 || (ayFark === 0 && bugun.getDate() < dogum.getDate())) {
        yas--;
    }
    return yas;
}

// Veriye ek alanlar ekle (yaş)
function enrichData(item) {
    const enriched = { ...item };
    const yas = calculateAge(item.DOGUMTARIHI || item.DogumTarihi);
    if (yas !== null) {
        enriched.YAS = yas;
    }
    return enriched;
}

// Sonuçları göster
function displayResults(data, config) {
    resultCard.style.display = 'block';
    
    const enrichedData = data.map(item => enrichData(item));
    
    if (config.hasFilter) {
        buildFilterUI(enrichedData, config);
        filterArea.style.display = 'block';
    } else {
        filterArea.style.display = 'none';
    }
    
    resultCount.textContent = `${enrichedData.length} kayıt`;

    if (enrichedData.length === 1) {
        displaySingleResult(enrichedData[0], config);
    } else {
        displayTableResult(enrichedData, config);
    }

    resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Filtre UI oluştur
function buildFilterUI(data, config) {
    const iller = [...new Set(data.map(item => item.NUFUSIL || item.ADRESIL).filter(Boolean))].sort();
    const ilceler = [...new Set(data.map(item => item.NUFUSILCE || item.ADRESILCE).filter(Boolean))].sort();
    
    let html = `
        <div class="filter-container">
            <div class="filter-header">
                <i class="fas fa-filter"></i>
                <span>Filtrele</span>
            </div>
            <div class="filter-row">
                <div class="filter-group">
                    <label for="filterIl">İl</label>
                    <select id="filterIl" class="filter-select">
                        <option value="">Tüm İller</option>
                        ${iller.map(il => `<option value="${il}">${il}</option>`).join('')}
                    </select>
                </div>
                <div class="filter-group">
                    <label for="filterIlce">İlçe</label>
                    <select id="filterIlce" class="filter-select">
                        <option value="">Tüm İlçeler</option>
                        ${ilceler.map(ilce => `<option value="${ilce}">${ilce}</option>`).join('')}
                    </select>
                </div>
                <div class="filter-group">
                    <label for="filterYasAralik">Yaş Aralığı</label>
                    <select id="filterYasAralik" class="filter-select">
                        <option value="">Tüm Yaşlar</option>
                        <option value="0-18">0-18</option>
                        <option value="18-25">18-25</option>
                        <option value="26-35">26-35</option>
                        <option value="36-50">36-50</option>
                        <option value="51-65">51-65</option>
                        <option value="65+">65+</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label for="filterCinsiyet">Cinsiyet</label>
                    <select id="filterCinsiyet" class="filter-select">
                        <option value="">Tümü</option>
                        <option value="Erkek">Erkek</option>
                        <option value="Kadın">Kadın</option>
                    </select>
                </div>
                <div class="filter-group filter-actions">
                    <label>&nbsp;</label>
                    <button id="applyFilterBtn" class="filter-btn">
                        <i class="fas fa-search"></i> Filtrele
                    </button>
                    <button id="resetFilterBtn" class="filter-btn filter-btn-reset">
                        <i class="fas fa-undo"></i> Sıfırla
                    </button>
                </div>
            </div>
        </div>
    `;
    
    filterArea.innerHTML = html;
    
    document.getElementById('applyFilterBtn').addEventListener('click', applyFilters);
    document.getElementById('resetFilterBtn').addEventListener('click', resetFilters);
    
    document.querySelectorAll('.filter-select').forEach(sel => {
        sel.addEventListener('change', applyFilters);
    });
}

// Filtreleri uygula
function applyFilters() {
    const il = document.getElementById('filterIl').value;
    const ilce = document.getElementById('filterIlce').value;
    const yasAralik = document.getElementById('filterYasAralik').value;
    const cinsiyet = document.getElementById('filterCinsiyet').value;
    
    let filtered = [...currentData];
    
    if (il) {
        filtered = filtered.filter(item => (item.NUFUSIL || item.ADRESIL) === il);
    }
    if (ilce) {
        filtered = filtered.filter(item => (item.NUFUSILCE || item.ADRESILCE) === ilce);
    }
    if (cinsiyet) {
        filtered = filtered.filter(item => item.CINSIYET === cinsiyet);
    }
    
    if (yasAralik) {
        filtered = filtered.filter(item => {
            const yas = calculateAge(item.DOGUMTARIHI || item.DogumTarihi);
            if (yas === null) return false;
            const [min, max] = yasAralik.replace('+', '-999').split('-').map(Number);
            return yas >= min && yas <= max;
        });
    }
    
    const enrichedFiltered = filtered.map(item => enrichData(item));
    resultCount.textContent = `${enrichedFiltered.length} kayıt (filtrelenmiş)`;
    
    if (enrichedFiltered.length === 1) {
        displaySingleResult(enrichedFiltered[0], currentConfig);
    } else {
        displayTableResult(enrichedFiltered, currentConfig);
    }
}

// Filtreleri sıfırla
function resetFilters() {
    document.getElementById('filterIl').value = '';
    document.getElementById('filterIlce').value = '';
    document.getElementById('filterYasAralik').value = '';
    document.getElementById('filterCinsiyet').value = '';
    
    const enrichedData = currentData.map(item => enrichData(item));
    resultCount.textContent = `${enrichedData.length} kayıt`;
    
    if (enrichedData.length === 1) {
        displaySingleResult(enrichedData[0], currentConfig);
    } else {
        displayTableResult(enrichedData, currentConfig);
    }
}

// Tek sonuç gösterimi
function displaySingleResult(item, config) {
    let html = '<div class="result-item">';
    
    const allFields = [...config.fields];
    if (item.YAS !== undefined) allFields.push('YAS');
    
    const uniqueFields = [...new Set(allFields)];
    
    uniqueFields.forEach(field => {
        if (item[field] !== undefined && item[field] !== null && item[field] !== '') {
            const isHighlight = field === 'TC' || field === 'GSM' || field === 'YAS';
            let value = item[field];
            
            html += `
                <div class="field">
                    <span class="field-label">${fieldLabels[field] || field}</span>
                    <span class="field-value ${isHighlight ? 'highlight' : ''}">${value}</span>
                </div>
            `;
        }
    });
    
    html += '</div>';
    resultContent.innerHTML = html;
}

// Tablo sonuç gösterimi
function displayTableResult(data, config) {
    let displayFields = [...config.fields];
    
    const hasYas = data.some(item => item.YAS !== undefined);
    if (hasYas) displayFields.push('YAS');

    let html = '<div class="table-wrapper"><table class="result-table"><thead><tr>';
    
    displayFields.forEach(field => {
        html += `<th>${fieldLabels[field] || field}</th>`;
    });
    
    html += '</tr></thead><tbody>';
    
    data.forEach(item => {
        html += '<tr>';
        displayFields.forEach(field => {
            let value = item[field] !== undefined && item[field] !== null && item[field] !== '' ? item[field] : '-';
            
            let cellStyle = '';
            if (field === 'YAS' && value !== '-') cellStyle = 'style="font-weight: bold; color: #fff;"';
            
            html += `<td ${cellStyle}>${value}</td>`;
        });
        html += '</tr>';
    });
    
    html += '</tbody></table></div>';
    resultContent.innerHTML = html;
}

// Hata göster
function showError(message) {
    resultCard.style.display = 'block';
    filterArea.style.display = 'none';
    resultCount.textContent = 'Hata';
    resultContent.innerHTML = `
        <div class="error-message">
            <i class="fas fa-exclamation-circle"></i>
            <span>${message}</span>
        </div>
    `;
}

// Sonuç bulunamadı
function showNoResults() {
    resultCard.style.display = 'block';
    filterArea.style.display = 'none';
    resultCount.textContent = '0 kayıt';
    resultContent.innerHTML = `
        <div class="no-results">
            <i class="fas fa-search"></i>
            <p>Sonuç bulunamadı.</p>
        </div>
    `;
}

// Başlangıç
updateInputField();
