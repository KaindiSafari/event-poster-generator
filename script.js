const canvas = document.getElementById('posterCanvas');
const ctx = canvas.getContext('2d');
const generateBtn = document.getElementById('generateBtn');
const downloadBtn = document.getElementById('downloadBtn');

// ===== NO API KEYS NEEDED - USING SERVERLESS FUNCTIONS =====
// Keys are stored securely in Vercel environment variables

// ===== CONFIGURATION =====
const posterSizes = {
    'print': { width: 800, height: 1200 },
    'instagram-post': { width: 1080, height: 1080 },
    'instagram-story': { width: 1080, height: 1920 },
    'facebook': { width: 1920, height: 1080 },
    'a4': { width: 2480, height: 3508 }
};

const templateFonts = {
    modern: 'Arial, "Helvetica Neue", sans-serif',
    bold: '"Arial Black", Impact, sans-serif',
    minimal: 'Arial, "Century Gothic", sans-serif',
    retro: '"Courier New", Courier, monospace'
};

const titleFonts = {
    clean: 'Arial, "Helvetica Neue", sans-serif',
    editorial: 'Georgia, "Times New Roman", serif',
    display: 'Impact, "Arial Black", sans-serif',
    rounded: '"Trebuchet MS", Arial, sans-serif',
    mono: '"Courier New", Courier, monospace'
};

const themeLabels = {
    modern: { name: 'Modern', description: 'Clean & balanced' },
    bold: { name: 'Bold', description: 'Bright & energetic' },
    minimal: { name: 'Minimal', description: 'Simple & calm' },
    retro: { name: 'Retro', description: 'Vintage & playful' },
    festival: { name: 'Festival', description: 'Colorful & lively' },
    elegant: { name: 'Elegant', description: 'Classic & refined' },
    nature: { name: 'Nature', description: 'Earthy & peaceful' }
};

const templates = {
    modern: {
        bgColor: '#FFFFFF',
        primaryColor: '#2D3436',
        accentColor: '#6C5CE7',
        gradientStart: '#A29BFE',
        gradientEnd: '#6C5CE7',
        textColor: '#FFFFFF'
    },
    bold: {
        bgColor: '#FFF9E6',
        primaryColor: '#FF6B6B',
        accentColor: '#4ECDC4',
        secondaryColor: '#FFE66D',
        textColor: '#2C3E50'
    },
    minimal: {
        bgColor: '#F8F9FA',
        primaryColor: '#2C3E50',
        accentColor: '#E74C3C',
        lineColor: '#BDC3C7',
        textColor: '#2C3E50'
    },
    retro: {
        bgColor: '#FFF4E6',
        primaryColor: '#FF6B9D',
        secondaryColor: '#FFD93D',
        accentColor: '#6BCF7F',
        textColor: '#2C3E50'
    },
    festival: {
        bgColor: '#FFF1E8',
        primaryColor: '#713D91',
        secondaryColor: '#FFB627',
        accentColor: '#F05D5E',
        textColor: '#FFFFFF'
    },
    elegant: {
        bgColor: '#FBF7F1',
        primaryColor: '#332D2A',
        secondaryColor: '#E8DED2',
        accentColor: '#9A7248',
        textColor: '#332D2A'
    },
    nature: {
        bgColor: '#173B2F',
        primaryColor: '#173B2F',
        secondaryColor: '#DCE7D2',
        accentColor: '#A8C686',
        textColor: '#FFFFFF'
    }
};

let uploadedImage = null;
let textPositionOffset = 0;
let userAccentColor = null;
let titleFontChoice = 'clean';
let qrRenderGeneration = 0;
let qrRenderPromise = Promise.resolve();
let imageSearchPage = 1;
let imageSearchHasMore = false;
let imageSearchRequestId = 0;
const templateAccentDefaults = {
    modern: '#6C5CE7',
    bold: '#FF6B6B',
    minimal: '#E74C3C',
    retro: '#FF6B9D',
    festival: '#F05D5E',
    elegant: '#9A7248',
    nature: '#A8C686'
};

function getEventTitleFont() {
    return titleFonts[titleFontChoice] || titleFonts.clean;
}

function updateThemeChoices() {
    const container = document.getElementById('themeChoices');
    const templateSelect = document.getElementById('template');
    if (!container || !templateSelect) return;

    const existingCards = container.querySelectorAll('.theme-card');
    if (existingCards.length === Object.keys(themeLabels).length) {
        existingCards.forEach(button => {
            button.setAttribute('aria-pressed', String(templateSelect.value === button.dataset.themeId));
        });
        return;
    }

    container.replaceChildren();
    Object.entries(themeLabels).forEach(([id, theme]) => {
        const colors = templates[id];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-card';
        button.dataset.themeId = id;
        button.setAttribute('aria-pressed', String(templateSelect.value === id));
        button.setAttribute('aria-label', `${theme.name}: ${theme.description}`);
        button.addEventListener('click', () => {
            templateSelect.value = id;
            templateSelect.dispatchEvent(new Event('change', { bubbles: true }));
        });

        const swatch = document.createElement('span');
        swatch.className = 'theme-swatch';
        swatch.style.background = `linear-gradient(145deg, ${colors.bgColor} 15%, ${colors.accentColor} 85%)`;

        const copy = document.createElement('span');
        copy.className = 'theme-card-copy';
        const name = document.createElement('strong');
        name.textContent = theme.name;
        const description = document.createElement('small');
        description.textContent = theme.description;
        copy.append(name, description);
        button.append(swatch, copy);
        container.appendChild(button);
    });
}

