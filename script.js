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
    }
};

let uploadedImage = null;
let textPositionOffset = 0;
let userAccentColor = null;
let qrRenderGeneration = 0;
let qrRenderPromise = Promise.resolve();
const templateAccentDefaults = {
    modern: '#6C5CE7',
    bold: '#FF6B6B',
    minimal: '#E74C3C',
    retro: '#FF6B9D'
};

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
        if (el && draft[id]) el.value = draft[id];
    });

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
    document.getElementById('posterSize').value = settings.posterSize;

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

        const eventName = document.getElementById('eventName').value;
        if (eventName) {
            generatePoster();
        }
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
                        preview.style.display = 'block';
                    }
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
            if (!['modern', 'bold', 'minimal', 'retro'].includes(selectedTemplate) || !recommendation) {
                throw new Error('The recommendation service returned an invalid recommendation.');
            }
            
            document.getElementById('template').value = selectedTemplate;
            saveDraft();
            generatePoster();
            
            const resultDiv = document.getElementById('aiResult');
            if (resultDiv) {
                resultDiv.textContent = `AI recommends ${selectedTemplate}: ${recommendation}`;
                resultDiv.style.display = 'block';
            }
            
            aiRecommendBtn.textContent = 'Template Selected!';
            setTimeout(() => {
                aiRecommendBtn.textContent = 'AI: Recommend Best Template';
                aiRecommendBtn.disabled = false;
            }, 2000);
            
        } catch (error) {
            console.error('AI Error:', error);
            showToast(error.message || 'AI recommendation failed. Please try again!', 'error');
            aiRecommendBtn.textContent = 'AI: Recommend Best Template';
            aiRecommendBtn.disabled = false;
        }
    });
}

// ===== SMART IMAGE SEARCH (VERCEL SERVERLESS) =====
const searchBtn = document.getElementById('searchBtn');
if (searchBtn) {
    searchBtn.addEventListener('click', async function() {
        const query = document.getElementById('imageSearch').value.toLowerCase().trim();
        if (!query) {
            showToast('Please enter a search term', 'error');
            return;
        }
        
        const resultsDiv = document.getElementById('imageResults');
        resultsDiv.innerHTML = '<p style="color: #667eea; text-align: center; grid-column: 1 / -1;">Searching...</p>';
        
        const searchTerms = getRelatedTerms(query);
        
        try {
            const promises = searchTerms.map(term =>
                fetch(`/api/unsplash?query=${encodeURIComponent(term)}`)
                    .then(r => r.json())
            );
            
            const results = await Promise.all(promises);
            
            const allPhotos = [];
            const seenIds = new Set();
            
            results.forEach(data => {
                if (data.results) {
                    data.results.forEach(photo => {
                        if (!seenIds.has(photo.id) && allPhotos.length < 8) {
                            allPhotos.push(photo);
                            seenIds.add(photo.id);
                        }
                    });
                }
            });
            
            if (allPhotos.length === 0) {
                resultsDiv.innerHTML = '<p style="color: #e74c3c; text-align: center; grid-column: 1 / -1;">No images found!</p>';
                return;
            }
            
            resultsDiv.innerHTML = '';
            allPhotos.forEach(photo => {
                const div = document.createElement('div');
                div.style.cssText = 'cursor: pointer; border-radius: 8px; overflow: hidden; border: 2px solid transparent; transition: all 0.3s;';
                div.onmouseover = () => div.style.borderColor = '#667eea';
                div.onmouseout = () => div.style.borderColor = 'transparent';
                
                const img = document.createElement('img');
                img.src = photo.urls.small;
                img.style.cssText = 'width: 100%; height: 120px; object-fit: cover; display: block;';
                img.onclick = () => selectUnsplashImage(photo.urls.regular);
                
                div.appendChild(img);
                resultsDiv.appendChild(div);
            });
            
            const credit = document.createElement('p');
            credit.style.cssText = 'grid-column: 1 / -1; font-size: 0.75rem; color: #7f8c8d; text-align: center; margin-top: 0.5rem;';
            credit.innerHTML = `Photos by <a href="https://unsplash.com" target="_blank" style="color: #667eea;">Unsplash</a>`;
            resultsDiv.appendChild(credit);
            
        } catch (error) {
            console.error('Error:', error);
            resultsDiv.innerHTML = '<p style="color: #e74c3c; text-align: center; grid-column: 1 / -1;">Error loading images!</p>';
        }
    });
}