// ===== TOAST NOTIFICATIONS =====
function showToast(message, type = 'info') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ===== DEBOUNCE UTILITY =====
function debounce(fn, delay) {
    let timer;
    return function(...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

// ===== DRAFT AUTO-SAVE =====
function saveDraft() {
    const draft = {
        eventName: document.getElementById('eventName').value,
        eventDate: document.getElementById('eventDate').value,
        eventTime: document.getElementById('eventTime').value,
        eventLocation: document.getElementById('eventLocation').value,
        eventDetails: document.getElementById('eventDetails').value,
        template: document.getElementById('template').value,
        titleFont: titleFontChoice,
        posterSize: document.getElementById('posterSize').value,
        accentColor: userAccentColor,
        textPosition: textPositionOffset,
        qrValue: document.getElementById('qrValue').value,
        qrLabel: document.getElementById('qrLabel').value,
        qrPosition: document.getElementById('qrPosition').value,
        qrSize: document.getElementById('qrSize').value,
        qrX: document.getElementById('qrX').value,
        qrY: document.getElementById('qrY').value,
    };
    localStorage.setItem('eventPosterDraft', JSON.stringify(draft));
}

function loadDraft() {
    const raw = localStorage.getItem('eventPosterDraft');
    if (!raw) return false;
    let draft;
    try {
        draft = JSON.parse(raw);
    } catch (error) {
        console.error('Unable to restore draft:', error);
        localStorage.removeItem('eventPosterDraft');
        return false;
    }
    if (!draft.eventName && !draft.qrValue) return false;

    ['eventName','eventDate','eventTime','eventLocation','eventDetails','template','posterSize'].forEach(id => {
        const el = document.getElementById(id);
        if (el && draft[id] && (id !== 'template' || templates[draft[id]])) el.value = draft[id];
    });
    titleFontChoice = titleFonts[draft.titleFont] ? draft.titleFont : 'clean';
    document.getElementById('titleFont').value = titleFontChoice;
    updateThemeChoices();

    const size = posterSizes[draft.posterSize] || posterSizes['print'];
    canvas.width = size.width;
    canvas.height = size.height;

    if (templates[draft.template]) {
        const accent = typeof draft.accentColor === 'string' &&
            /^#[0-9a-f]{6}$/i.test(draft.accentColor)
            ? draft.accentColor
            : templateAccentDefaults[draft.template];
        userAccentColor = accent;
        const picker = document.getElementById('accentColor');
        if (picker) picker.value = accent;

        const position = Number.isInteger(draft.textPosition)
            ? Math.max(-200, Math.min(200, draft.textPosition))
            : 0;
        textPositionOffset = position;
        const slider = document.getElementById('textPositionSlider');
        if (slider) slider.value = String(position);
        const positionValue = document.getElementById('textPositionValue');
        if (positionValue) positionValue.textContent = String(position);
    }

    ['qrValue', 'qrLabel', 'qrPosition', 'qrSize', 'qrX', 'qrY'].forEach(id => {
        const element = document.getElementById(id);
        if (element && typeof draft[id] === 'string') element.value = draft[id];
    });
    updateQrCustomPositionControls();

    const clearBtn = document.getElementById('clearDraft');
    if (clearBtn) clearBtn.style.display = 'inline-block';

    showToast('Draft restored from last session', 'info');
    generatePoster();
    return true;
}

function clearDraft() {
    localStorage.removeItem('eventPosterDraft');
    ['eventName','eventDate','eventTime','eventLocation','eventDetails'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    document.getElementById('template').value = 'modern';
    uploadedImage = null;
    userAccentColor = null;
    textPositionOffset = 0;
    document.getElementById('textPositionSlider').value = '0';
    document.getElementById('textPositionValue').textContent = '0';
    document.getElementById('accentColor').value = templateAccentDefaults.modern;
    document.getElementById('imagePreview').hidden = true;
    document.getElementById('imagePreview').removeAttribute('src');
    document.getElementById('imageUpload').value = '';
    titleFontChoice = 'clean';
    document.getElementById('titleFont').value = titleFontChoice;
    updateThemeChoices();
    document.getElementById('posterSize').value = 'print';
    document.getElementById('qrValue').value = '';
    document.getElementById('qrLabel').value = '';
    document.getElementById('qrPosition').value = 'bottom-right';
    document.getElementById('qrSize').value = 'medium';
    document.getElementById('qrX').value = '50';
    document.getElementById('qrY').value = '50';
    updateQrCustomPositionControls();
    document.getElementById('qrValidation').textContent = '';
    document.getElementById('qrValue').setAttribute('aria-invalid', 'false');
    canvas.width = posterSizes['print'].width;
    canvas.height = posterSizes['print'].height;
    document.getElementById('clearDraft').style.display = 'none';
    showToast('Draft cleared', 'info');
    drawWelcomeScreen();
}

// ===== BRAND KITS =====
const BRAND_KITS_KEY = 'eventPosterBrandKits';

function getBrandKits() {
    try {
        const parsed = JSON.parse(localStorage.getItem(BRAND_KITS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Unable to read brand kits:', error);
        return [];
    }
}

function setBrandKits(kits) {
    localStorage.setItem(BRAND_KITS_KEY, JSON.stringify(kits));
}

function getBrandKitSettings() {
    const template = document.getElementById('template').value;
    return {
        template,
        titleFont: titleFontChoice,
        accentColor: userAccentColor || templateAccentDefaults[template] || '#6C5CE7',
        posterSize: document.getElementById('posterSize').value,
        textPosition: textPositionOffset
    };
}

function applyBrandKitSettings(settings) {
    if (!settings || typeof settings !== 'object') return false;
    if (!templates[settings.template]) return false;
    if (!posterSizes[settings.posterSize]) return false;

    document.getElementById('template').value = settings.template;
    titleFontChoice = titleFonts[settings.titleFont] ? settings.titleFont : 'clean';
    document.getElementById('titleFont').value = titleFontChoice;
    document.getElementById('posterSize').value = settings.posterSize;
    updateThemeChoices();

    const position = Number.isInteger(settings.textPosition)
        ? Math.max(-200, Math.min(200, settings.textPosition))
        : 0;
    textPositionOffset = position;
    document.getElementById('textPositionSlider').value = String(position);
    document.getElementById('textPositionValue').textContent = String(position);

    const accent = typeof settings.accentColor === 'string' &&
        /^#[0-9a-f]{6}$/i.test(settings.accentColor)
        ? settings.accentColor
        : templateAccentDefaults[settings.template];
    userAccentColor = accent;
    document.getElementById('accentColor').value = accent;

    const size = posterSizes[settings.posterSize];
    canvas.width = size.width;
    canvas.height = size.height;

    if (document.getElementById('eventName').value.trim()) generatePoster();
    saveDraft();
    return true;
}

function refreshBrandKitSelect(selectedId = '') {
    const select = document.getElementById('brandKitSelect');
    if (!select) return;
    const kits = getBrandKits();
    select.innerHTML = '<option value="">Choose a brand kit</option>';

    kits.forEach(kit => {
        const option = document.createElement('option');
        option.value = kit.id;
        option.textContent = kit.name;
        select.appendChild(option);
    });

    if (selectedId && kits.some(kit => kit.id === selectedId)) {
        select.value = selectedId;
    }
}

function createBrandKitId() {
    return `brand-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function initializeBrandKits() {
    refreshBrandKitSelect();

    const select = document.getElementById('brandKitSelect');
    const nameInput = document.getElementById('brandKitName');

    if (select) {
        select.addEventListener('change', () => {
            const kit = getBrandKits().find(item => item.id === select.value);
            if (kit) nameInput.value = kit.name;
        });
    }

    const saveBtn = document.getElementById('saveBrandKit');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => {
            const name = nameInput.value.trim();
            if (!name) {
                showToast('Enter a name for your brand kit', 'error');
                nameInput.focus();
                return;
            }

            const kits = getBrandKits();
            const selectedId = select.value;
            const existing = kits.find(kit => kit.id === selectedId);

            if (existing) {
                existing.name = name;
                existing.settings = getBrandKitSettings();
                existing.updatedAt = new Date().toISOString();
                setBrandKits(kits);
                refreshBrandKitSelect(existing.id);
                showToast('Brand kit renamed and saved', 'success');
            } else {
                const kit = {
                    id: createBrandKitId(),
                    name,
                    settings: getBrandKitSettings(),
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                kits.push(kit);
                setBrandKits(kits);
                refreshBrandKitSelect(kit.id);
                nameInput.value = kit.name;
                showToast('Brand kit saved', 'success');
            }
        });
    }

    const applyBtn = document.getElementById('applyBrandKit');
    if (applyBtn) {
        applyBtn.addEventListener('click', () => {
            const kit = getBrandKits().find(item => item.id === select.value);
            if (!kit) {
                showToast('Choose a brand kit first', 'error');
                return;
            }
            if (applyBrandKitSettings(kit.settings)) {
                showToast(`Applied ${kit.name}`, 'success');
            } else {
                showToast('This brand kit contains unsupported settings', 'error');
            }
        });
    }

    const duplicateBtn = document.getElementById('duplicateBrandKit');
    if (duplicateBtn) {
        duplicateBtn.addEventListener('click', () => {
            const kits = getBrandKits();
            const kit = kits.find(item => item.id === select.value);
            if (!kit) {
                showToast('Choose a brand kit to duplicate', 'error');
                return;
            }
            const duplicate = {
                id: createBrandKitId(),
                name: `${kit.name} Copy`,
                settings: { ...kit.settings },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            kits.push(duplicate);
            setBrandKits(kits);
            refreshBrandKitSelect(duplicate.id);
            nameInput.value = duplicate.name;
            showToast('Brand kit duplicated', 'success');
        });
    }

    const deleteBtn = document.getElementById('deleteBrandKit');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            const kit = getBrandKits().find(item => item.id === select.value);
            if (!kit) {
                showToast('Choose a brand kit to delete', 'error');
                return;
            }
            if (!window.confirm(`Delete "${kit.name}"?`)) return;
            setBrandKits(getBrandKits().filter(item => item.id !== kit.id));
            refreshBrandKitSelect();
            nameInput.value = '';
            showToast('Brand kit deleted', 'success');
        });
    }

    const exportBtn = document.getElementById('exportBrandKit');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            const kit = getBrandKits().find(item => item.id === select.value);
            if (!kit) {
                showToast('Choose a brand kit to export', 'error');
                return;
            }
            const exportData = {
                format: 'event-poster-generator-brand-kit',
                version: 1,
                name: kit.name,
                settings: kit.settings
            };
            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${kit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand-kit'}.json`;
            link.click();
            URL.revokeObjectURL(url);
            showToast('Brand kit exported', 'success');
        });
    }

    const importButton = document.getElementById('importBrandKitButton');
    const importInput = document.getElementById('importBrandKit');
    if (importButton && importInput) {
        importButton.addEventListener('click', () => importInput.click());
        importInput.addEventListener('change', async () => {
            const file = importInput.files && importInput.files[0];
            if (!file) return;

            try {
                const data = JSON.parse(await file.text());
                if (data.format !== 'event-poster-generator-brand-kit' ||
                    data.version !== 1 ||
                    typeof data.name !== 'string' ||
                    !data.settings) {
                    throw new Error('Invalid brand kit format');
                }

                const settings = data.settings;
                if (!templates[settings.template] || !posterSizes[settings.posterSize]) {
                    throw new Error('Brand kit uses unsupported settings');
                }

                const kits = getBrandKits();
                const kit = {
                    id: createBrandKitId(),
                    name: data.name.trim().slice(0, 80) || 'Imported Brand Kit',
                    settings: {
                        template: settings.template,
                        titleFont: titleFonts[settings.titleFont] ? settings.titleFont : 'clean',
                        accentColor: /^#[0-9a-f]{6}$/i.test(settings.accentColor)
                            ? settings.accentColor
                            : templateAccentDefaults[settings.template],
                        posterSize: settings.posterSize,
                        textPosition: Number.isInteger(settings.textPosition)
                            ? Math.max(-200, Math.min(200, settings.textPosition))
                            : 0
                    },
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                kits.push(kit);
                setBrandKits(kits);
                refreshBrandKitSelect(kit.id);
                nameInput.value = kit.name;
                showToast('Brand kit imported', 'success');
            } catch (error) {
                console.error('Brand kit import failed:', error);
                showToast('Could not import this brand kit', 'error');
            } finally {
                importInput.value = '';
            }
        });
    }
}

// ===== POSTER SIZE HANDLER =====
const posterSizeSelect = document.getElementById('posterSize');
if (posterSizeSelect) {
    posterSizeSelect.addEventListener('change', function() {
        const size = posterSizes[this.value];
        canvas.width = size.width;
        canvas.height = size.height;

        generatePoster();
        saveDraft();
    });
}

// ===== MANUAL IMAGE UPLOAD =====
const imageUpload = document.getElementById('imageUpload');
if (imageUpload) {
    imageUpload.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(event) {
                const img = new Image();
                img.onload = function() {
                    uploadedImage = img;
                    const preview = document.getElementById('imagePreview');
                    if (preview) {
                        preview.src = event.target.result;
                        preview.hidden = false;
                    }
                    generatePoster();
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    });
}

// ===== AI TEMPLATE RECOMMENDATION (VERCEL SERVERLESS) =====
const aiRecommendBtn = document.getElementById('aiRecommend');
if (aiRecommendBtn) {
    aiRecommendBtn.addEventListener('click', async () => {
        const eventName = document.getElementById('eventName').value.trim();
        const eventDetails = document.getElementById('eventDetails').value.trim();
        
        if (!eventName) {
            showToast('Please enter an event name first!', 'error');
            return;
        }
        
        aiRecommendBtn.textContent = 'AI is thinking...';
        aiRecommendBtn.disabled = true;
        
        try {
            const response = await fetch('/api/ai-recommend', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ eventName, eventDetails })
            });
            
            let data;
            try {
                data = await response.json();
            } catch {
                throw new Error('The recommendation service returned an invalid response.');
            }
            
            if (!data || typeof data !== 'object') {
                throw new Error('The recommendation service returned an invalid response.');
            }

            if (!response.ok) {
                throw new Error(data.error || `The recommendation service returned an error (${response.status}).`);
            }
            
            const selectedTemplate = data.template;
            const recommendation = typeof data.recommendation === 'string'
                ? data.recommendation.trim()
                : '';
            if (!Object.prototype.hasOwnProperty.call(templates, selectedTemplate) || !recommendation) {
                throw new Error('The recommendation service returned an invalid recommendation.');
            }
            
            document.getElementById('template').value = selectedTemplate;
            updateThemeChoices();
            userAccentColor = null;
            document.getElementById('accentColor').value = templateAccentDefaults[selectedTemplate];
            saveDraft();
            generatePoster();
            
            const resultDiv = document.getElementById('aiResult');
            if (resultDiv) {
                resultDiv.textContent = `AI recommends ${selectedTemplate}: ${recommendation}`;
                resultDiv.style.display = 'block';
            }
            
            aiRecommendBtn.textContent = 'Theme selected!';
            setTimeout(() => {
                aiRecommendBtn.textContent = 'Recommend a theme for my event';
                aiRecommendBtn.disabled = false;
            }, 2000);
            
        } catch (error) {
            console.error('AI Error:', error);
            showToast(error.message || 'AI recommendation failed. Please try again!', 'error');
            aiRecommendBtn.textContent = 'Recommend a theme for my event';
            aiRecommendBtn.disabled = false;
        }
    });
}

// ===== BACKGROUND PHOTO SEARCH =====
const searchBtn = document.getElementById('searchBtn');
const loadMoreImagesButton = document.getElementById('loadMoreImages');
const imageSearchInput = document.getElementById('imageSearch');
const imageProviderSelect = document.getElementById('imageProvider');
const imageResults = document.getElementById('imageResults');
const imageSearchStatus = document.getElementById('imageSearchStatus');

async function searchBackgroundImages(page = 1) {
    const requestId = ++imageSearchRequestId;
    const query = imageSearchInput.value.trim();
    if (!query) {
        searchBtn.disabled = false;
        loadMoreImagesButton.disabled = false;
        loadMoreImagesButton.hidden = true;
        imageSearchHasMore = false;
        imageSearchStatus.textContent = 'Enter a topic or choose a category to find photos.';
        return;
    }

    const provider = imageProviderSelect.value;
    const providerLabel = provider === 'pexels' ? 'Pexels' : 'Unsplash';
    const isNewSearch = page === 1;
    searchBtn.disabled = true;
    loadMoreImagesButton.disabled = true;
    imageSearchStatus.textContent = isNewSearch ? `Searching ${providerLabel}…` : 'Loading more photos…';
    if (isNewSearch) imageResults.replaceChildren();

    try {
        const params = new URLSearchParams({ query, page: String(page) });
        const response = await fetch(`/api/${provider}?${params}`);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || `${providerLabel} search is unavailable right now.`);
        }
        if (requestId !== imageSearchRequestId) return;

        const photos = provider === 'pexels'
            ? (Array.isArray(data.photos) ? data.photos : []).map(photo => ({
                id: photo.id,
                thumbnail: photo.src?.medium,
                image: photo.src?.large2 || photo.src?.large,
                photographer: photo.photographer || 'Pexels contributor',
                creditUrl: photo.url,
                provider: 'Pexels'
            }))
            : (Array.isArray(data.results) ? data.results : []).map(photo => ({
                id: photo.id,
                thumbnail: photo.urls?.small,
                image: photo.urls?.regular,
                photographer: photo.user?.name || 'Unsplash contributor',
                creditUrl: photo.user?.links?.html || photo.links?.html || 'https://unsplash.com',
                provider: 'Unsplash'
            }));

        const fallbackCreditUrl = provider === 'pexels' ? 'https://www.pexels.com' : 'https://unsplash.com';
        const validPhotos = photos
            .filter(photo => isHttpsUrl(photo.thumbnail) && isHttpsUrl(photo.image))
            .map(photo => ({
                ...photo,
                creditUrl: isHttpsUrl(photo.creditUrl)
                    ? new URL(photo.creditUrl).href
                    : fallbackCreditUrl
            }));
        validPhotos.forEach(photo => renderPhotoCard(photo));

        imageSearchPage = page;
        imageSearchHasMore = page < 100 && (provider === 'pexels'
            ? page * 12 < Number(data.total_results || 0)
            : page < Number(data.total_pages || 0));
        loadMoreImagesButton.hidden = !imageSearchHasMore;
        imageSearchStatus.textContent = validPhotos.length
            ? `${imageResults.querySelectorAll('.photo-card').length} photos from ${providerLabel}. Select one to preview it.`
            : page === 1 ? `No photos found for “${query}”. Try another search.` : 'No more photos found.';
    } catch (error) {
        if (requestId !== imageSearchRequestId) return;
        console.error(`${providerLabel} photo search failed:`, error);
        imageSearchStatus.textContent = error.message || `${providerLabel} search failed. Try again.`;
        loadMoreImagesButton.hidden = true;
    } finally {
        if (requestId === imageSearchRequestId) {
            searchBtn.disabled = false;
            loadMoreImagesButton.disabled = false;
        }
    }
}