function getRelatedTerms(query) {
    const map = {
        'party': ['party', 'celebration', 'balloons'],
        'wedding': ['wedding', 'bride', 'flowers'],
        'church': ['church', 'worship', 'prayer'],
        'community': ['community', 'people', 'gathering'],
        'nature': ['nature', 'forest', 'landscape'],
        'food': ['food', 'meal', 'restaurant'],
        'diva': ['fashion', 'glamour', 'elegant woman'],
        'hospital': ['hospital', 'medical', 'healthcare'],
        'business': ['business', 'office', 'professional'],
        'school': ['school', 'students', 'education'],
        'sports': ['sports', 'fitness', 'athlete'],
        'music': ['music', 'concert', 'performance'],
        'tech': ['technology', 'computer', 'digital'],
        'kids': ['children', 'family', 'play'],
        'love': ['love', 'heart', 'romance'],
        'clothes': ['clothing', 'fashion', 'wardrobe'],
        'people': ['people', 'crowd', 'group']
    };
    
    for (const [key, terms] of Object.entries(map)) {
        if (query.includes(key) || key.includes(query)) {
            return terms;
        }
    }
    
    return [query, `${query} event`, `${query} background`];
}

function selectUnsplashImage(imageUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() {
        uploadedImage = img;
        const preview = document.getElementById('imagePreview');
        if (preview) {
            preview.src = imageUrl;
            preview.style.display = 'block';
        }
        showToast('Image selected! Click Generate Poster.', 'success');
    };
    img.src = imageUrl;
}

// ===== SEARCH SUGGESTIONS =====
const imageSearchInput = document.getElementById('imageSearch');
const suggestionsDiv = document.getElementById('searchSuggestions');

if (imageSearchInput && suggestionsDiv) {
    showSuggestions(['church', 'party', 'wedding', 'nature', 'business']);
    
    imageSearchInput.addEventListener('input', function() {
        const value = this.value.toLowerCase().trim();
        
        if (value.length < 2) {
            showSuggestions(['church', 'party', 'wedding', 'nature', 'business']);
            return;
        }
        
        const suggestions = getSuggestions(value);
        if (suggestions.length > 0) {
            showSuggestions(suggestions);
        } else {
            showSuggestions(['church', 'party', 'wedding', 'nature', 'business']);
        }
    });
    
    imageSearchInput.addEventListener('focus', function() {
        const value = this.value.toLowerCase().trim();
        if (value.length < 2) {
            showSuggestions(['church', 'party', 'wedding', 'nature', 'business']);
        }
    });
}

function showSuggestions(suggestions) {
    const suggestDiv = document.getElementById('searchSuggestions');
    if (!suggestDiv) return;
    
    suggestDiv.innerHTML = '';
    
    suggestions.forEach(word => {
        const btn = document.createElement('button');
        btn.textContent = word;
        btn.type = 'button';
        btn.style.cssText = `
            padding: 0.5rem 1rem;
            background: rgba(102, 92, 238, 0.15);
            border: 2px solid rgba(102, 92, 238, 0.4);
            border-radius: 25px;
            color: #667eea;
            cursor: pointer;
            font-size: 0.9rem;
            transition: all 0.2s;
            font-weight: 600;
        `;
        
        btn.onmouseover = () => {
            btn.style.background = 'rgba(102, 92, 238, 0.3)';
            btn.style.borderColor = '#667eea';
            btn.style.transform = 'translateY(-2px)';
        };
        
        btn.onmouseout = () => {
            btn.style.background = 'rgba(102, 92, 238, 0.15)';
            btn.style.borderColor = 'rgba(102, 92, 238, 0.4)';
            btn.style.transform = 'translateY(0)';
        };
        
        btn.onclick = () => {
            document.getElementById('imageSearch').value = word;
            document.getElementById('searchBtn').click();
        };
        
        suggestDiv.appendChild(btn);
    });
}