function isHttpsUrl(value) {
    try {
        return new URL(value).protocol === 'https:';
    } catch {
        return false;
    }
}

function renderPhotoCard(photo) {
    const card = document.createElement('article');
    card.className = 'photo-card';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'photo-select';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `Use photo by ${photo.photographer}`);
    button.addEventListener('click', () => selectBackgroundImage(photo.image, button));

    const image = document.createElement('img');
    image.src = photo.thumbnail;
    image.alt = '';
    image.loading = 'lazy';
    button.appendChild(image);

    const credit = document.createElement('a');
    credit.className = 'photo-credit';
    credit.href = photo.creditUrl;
    credit.target = '_blank';
    credit.rel = 'noopener noreferrer';
    credit.textContent = `${photo.photographer} · ${photo.provider}`;

    card.append(button, credit);
    imageResults.appendChild(card);
}

function selectBackgroundImage(imageUrl, selectedButton = null) {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
        uploadedImage = image;
        const preview = document.getElementById('imagePreview');
        preview.src = imageUrl;
        preview.hidden = false;
        document.querySelectorAll('.photo-select').forEach(button => {
            button.setAttribute('aria-pressed', String(button === selectedButton));
            button.closest('.photo-card').classList.toggle('is-selected', button === selectedButton);
        });
        generatePoster();
        saveDraft();
        showToast('Background added to your poster', 'success');
    };
    image.onerror = () => {
        imageSearchStatus.textContent = 'Could not load that photo. Please choose another one.';
    };
    image.src = imageUrl;
}

searchBtn.addEventListener('click', () => searchBackgroundImages(1));
loadMoreImagesButton.addEventListener('click', () => {
    if (imageSearchHasMore) searchBackgroundImages(imageSearchPage + 1);
});
imageSearchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        event.preventDefault();
        searchBackgroundImages(1);
    }
});
imageProviderSelect.addEventListener('change', () => {
    if (imageSearchInput.value.trim()) searchBackgroundImages(1);
});
document.querySelectorAll('.search-category').forEach(button => {
    button.addEventListener('click', () => {
        imageSearchInput.value = button.dataset.query;
        searchBackgroundImages(1);
    });
});
// ===== GENERATE POSTER =====
function generatePoster() {
    const template = document.getElementById('template').value;
    const eventName = document.getElementById('eventName').value || 'YOUR EVENT NAME';
    const eventDate = document.getElementById('eventDate').value || 'DATE TBA';
    const eventTime = document.getElementById('eventTime').value || 'TIME TBA';
    const eventLocation = document.getElementById('eventLocation').value || 'LOCATION TBA';
    const eventDetails = document.getElementById('eventDetails').value || '';

    drawPoster(template, eventName, eventDate, eventTime, eventLocation, eventDetails);
    return renderQrOnPoster();
}

function getQrPayload(rawValue) {
    const value = rawValue.trim();
    if (!value) return { value: '', error: '' };
    if (value.length > 2048 || /[\u0000-\u001f\u007f]/.test(value)) {
        return { value: '', error: 'Use up to 2,048 characters without control characters.' };
    }

    const isColonPhrase = /^[a-z][a-z\d+.-]*:\s/i.test(value) &&
        !/^(?:https?|mailto|tel|javascript|data|vbscript|file|blob|ftp):/i.test(value);
    const looksLikeUrl = (/^[a-z][a-z\d+.-]*:/i.test(value) && !isColonPhrase) ||
        /^(?:www\.)?[a-z\d-]+(?:\.[a-z\d-]+)+(?:[/:?#].*)?$/i.test(value);
    if (!looksLikeUrl) return { value, error: '' };

    const normalized = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
    try {
        const url = new URL(normalized);
        if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) {
            return { value: '', error: 'Use an http(s) URL, email address, phone number, or plain text.' };
        }
        if (['http:', 'https:'].includes(url.protocol) && !url.hostname) {
            return { value: '', error: 'Enter a complete web address, including its domain.' };
        }
        return { value: url.href, error: '' };
    } catch (error) {
        return { value: '', error: 'Enter a valid web address or plain text.' };
    }
}

function renderQrOnPoster() {
    const generation = ++qrRenderGeneration;
    let finishRender;
    qrRenderPromise = new Promise(resolve => {
        finishRender = resolve;
    });
    const input = document.getElementById('qrValue');
    const validation = document.getElementById('qrValidation');
    const payload = getQrPayload(input.value);

    validation.textContent = payload.error;
    input.setAttribute('aria-invalid', String(Boolean(payload.error)));
    if (!payload.value) {
        finishRender();
        return qrRenderPromise;
    }

    if (typeof window.qrcode !== 'function') {
        validation.textContent = 'QR code generator is unavailable. Reload the page and try again.';
        input.setAttribute('aria-invalid', 'true');
        finishRender();
        return qrRenderPromise;
    }

    try {
        if (window.qrcode.stringToBytesFuncs['UTF-8']) {
            window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
        }
        const encoder = window.qrcode(0, 'M');
        encoder.addData(payload.value, 'Byte');
        encoder.make();
        const svg = encoder.createSvgTag(4, 4, {
            text: 'QR code for poster'
        });
        const image = new Image();
        const imageUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));

        image.onload = () => {
            URL.revokeObjectURL(imageUrl);
            if (generation === qrRenderGeneration) drawQrImage(image);
            finishRender();
        };
        image.onerror = () => {
            URL.revokeObjectURL(imageUrl);
            if (generation === qrRenderGeneration) {
                validation.textContent = 'Could not render this QR code. Try a shorter value.';
                input.setAttribute('aria-invalid', 'true');
            }
            finishRender();
        };
        image.src = imageUrl;
        return qrRenderPromise;
    } catch (error) {
        console.error('QR code generation failed:', error);
        validation.textContent = 'Could not generate this QR code. Try a shorter value.';
        input.setAttribute('aria-invalid', 'true');
        finishRender();
        return qrRenderPromise;
    }
}

async function waitForQrRender() {
    let generation;
    do {
        generation = qrRenderGeneration;
        await qrRenderPromise;
    } while (generation !== qrRenderGeneration);
}

async function refreshPosterForExport() {
    if (document.getElementById('eventName').value.trim() || document.getElementById('qrValue').value.trim()) {
        await generatePoster();
        await waitForQrRender();
    }
}

function drawQrImage(image) {
    const dimension = Math.min(canvas.width, canvas.height);
    const sizeRatios = { small: 0.15, medium: 0.22, large: 0.3 };
    const size = Math.round(dimension * (sizeRatios[document.getElementById('qrSize').value] || sizeRatios.medium));
    const padding = Math.max(8, Math.round(size * 0.07));
    const label = document.getElementById('qrLabel').value.trim().slice(0, 40);
    const labelHeight = label ? Math.max(22, Math.round(size * 0.18)) : 0;
    const blockWidth = size + padding * 2;
    const blockHeight = size + padding * 2 + labelHeight;
    const margin = Math.round(dimension * 0.04);
    const position = document.getElementById('qrPosition').value;
    let x = margin;
    let y = margin;

    if (position === 'custom') {
        const maxX = Math.max(margin, canvas.width - blockWidth - margin);
        const maxY = Math.max(margin, canvas.height - blockHeight - margin);
        x += (maxX - margin) * Number(document.getElementById('qrX').value) / 100;
        y += (maxY - margin) * Number(document.getElementById('qrY').value) / 100;
    } else if (position.includes('right')) {
        x = canvas.width - blockWidth - margin;
    }
    if (position !== 'custom' && position.includes('bottom')) {
        y = canvas.height - blockHeight - margin;
    }
    if (position === 'center') {
        x = Math.round((canvas.width - blockWidth) / 2);
        y = Math.round((canvas.height - blockHeight) / 2);
    }

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, blockWidth, blockHeight);
    ctx.drawImage(image, x + padding, y + padding, size, size);
    if (label) {
        ctx.fillStyle = '#111111';
        ctx.font = `600 ${Math.max(12, Math.round(size * 0.09))}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + blockWidth / 2, y + padding + size + labelHeight / 2, blockWidth - padding);
    }
    ctx.restore();
}

function updateQrCustomPositionControls() {
    const position = document.getElementById('qrPosition');
    const controls = document.getElementById('qrCustomPositionControls');
    if (!position || !controls) return;
    controls.hidden = position.value !== 'custom';
    document.getElementById('qrXValue').textContent = `${document.getElementById('qrX').value}%`;
    document.getElementById('qrYValue').textContent = `${document.getElementById('qrY').value}%`;
}

['qrValue', 'qrLabel'].forEach(id => {
    const input = document.getElementById(id);
    input.addEventListener('input', () => {
        saveDraft();
        if (document.getElementById('eventName').value.trim() || document.getElementById('qrValue').value.trim()) {
            generatePoster();
        } else {
            drawWelcomeScreen();
        }
    });
});

['qrPosition', 'qrSize'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        updateQrCustomPositionControls();
        saveDraft();
        if (document.getElementById('eventName').value.trim() || document.getElementById('qrValue').value.trim()) {
            generatePoster();
        } else {
            drawWelcomeScreen();
        }
    });
});

['qrX', 'qrY'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
        updateQrCustomPositionControls();
        saveDraft();
        if (document.getElementById('eventName').value.trim() || document.getElementById('qrValue').value.trim()) {
            generatePoster();
        }
    });
});

generateBtn.addEventListener('click', generatePoster);

// ===== AUTO-GENERATE (DEBOUNCED) =====
const autoGenerate = debounce(() => {
    if (document.getElementById('eventName').value.trim()) generatePoster();
}, 600);

['eventName', 'eventDate', 'eventTime', 'eventLocation', 'eventDetails'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('input', autoGenerate);
        el.addEventListener('input', saveDraft);
    }
});

const templateSelect = document.getElementById('template');
if (templateSelect) {
    templateSelect.addEventListener('change', () => {
        const tmpl = document.getElementById('template').value;
        updateThemeChoices();
        userAccentColor = null;
        const picker = document.getElementById('accentColor');
        if (picker) picker.value = templateAccentDefaults[tmpl] || '#6C5CE7';
        generatePoster();
        saveDraft();
    });
}

const titleFontSelect = document.getElementById('titleFont');
if (titleFontSelect) {
    titleFontSelect.addEventListener('change', () => {
        titleFontChoice = titleFonts[titleFontSelect.value] ? titleFontSelect.value : 'clean';
        generatePoster();
        saveDraft();
    });
}

// ===== ACCENT COLOUR PICKER =====
const accentColorPicker = document.getElementById('accentColor');
if (accentColorPicker) {
    accentColorPicker.addEventListener('input', function() {
        userAccentColor = this.value;
        generatePoster();
        saveDraft();
    });
}

const resetAccentBtn = document.getElementById('resetAccentColor');
if (resetAccentBtn) {
    resetAccentBtn.addEventListener('click', () => {
        const tmpl = document.getElementById('template').value;
        userAccentColor = null;
        const picker = document.getElementById('accentColor');
        if (picker) picker.value = templateAccentDefaults[tmpl] || '#6C5CE7';
        generatePoster();
        saveDraft();
    });
}

const clearDraftBtn = document.getElementById('clearDraft');
if (clearDraftBtn) {
    clearDraftBtn.addEventListener('click', clearDraft);
}

// ===== TEXT POSITION SLIDER =====
const textPositionSlider = document.getElementById('textPositionSlider');
if (textPositionSlider) {
    textPositionSlider.addEventListener('input', function() {
        textPositionOffset = parseInt(this.value);
        document.getElementById('textPositionValue').textContent = this.value;
        if (document.getElementById('eventName').value.trim()) generatePoster();
        saveDraft();
    });
}

function drawPoster(templateName, name, date, time, location, details) {
    const template = templates[templateName];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (templateName === 'modern') {
        drawModernTemplate(template, name, date, time, location, details);
    } else if (templateName === 'bold') {
        drawBoldTemplate(template, name, date, time, location, details);
    } else if (templateName === 'minimal') {
        drawMinimalTemplate(template, name, date, time, location, details);
    } else if (templateName === 'retro') {
        drawRetroTemplate(template, name, date, time, location, details);
    } else if (templateName === 'festival') {
        drawFestivalTemplate(template, name, date, time, location, details);
    } else if (templateName === 'elegant') {
        drawElegantTemplate(template, name, date, time, location, details);
    } else if (templateName === 'nature') {
        drawNatureTemplate(template, name, date, time, location, details);
    }
}

// ===== MODERN TEMPLATE =====
function drawModernTemplate(t, name, date, time, location, details) {
    const accent = userAccentColor || '#6C5CE7';
    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, 'rgba(15, 15, 30, 0.25)');
        gradient.addColorStop(1, 'rgba(15, 15, 30, 0.40)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#1a1a2e');
        gradient.addColorStop(1, '#16213e');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(102, 92, 238, 0.3)';
        ctx.fillRect(0, 0, 8, canvas.height);
    }
    
    const margin = 120;
    
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.min(85, canvas.width * 0.095)}px ${getEventTitleFont()}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 4;
    
    wrapText(ctx, name.toUpperCase(), canvas.width / 2, margin + textPositionOffset, canvas.width - 140, 95);
    
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = accent;
    const lineWidth = 120;
    ctx.fillRect((canvas.width - lineWidth) / 2, margin + 80, lineWidth, 4);
    
    const cardY = margin + 200;
    const cardPadding = 60;
    const cardWidth = canvas.width - 160;
    
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 15;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    roundRect(ctx, 80, cardY, cardWidth, 600, 16);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    
    let yPos = cardY + 80;
    const leftMargin = 80 + cardPadding;
    
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.min(20, canvas.width * 0.025)}px ${templateFonts.modern}`;
    ctx.textAlign = 'left';
    ctx.fillText('DATE', leftMargin, yPos);
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `700 ${Math.min(42, canvas.width * 0.048)}px ${templateFonts.modern}`;
    ctx.fillText(date, leftMargin, yPos + 45);
    
    yPos += 130;
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.min(20, canvas.width * 0.025)}px ${templateFonts.modern}`;
    ctx.fillText('TIME', leftMargin, yPos);
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `600 ${Math.min(38, canvas.width * 0.045)}px ${templateFonts.modern}`;
    ctx.fillText(time, leftMargin, yPos + 42);
    
    yPos += 130;
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.min(20, canvas.width * 0.025)}px ${templateFonts.modern}`;
    ctx.fillText('LOCATION', leftMargin, yPos);
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `600 ${Math.min(35, canvas.width * 0.042)}px ${templateFonts.modern}`;
    wrapText(ctx, location, leftMargin, yPos + 42, cardWidth - cardPadding * 2, 42);
    
    if (details) {
        yPos += 150;
        ctx.fillStyle = '#7F8C8D';
        ctx.font = `400 ${Math.min(28, canvas.width * 0.033)}px ${templateFonts.modern}`;
        wrapText(ctx, details, leftMargin, yPos, cardWidth - cardPadding * 2, 36);
    }
    
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.min(24, canvas.width * 0.028)}px ${templateFonts.modern}`;
    ctx.textAlign = 'center';
    ctx.fillText('ALL WELCOME', canvas.width / 2, canvas.height - 80);
    
    ctx.fillStyle = accent;
    ctx.fillRect(0, canvas.height - 8, canvas.width, 8);
}

// ===== BOLD TEMPLATE =====
function drawBoldTemplate(t, name, date, time, location, details) {
    const accent = userAccentColor || '#FF6B6B';
    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, 'rgba(255, 87, 87, 0.25)');
        gradient.addColorStop(0.5, 'rgba(255, 107, 107, 0.25)');
        gradient.addColorStop(1, 'rgba(220, 47, 47, 0.25)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#FF6B6B');
        gradient.addColorStop(0.5, '#FF8E53');
        gradient.addColorStop(1, '#FE6B8B');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(canvas.width - 150, 150, 220, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(150, canvas.height - 150, 200, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.min(100, canvas.width * 0.115)}px ${getEventTitleFont()}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 25;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    
    const nameY = 180 + textPositionOffset;
    wrapText(ctx, name.toUpperCase(), canvas.width / 2, nameY, canvas.width - 140, 110);
    
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    const underlineWidth = Math.min(300, canvas.width * 0.35);
    ctx.fillRect((canvas.width - underlineWidth) / 2, nameY + 60, underlineWidth, 6);
    
    const cardY = 380;
    const cardWidth = canvas.width - 140;
    const cardHeight = 580;
    
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 20;
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    roundRect(ctx, 70, cardY, cardWidth, cardHeight, 24);
    ctx.fill();
    
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    
    const cardPadding = 60;
    let infoY = cardY + 70;
    
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(24, canvas.width * 0.028)}px ${templateFonts.bold}`;
    ctx.textAlign = 'left';
    ctx.fillText('DATE', 70 + cardPadding, infoY);
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `800 ${Math.min(48, canvas.width * 0.055)}px ${templateFonts.bold}`;
    ctx.fillText(date, 70 + cardPadding, infoY + 55);
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(70 + cardPadding, infoY + 85, cardWidth - cardPadding * 2, 2);
    
    infoY += 150;
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(24, canvas.width * 0.028)}px ${templateFonts.bold}`;
    ctx.fillText('TIME', 70 + cardPadding, infoY);
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `800 ${Math.min(48, canvas.width * 0.055)}px ${templateFonts.bold}`;
    ctx.fillText(time, 70 + cardPadding, infoY + 55);
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(70 + cardPadding, infoY + 85, cardWidth - cardPadding * 2, 2);
    
    infoY += 150;
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(24, canvas.width * 0.028)}px ${templateFonts.bold}`;
    ctx.fillText('LOCATION', 70 + cardPadding, infoY);
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `700 ${Math.min(42, canvas.width * 0.048)}px ${templateFonts.bold}`;
    wrapText(ctx, location, 70 + cardPadding, infoY + 55, cardWidth - cardPadding * 2, 50);
    
    if (details) {
        infoY += 150;
        ctx.fillStyle = '#7F8C8D';
        ctx.font = `600 ${Math.min(32, canvas.width * 0.037)}px ${templateFonts.bold}`;
        wrapText(ctx, details, 70 + cardPadding, infoY, cardWidth - cardPadding * 2, 40);
    }
    
    const ctaY = canvas.height - 160;
    
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    
    ctx.fillStyle = '#2D3436';
    roundRect(ctx, 100, ctaY, canvas.width - 200, 100, 20);
    ctx.fill();
    
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.min(52, canvas.width * 0.06)}px ${templateFonts.bold}`;
    ctx.textAlign = 'center';
    ctx.fillText('JOIN US!', canvas.width / 2, ctaY + 65);
}

// ===== MINIMAL TEMPLATE =====
function drawMinimalTemplate(t, name, date, time, location, details) {
    const accent = userAccentColor || '#E74C3C';
    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = '#FAFAFA';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.03)';
        ctx.lineWidth = 1;
        for (let i = 0; i < canvas.width; i += 50) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, canvas.height);
            ctx.stroke();
        }
    }
    
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 12, canvas.height);
    
    const leftMargin = 80;
    ctx.fillStyle = '#1A1A1A';
    ctx.font = `900 ${Math.min(100, canvas.width * 0.115)}px ${getEventTitleFont()}`;
    ctx.textAlign = 'left';
    
    wrapText(ctx, name.toUpperCase(), leftMargin, 180 + textPositionOffset, canvas.width - leftMargin - 60, 110);
    
    ctx.fillStyle = accent;
    ctx.fillRect(leftMargin, 320, 80, 6);
    
    let yPos = 450;
    const labelSpacing = 160;
    
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(22, canvas.width * 0.026)}px ${templateFonts.minimal}`;
    ctx.fillText('DATE', leftMargin, yPos);
    
    ctx.fillStyle = '#1A1A1A';
    ctx.font = `600 ${Math.min(44, canvas.width * 0.05)}px ${templateFonts.minimal}`;
    ctx.fillText(date, leftMargin, yPos + 52);
    
    yPos += labelSpacing;
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(22, canvas.width * 0.026)}px ${templateFonts.minimal}`;
    ctx.fillText('TIME', leftMargin, yPos);
    
    ctx.fillStyle = '#1A1A1A';
    ctx.font = `600 ${Math.min(44, canvas.width * 0.05)}px ${templateFonts.minimal}`;
    ctx.fillText(time, leftMargin, yPos + 52);
    
    yPos += labelSpacing;
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(22, canvas.width * 0.026)}px ${templateFonts.minimal}`;
    ctx.fillText('LOCATION', leftMargin, yPos);
    
    ctx.fillStyle = '#1A1A1A';
    ctx.font = `600 ${Math.min(40, canvas.width * 0.046)}px ${templateFonts.minimal}`;
    wrapText(ctx, location, leftMargin, yPos + 52, canvas.width - leftMargin - 60, 48);
    
    if (details) {
        yPos += 180;
        ctx.fillStyle = '#4A4A4A';
        ctx.font = `400 ${Math.min(32, canvas.width * 0.037)}px ${templateFonts.minimal}`;
        wrapText(ctx, details, leftMargin, yPos, canvas.width - leftMargin - 60, 40);
    }
    
    ctx.fillStyle = accent;
    ctx.fillRect(0, canvas.height - 12, canvas.width, 12);
}