function getSuggestions(query) {
    const suggestionMap = {
        'ch': ['church', 'worship', 'celebration'],
        'chu': ['church', 'worship', 'prayer'],
        'pa': ['party', 'celebration', 'people'],
        'par': ['party', 'celebration', 'gathering'],
        'we': ['wedding', 'bride', 'celebration'],
        'wed': ['wedding', 'bride', 'love'],
        'bu': ['business', 'office', 'meeting'],
        'bus': ['business', 'professional', 'corporate'],
        'na': ['nature', 'forest', 'landscape'],
        'nat': ['nature', 'trees', 'mountains'],
        'fo': ['food', 'restaurant', 'meal'],
        'foo': ['food', 'cooking', 'dinner'],
        'church': ['worship', 'prayer', 'cross', 'faith', 'bible'],
        'party': ['celebration', 'balloons', 'confetti', 'dancing', 'cake'],
        'wedding': ['bride', 'groom', 'flowers', 'rings', 'love'],
        'business': ['office', 'meeting', 'professional', 'corporate', 'team'],
        'nature': ['forest', 'mountains', 'sunset', 'trees', 'landscape'],
        'community': ['people', 'gathering', 'volunteers', 'together', 'crowd'],
        'school': ['students', 'classroom', 'learning', 'education', 'books'],
        'food': ['restaurant', 'dinner', 'cooking', 'meal', 'chef'],
        'diva': ['fashion', 'glamour', 'style', 'elegant', 'beauty'],
        'hospital': ['medical', 'healthcare', 'doctor', 'clinic', 'nurse'],
        'sports': ['fitness', 'athlete', 'game', 'active', 'competition'],
        'music': ['concert', 'instruments', 'performance', 'band', 'singing'],
        'tech': ['technology', 'computers', 'digital', 'innovation', 'coding'],
        'kids': ['children', 'family', 'play', 'fun', 'toys'],
        'love': ['heart', 'romance', 'couple', 'valentine', 'flowers'],
        'fitness': ['gym', 'exercise', 'workout', 'health', 'training'],
        'coffee': ['cafe', 'espresso', 'morning', 'beans', 'latte'],
        'beach': ['ocean', 'sand', 'summer', 'vacation', 'tropical']
    };
    
    for (const [key, suggestions] of Object.entries(suggestionMap)) {
        if (query === key || query.startsWith(key) || key.includes(query)) {
            return suggestions.slice(0, 5);
        }
    }
    
    return ['church', 'party', 'nature', 'food', 'business'];
}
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
        userAccentColor = null;
        const picker = document.getElementById('accentColor');
        if (picker) picker.value = templateAccentDefaults[tmpl] || '#6C5CE7';
        if (document.getElementById('eventName').value.trim()) generatePoster();
        saveDraft();
    });
}

// ===== ACCENT COLOUR PICKER =====
const accentColorPicker = document.getElementById('accentColor');
if (accentColorPicker) {
    accentColorPicker.addEventListener('input', function() {
        userAccentColor = this.value;
        if (document.getElementById('eventName').value.trim()) generatePoster();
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
        if (document.getElementById('eventName').value.trim()) generatePoster();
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
    ctx.font = `900 ${Math.min(85, canvas.width * 0.095)}px ${templateFonts.modern}`;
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
    ctx.font = `900 ${Math.min(100, canvas.width * 0.115)}px ${templateFonts.bold}`;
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
    ctx.font = `900 ${Math.min(100, canvas.width * 0.115)}px ${templateFonts.minimal}`;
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
    ctx.font = `900 ${Math.min(110, canvas.width * 0.125)}px ${templateFonts.retro}`;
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

window.addEventListener('load', () => {
    initializeBrandKits();
    if (!loadDraft()) drawWelcomeScreen();
});