// ===== RETRO TEMPLATE =====
function drawRetroTemplate(t, name, date, time, location, details) {
    const accent = userAccentColor || '#FF6B9D';
    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255, 244, 230, 0.25)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = '#FFF8E7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    const centerX = canvas.width / 2;
    const rays = 16;
    for (let i = 0; i < rays; i++) {
        const angle = (Math.PI * 2 / rays) * i;
        if (i % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 211, 61, 0.15)';
        } else {
            ctx.fillStyle = 'rgba(255, 107, 157, 0.15)';
        }
        ctx.beginPath();
        ctx.moveTo(centerX, 0);
        ctx.arc(centerX, 0, 800, angle, angle + (Math.PI * 2 / rays));
        ctx.closePath();
        ctx.fill();
    }
    
    ctx.fillStyle = accent;
    ctx.font = `900 ${Math.min(110, canvas.width * 0.125)}px ${getEventTitleFont()}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#6BCF7F';
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 10;
    ctx.shadowBlur = 0;
    
    wrapText(ctx, name.toUpperCase(), canvas.width / 2, 230 + textPositionOffset, canvas.width - 100, 120);
    
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    
    const boxY = 500;
    const boxHeight = 500;
    
    ctx.fillStyle = accent;
    roundRect(ctx, 100, boxY, canvas.width - 200, boxHeight, 30);
    ctx.fill();
    
    ctx.fillStyle = '#FFD93D';
    roundRect(ctx, 110, boxY + 10, canvas.width - 220, boxHeight - 20, 25);
    ctx.fill();
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    roundRect(ctx, 120, boxY + 20, canvas.width - 240, boxHeight - 40, 20);
    ctx.fill();
    
    let infoY = boxY + 110;
    
    ctx.fillStyle = '#2D3436';
    ctx.font = `900 ${Math.min(50, canvas.width * 0.058)}px ${templateFonts.retro}`;
    ctx.fillText('📅  ' + date, canvas.width / 2, infoY);
    
    infoY += 100;
    ctx.fillText('🕐  ' + time, canvas.width / 2, infoY);
    
    infoY += 110;
    ctx.font = `800 ${Math.min(42, canvas.width * 0.048)}px ${templateFonts.retro}`;
    wrapText(ctx, '📍  ' + location, canvas.width / 2, infoY, canvas.width - 300, 52);
    
    if (details) {
        infoY += 120;
        ctx.font = `400 ${Math.min(34, canvas.width * 0.039)}px ${templateFonts.retro}`;
        wrapText(ctx, details, canvas.width / 2, infoY, canvas.width - 300, 42);
    }
    
    ctx.fillStyle = accent;
    ctx.font = `900 ${Math.min(48, canvas.width * 0.055)}px ${templateFonts.retro}`;
    ctx.shadowColor = '#FFD93D';
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 6;
    ctx.fillText('✌️ PEACE & LOVE! ✌️', canvas.width / 2, canvas.height - 80);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
}

function drawFestivalTemplate(t, name, date, time, location, details) {
    const width = canvas.width;
    const height = canvas.height;
    const accent = userAccentColor || t.accentColor;

    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, width, height);
        ctx.fillStyle = 'rgba(55, 25, 82, 0.55)';
        ctx.fillRect(0, 0, width, height);
    } else {
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, t.primaryColor);
        gradient.addColorStop(1, '#D4476A');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
    }

    ctx.fillStyle = 'rgba(255, 182, 39, 0.7)';
    [0.12, 0.88].forEach((ratio, index) => {
        ctx.beginPath();
        ctx.arc(width * ratio, height * (index ? 0.12 : 0.3), width * 0.09, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.min(104, width * 0.115)}px ${getEventTitleFont()}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 18;
    wrapText(ctx, name.toUpperCase(), width / 2, height * 0.24 + textPositionOffset, width * 0.82, width * 0.12);
    ctx.shadowBlur = 0;

    const cardX = width * 0.09;
    const cardY = height * 0.46;
    const cardWidth = width * 0.82;
    const cardHeight = height * 0.4;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, cardX, cardY, cardWidth, cardHeight, width * 0.035);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(24, width * 0.03)}px ${templateFonts.modern}`;
    ctx.fillText(`${date}  ·  ${time}`, width / 2, cardY + cardHeight * 0.22, cardWidth * 0.88);
    ctx.fillStyle = t.primaryColor;
    ctx.font = `800 ${Math.min(42, width * 0.05)}px ${getEventTitleFont()}`;
    wrapText(ctx, location, width / 2, cardY + cardHeight * 0.5, cardWidth * 0.84, width * 0.055);
    if (details) {
        ctx.fillStyle = '#55465E';
        ctx.font = `400 ${Math.min(28, width * 0.034)}px ${templateFonts.modern}`;
        wrapText(ctx, details, width / 2, cardY + cardHeight * 0.78, cardWidth * 0.82, width * 0.04);
    }
}

function drawElegantTemplate(t, name, date, time, location, details) {
    const width = canvas.width;
    const height = canvas.height;
    const accent = userAccentColor || t.accentColor;

    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, width, height);
        ctx.fillStyle = 'rgba(251, 247, 241, 0.72)';
        ctx.fillRect(0, 0, width, height);
    } else {
        ctx.fillStyle = t.bgColor;
        ctx.fillRect(0, 0, width, height);
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, width * 0.004);
    ctx.strokeRect(width * 0.07, height * 0.055, width * 0.86, height * 0.89);

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.min(24, width * 0.03)}px ${templateFonts.modern}`;
    ctx.fillText('YOU ARE INVITED', width / 2, height * 0.17);

    ctx.fillStyle = t.primaryColor;
    ctx.font = `700 ${Math.min(104, width * 0.11)}px ${getEventTitleFont()}`;
    wrapText(ctx, name, width / 2, height * 0.32 + textPositionOffset, width * 0.72, width * 0.12);

    ctx.fillStyle = accent;
    ctx.fillRect(width * 0.39, height * 0.43, width * 0.22, Math.max(2, width * 0.003));

    ctx.fillStyle = t.primaryColor;
    ctx.font = `600 ${Math.min(36, width * 0.043)}px ${templateFonts.modern}`;
    ctx.fillText(`${date}  ·  ${time}`, width / 2, height * 0.56, width * 0.76);
    ctx.font = `700 ${Math.min(44, width * 0.052)}px ${getEventTitleFont()}`;
    wrapText(ctx, location, width / 2, height * 0.67, width * 0.72, width * 0.06);

    if (details) {
        ctx.fillStyle = '#625A55';
        ctx.font = `400 ${Math.min(30, width * 0.036)}px ${templateFonts.modern}`;
        wrapText(ctx, details, width / 2, height * 0.79, width * 0.72, width * 0.043);
    }
}

function drawNatureTemplate(t, name, date, time, location, details) {
    const width = canvas.width;
    const height = canvas.height;
    const accent = userAccentColor || t.accentColor;

    if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, width, height);
        ctx.fillStyle = 'rgba(15, 54, 41, 0.58)';
        ctx.fillRect(0, 0, width, height);
    } else {
        const gradient = ctx.createLinearGradient(0, 0, width * 0.8, height);
        gradient.addColorStop(0, '#315D43');
        gradient.addColorStop(1, t.primaryColor);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
    }

    ctx.fillStyle = 'rgba(168, 198, 134, 0.22)';
    [[0.08, 0.16], [0.92, 0.35], [0.1, 0.82], [0.9, 0.9]].forEach(([x, y], index) => {
        ctx.beginPath();
        ctx.ellipse(width * x, height * y, width * 0.1, height * 0.045, index * 0.4, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.min(100, width * 0.11)}px ${getEventTitleFont()}`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 18;
    wrapText(ctx, name.toUpperCase(), width / 2, height * 0.25 + textPositionOffset, width * 0.82, width * 0.12);
    ctx.shadowBlur = 0;

    const cardX = width * 0.1;
    const cardY = height * 0.48;
    const cardWidth = width * 0.8;
    const cardHeight = height * 0.38;
    ctx.fillStyle = 'rgba(248, 250, 244, 0.96)';
    roundRect(ctx, cardX, cardY, cardWidth, cardHeight, width * 0.03);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.min(24, width * 0.03)}px ${templateFonts.modern}`;
    ctx.fillText(`${date}  ·  ${time}`, width / 2, cardY + cardHeight * 0.22, cardWidth * 0.86);
    ctx.fillStyle = '#173B2F';
    ctx.font = `700 ${Math.min(44, width * 0.052)}px ${getEventTitleFont()}`;
    wrapText(ctx, location, width / 2, cardY + cardHeight * 0.5, cardWidth * 0.82, width * 0.06);
    if (details) {
        ctx.fillStyle = '#42594D';
        ctx.font = `400 ${Math.min(28, width * 0.034)}px ${templateFonts.modern}`;
        wrapText(ctx, details, width / 2, cardY + cardHeight * 0.77, cardWidth * 0.8, width * 0.04);
    }
}

// ===== HELPER FUNCTIONS =====
function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function wrapText(context, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    const lines = [];

    for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = context.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
            lines.push(line);
            line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    lines.push(line);

    const startY = y - (lines.length - 1) * lineHeight / 2;
    lines.forEach((line, index) => {
        context.fillText(line.trim(), x, startY + (index * lineHeight));
    });
}

// ===== DOWNLOAD BUTTON =====
async function downloadPoster(format) {
    await refreshPosterForExport();
    const link = document.createElement('a');
    const eventName = document.getElementById('eventName').value || 'event';
    const extension = format === 'jpeg' ? 'jpg' : 'png';
    const quality = format === 'jpeg' ? 0.95 : 1.0;
    link.download = `${eventName.toLowerCase().replace(/\s+/g, '-')}-poster.${extension}`;
    link.href = canvas.toDataURL(`image/${format}`, quality);
    link.click();
}

downloadBtn.addEventListener('click', () => downloadPoster('png'));
document.getElementById('downloadJpgBtn').addEventListener('click', () => downloadPoster('jpeg'));

// ===== COPY TO CLIPBOARD =====
const copyBtn = document.getElementById('copyBtn');
if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
        try {
            await refreshPosterForExport();
            canvas.toBlob(async (blob) => {
                if (!blob) {
                    showToast('Copy failed. Try Download instead!', 'error');
                    return;
                }
                await navigator.clipboard.write([
                    new ClipboardItem({ 'image/png': blob })
                ]);
                showToast('Poster copied to clipboard!', 'success');
            });
        } catch (err) {
            showToast('Copy failed. Try Download instead!', 'error');
        }
    });
}

// ===== SHARE BUTTONS =====
const shareWhatsApp = document.getElementById('shareWhatsApp');
if (shareWhatsApp) {
    shareWhatsApp.addEventListener('click', async () => {
        await refreshPosterForExport();
        canvas.toBlob((blob) => {
            if (!blob) {
                showToast('Could not prepare the poster for sharing.', 'error');
                return;
            }
            const file = new File([blob], 'poster.png', { type: 'image/png' });
            if (navigator.share) {
                navigator.share({
                    files: [file],
                    title: 'Event Poster',
                    text: 'Check out this event poster!'
                }).catch(() => {
                    window.open(`https://wa.me/?text=Check out this poster!`);
                });
            } else {
                window.open(`https://wa.me/?text=Check out this poster!`);
            }
        });
    });
}

const shareInstagram = document.getElementById('shareInstagram');
if (shareInstagram) {
    shareInstagram.addEventListener('click', async () => {
        await refreshPosterForExport();
        canvas.toBlob((blob) => {
            if (!blob) {
                showToast('Could not prepare the poster for sharing.', 'error');
                return;
            }
            const file = new File([blob], 'poster.png', { type: 'image/png' });
            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                navigator.share({
                    files: [file],
                    title: 'Event Poster',
                    text: 'Check out this event poster!'
                }).catch(() => {
                    showToast('📱 Download the poster and share it manually on Instagram!', 'info');
                    downloadBtn.click();
                });
            } else {
                showToast('📱 Download the poster and share it manually on Instagram!', 'info');
                downloadBtn.click();
            }
        });
    });
}

const shareFacebook = document.getElementById('shareFacebook');
if (shareFacebook) {
    shareFacebook.addEventListener('click', () => {
        const eventName = document.getElementById('eventName').value || 'Event';
        const url = encodeURIComponent(window.location.href);
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${encodeURIComponent(eventName)}`, '_blank');
    });
}

const shareTwitter = document.getElementById('shareTwitter');
if (shareTwitter) {
    shareTwitter.addEventListener('click', () => {
        const eventName = document.getElementById('eventName').value || 'Event';
        const text = encodeURIComponent(`Just created a poster for ${eventName}! Check out this free tool:`);
        const url = encodeURIComponent(window.location.href);
        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank');
    });
}

// ===== INITIAL LOAD - WELCOME SCREEN =====
function drawWelcomeScreen() {
    qrRenderGeneration += 1;
    qrRenderPromise = Promise.resolve();
    ctx.fillStyle = '#0f0f1e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const gradient = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 100, canvas.width/2, canvas.height/2, 600);
    gradient.addColorStop(0, 'rgba(102, 92, 238, 0.15)');
    gradient.addColorStop(1, 'rgba(102, 92, 238, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#e8e9f3';
    ctx.font = 'bold 50px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Event Poster Generator', canvas.width/2, canvas.height/2 - 100);

    ctx.fillStyle = '#b8b9c7';
    ctx.font = '30px Arial';
    ctx.fillText('Fill in your event details', canvas.width/2, canvas.height/2);
    ctx.fillText('Choose a template', canvas.width/2, canvas.height/2 + 50);
    ctx.fillText('Then click Generate!', canvas.width/2, canvas.height/2 + 100);

    ctx.font = 'bold 25px Arial';
    ctx.fillStyle = '#0ea896';
    ctx.fillText('Start here', canvas.width/2, canvas.height/2 + 180);
}

document.getElementById('mobilePreviewButton').addEventListener('click', () => {
    const preview = document.getElementById('posterPreview');
    preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
    preview.querySelector('h2').focus({ preventScroll: true });
});

document.getElementById('backToEditor').addEventListener('click', () => {
    const editor = document.querySelector('.input-section h2');
    editor.focus({ preventScroll: true });
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

window.addEventListener('load', () => {
    initializeBrandKits();
    updateThemeChoices();
    if (!loadDraft()) drawWelcomeScreen();
});