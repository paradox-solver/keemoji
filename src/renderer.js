// Rendering process main logic
const viewState = {
    current: 'category', // 'category', 'search', 'recent', 'favorites'
    lastSearchQuery: '',
    isLoading: false,
    
    resetToCategory() {
        this.current = 'category';
        this.lastSearchQuery = '';
        
        // Clear search input
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.value = '';
        }
        
        console.log('🔄 View state reset to category mode');
    },
    
    setSearchMode(query) {
        this.current = 'search';
        this.lastSearchQuery = query;
        console.log(`🔍 View state set to search mode: "${query}"`);
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    // initialize variables
    let currentCategory = 'all';
    let currentView = 'category'; // 'category', 'recent', 'favorites', 'search'
    let selectedEmoji = null;
    let allEmojis = [];
    let categories = [];
    let recentEmojis = [];
    let favoriteEmojis = [];

    // initialization
    await init();
    // 3. Delayed execution requiredDOMOperation
    setupEventListeners();
    loadCategories();
    loadRecentEmojis();
    loadFavorites();

    // initialization function
    async function init() {
        try {
            showLoading(true);
            
            // Get database information
            const dbInfo = await window.electronAPI.getDatabaseInfo();
            console.log('Database information:', dbInfo);
            
            // Update status bar display
            updateEmojiCount(dbInfo.total);
            
            // Load categories
            await loadCategories();
            
            // Load the data for the first category
            showCategoryView('all');
            
            showLoading(false);
            await loadDatabaseInfo();
        
            // Check if an update is available
            setTimeout(async () => {
                const updateInfo = await window.electronAPI.databaseCheckUpdates();
                if (updateInfo.updateAvailable) {
                    showToast('Update available', updateInfo.reason, 'info', 5000);
                }
            }, 2000);
        } catch (error) {
            console.error('Initialization failed:', error);
            showError('Failed to load database.');
        }
    }

    // Load from databaseemojidata
    async function loadEmojisFromDB() {
        // Simulate data loading here
        // Actually should use：allEmojis = await window.electronAPI.getAllEmojis();
        
        // simulated data（Actually should followSQLiteload）
        allEmojis = [
            {
                id: 1,
                char: '😀',
                name: 'grinning face',
                keywords: ['face', 'grin', 'happy', 'smile', 'smiley face', 'happy'],
                category: 'Smileys & Emotion',
                subcategory: 'face-smiling',
                codePoints: '1F600',
                version: '1.0'
            },
            {
                id: 2,
                char: '😂',
                name: 'face with tears of joy',
                keywords: ['face', 'tears', 'joy', 'laugh', 'cry with laughter', 'laughing out loud'],
                category: 'Smileys & Emotion',
                subcategory: 'face-smiling',
                codePoints: '1F602',
                version: '1.0'
            },
            // ... More data
        ];
        
        // Update counter
        updateEmojiCount(allEmojis.length);
    }

    // Load categories
    async function loadCategories() {
        try {
            // 🔥 clear cache and force reload
            categories = [];
            
            categories = await window.electronAPI.getCategories();
            
            // Make sure each category has a validcount
            categories.forEach(category => {
                if (typeof category.count !== 'number' || isNaN(category.count)) {
                    category.count = 0;
                }
            });
            
            renderCategories();
            
            console.log(`✅ loaded ${categories.length} categories`);
        } catch (error) {
            console.error('Failed to load categories:', error);
            categories = [];
            renderCategories();
        }
    }

    // Rendering classification
    function renderCategories() {
        const container = document.getElementById('categories-container');
        if (!container) {
            console.error('❌ categories-container not found');
            return;
        }
        
        container.innerHTML = '';
        
        // Recalculate total（Make sure the value is valid）
        const allEmojisNum = categories.reduce((total, category) => {
            const count = Number(category.count) || 0;
            return total + count;
        }, 0);
        
        console.log(`📊 Rendering classification: total ${allEmojisNum}, Number of categories ${categories.length}`);
        
        // Add "all" classification - Make sure you have a valid count
        const allBtn = createCategoryButton('all', '🌐', 'All', allEmojisNum);
        
        // If the current category is'all', stay active
        if (currentCategory === 'all') {
            allBtn.classList.add('active');
        }
        
        container.appendChild(allBtn);
        
        // Add other categories - Make sure each button has a valid count
        categories.forEach(category => {
            const count = Number(category.count) || 0;
            const btn = createCategoryButton(
                category.name,
                category.icon || '📁',
                category.name,
                count
            );
            
            // If the current category matches, stay active
            if (currentCategory === category.name) {
                btn.classList.add('active');
            }
            
            container.appendChild(btn);
        });
    }

    function createCategoryButton(category, icon, name, count) {
        const btn = document.createElement('button');
        btn.className = 'category-btn';
        btn.dataset.category = category;
        btn.innerHTML = `
            <span class="category-icon">${icon}</span>
            <span class="category-name">${name}</span>
            <span class="category-count">(${count})</span>
        `;
        
        btn.addEventListener('click', async () => {
            console.log(`🔄 Switching to category: ${category}`);
            
            // 1. Update activation status
            document.querySelectorAll('.category-btn').forEach(b => {b.classList.remove('active');});
            document.querySelectorAll('.action-tab').forEach(b => {b.classList.remove('active');});
            btn.classList.add('active');
            
            // 2. Clear search status
            const searchInput = document.getElementById('search-input');
            if (searchInput) {
                searchInput.value = '';
            }
            
            // 3. Switch to category view
            currentCategory = category;
            
            // 4. show loading status
            const grid = document.getElementById('emoji-grid');
            if (grid) {
                grid.innerHTML = '<div class="loading">Loading...</div>';
                grid.style.display = 'grid';
            }
            
            // 5. Load categorical data
            await showCategoryView(category);
        });
        
        return btn;
    }

    // Show category view
    async function showCategoryView(category) {
        console.log(`📂 Switching to category view: ${category}`);
        
        // Reset view state first
        viewState.resetToCategory();
        currentView = 'category';
        currentCategory = category;
        
        try {
            // 1. Make sure to clear the status
            const grid = document.getElementById('emoji-grid');
            const emptyState = document.getElementById('empty-state');
            
            if (grid) {
                grid.innerHTML = '<div class="loading">📂 Loading category...</div>';
                grid.style.display = 'grid';
            }
            
            if (emptyState) {
                emptyState.classList.remove('show');
                emptyState.style.display = 'none';
            }
            
            // 2. Clear search input
            const searchInput = document.getElementById('search-input');
            if (searchInput) {
                searchInput.value = '';
            }
            
            // 3. Load data - critical fix：deal with "All" category
            console.log(`Loading category data for: ${category}`);
            
            let result;
            if (category === 'all' || category === 'All') {
                // Get emojis for "All" categories
                console.log('🔄 Loading ALL emojis');
                result = await window.electronAPI.getAllEmojis(1, 200);

            } else {
                // Load specific categories normally
                result = await window.electronAPI.getEmojisByCategory(category, 1, 200);
            }
            
            // 4. Check results
            if (!result) {
                throw new Error('No result returned from API');
            }
            
            // 5. Update data and render
            allEmojis = result.emojis || [];
            
            // 6. Ensure correct rendering
            if (!result.emojis || result.emojis.length === 0) {
                console.log(`⚠️ No emojis found in category: ${category}`);
                
                // Show more specific messages
                let message = 'This category is empty';
                if (category === 'all' || category === 'All') {
                    message = 'No emojis found in database. Try updating the database.';
                }
                
                if (grid) {
                    grid.style.display = 'none';
                }
                if (emptyState) {
                    const emptyText = emptyState.querySelector('.empty-text');
                    if (emptyText) {
                        emptyText.textContent = message;
                    }
                    emptyState.classList.add('show');
                    emptyState.style.display = 'flex';
                }
                
                updateSelectedInfo(`${category === 'all' ? 'All' : category} (0 items)`);
            } else {
                console.log(`✅ Rendering ${result.emojis.length} emojis from category: ${category}`);
                renderEmojiGrid(result.emojis);
                updateSelectedInfo(`${category === 'all' ? 'All' : category} (${result.total || result.emojis.length} items)`);
            }
            
        } catch (error) {
            console.error('❌ Failed to load category data:', error);
            
            // Show more detailed error information
            const errorMessage = category === 'all' || category === 'All' 
                ? `Failed to load ALL emojis: ${error.message}`
                : `Failed to load "${category}" category: ${error.message}`;
            
            // Show error status
            const grid = document.getElementById('emoji-grid');
            if (grid) {
                grid.innerHTML = `
                    <div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--danger);">
                        <div style="font-size:48px;">❌</div>
                        <div>Failed to load category data</div>
                        <div style="font-size:14px;margin-top:8px;color:var(--text-secondary);">
                            ${errorMessage}
                        </div>
                        ${category === 'all' || category === 'All' ? 
                            '<button onclick="location.reload()" style="margin-top:16px;padding:8px 16px;background:var(--primary);color:white;border:none;border-radius:6px;cursor:pointer;">Reload</button>' : 
                            ''
                        }
                    </div>
                `;
                grid.style.display = 'grid';
            }
            
            updateSelectedInfo(`Error: ${error.message.substring(0, 30)}...`);
        }
    }


    // renderingemojigrid
    // renderer.js - Revise renderEmojiGrid function
    function renderEmojiGrid(emojis) {
        console.log(`🖼️  Rendering grid with ${emojis.length} items, view: ${currentView}`);
        
        const grid = document.getElementById('emoji-grid');
        const emptyState = document.getElementById('empty-state');
        
        if (!grid) {
            console.error('❌ emoji-grid element not found!');
            return;
        }
        
        // 1. Make sure the empty state is set correctly
        if (emptyState) {
            emptyState.classList.remove('show');
            emptyState.style.display = 'none';
        }
        
        // 2. Force grid style
        grid.style.cssText = `
            display: grid !important;
            grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)) !important;
            gap: 12px !important;
            padding: 16px !important;
            background: var(--surface, #f8fafc) !important;
            border-radius: 12px !important;
            min-height: 200px !important;
            overflow-y: auto !important;
            width: 100% !important;
        `;
        
        // 3. Clear content
        grid.innerHTML = '';
        
        // 4. Check if there is data
        if (!emojis || emojis.length === 0) {
            console.log('📭 No emojis to render');
            
            // Display different messages based on different views
            let message = 'No items found';
            if (currentView === 'search') {
                message = 'No matching emojis found';
            } else if (currentView === 'category') {
                message = 'This category is empty';
            }
            
            // Show empty status
            if (emptyState) {
                // Update empty status message
                const emptyText = emptyState.querySelector('.empty-text');
                if (emptyText) {
                    emptyText.textContent = message;
                }
                
                emptyState.classList.add('show');
                emptyState.style.display = 'flex';
            }
            
            grid.style.display = 'none';
            return;
        }
        
        console.log(`🎨 Creating ${emojis.length} emoji items...`);
        
        // 5. Create and add emoji item
        emojis.forEach((emoji, index) => {
            const item = createEmojiItem(emoji);
            grid.appendChild(item);
        });
        
        console.log(`✅ Finished rendering ${emojis.length} emojis`);
    }

        // createemojiitem
        // renderer.js - Revise createEmojiItem function
    function createEmojiItem(emoji) {
        if (!emoji || !emoji.char) {
            console.warn('⚠️  Invalid emoji object:', emoji);
            return document.createElement('div');
        }
        
        const div = document.createElement('div');
        div.className = 'emoji-item';
        
        // Force inline styles
        div.style.cssText = `
            width: 64px !important;
            height: 64px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            background: var(--surface-elevated, white) !important;
            border: 1px solid var(--border, #e2e8f0) !important;
            border-radius: 12px !important;
            font-size: 32px !important;
            cursor: pointer !important;
            transition: all 0.2s ease !important;
            position: relative !important;
            overflow: hidden !important;
            user-select: none !important;
        `;
        
        // hover effect
        div.addEventListener('mouseenter', () => {
            div.style.transform = 'scale(1.05)';
            div.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
            div.style.borderColor = 'var(--primary, #667eea)';
        });
        
        div.addEventListener('mouseleave', () => {
            div.style.transform = 'scale(1)';
            div.style.boxShadow = 'none';
            div.style.borderColor = 'var(--border, #e2e8f0)';
        });
        
        // Show only emoji, not name
        div.textContent = emoji.char;
        div.title = emoji.name || emoji.char;
        
        // click event
        div.addEventListener('click', (e) => {
            e.stopPropagation();
            selectEmoji(emoji);
        });
        
        return div;
    }

    // chooseemoji
    async function selectEmoji(emoji) {
        // Update selected status
        document.querySelectorAll('.emoji-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        const selectedItem = document.querySelector(`.emoji-item[data-id="${emoji.id}"]`);
        if (selectedItem) {
            selectedItem.classList.add('selected');
        }
        
        selectedEmoji = emoji;
        
        // Update details panel
        updateDetailPanel(emoji);
        
        // Add to recently used
        await addToRecent(emoji);
        
        // Update status bar
        updateSelectedInfo(emoji.name);
    }

    // Update details panel
    function updateDetailPanel(emoji) {
        const panel = document.getElementById('detail-panel');
        panel.classList.add('show');
        
        document.getElementById('detail-emoji').textContent = emoji.char;
        document.getElementById('detail-name').textContent = emoji.name;
        document.getElementById('detail-codepoint').textContent = `U+${emoji.codePoints}`;
        document.getElementById('detail-version').textContent = `Emoji ${emoji.version}`;
        document.getElementById('detail-category').textContent = emoji.category;
        
        // Update keywords
        const keywordsContainer = document.getElementById('detail-keywords');
        keywordsContainer.innerHTML = '';
        
        if (emoji.keywords && emoji.keywords.length > 0) {
            emoji.keywords.forEach(keyword => {
                const tag = document.createElement('span');
                tag.className = 'keyword-tag';
                tag.textContent = keyword;
                keywordsContainer.appendChild(tag);
            });
        }
        
        // Update favorite button
        const isFavorite = favoriteEmojis.some(f => f.id === emoji.id);
        const favoriteBtn = document.getElementById('btn-favorite');
        favoriteBtn.innerHTML = isFavorite ? 
            '<i class="fas fa-star"></i>' : 
            '<i class="far fa-star"></i>';
    }

    // Close details panel
    function closeDetailPanel() {
        const panel = document.getElementById('detail-panel');
        if (panel) {
            panel.classList.remove('show');
            console.log('📭 Detail panel closed');
        }
        
        // Optional：Clear currently selectedemojiHighlight status
        document.querySelectorAll('.emoji-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        // Optional：Update status bar
        updateSelectedInfo('Panel closed');
    }

    // Add to recently used
    async function addToRecent(emoji) {
        // Actually should use：window.electronAPI.addToRecent(emoji)
        
        // Update local array
        recentEmojis = recentEmojis.filter(e => e.id !== emoji.id);
        recentEmojis.unshift(emoji);
        
        // keep the most30indivual
        if (recentEmojis.length > 30) {
            recentEmojis = recentEmojis.slice(0, 30);
        }
        
        // If currently showing recently used, update view
        if (currentView === 'recent') {
            renderEmojiGrid(recentEmojis);
        }
    }

    // Load recently usedemoji
    async function loadRecentEmojis() {
        // Actually should use：recentEmojis = await window.electronAPI.getRecentEmojis();
        // simulated data
        recentEmojis = [];
    }

    // Load favoritesemoji
    async function loadFavorites() {
        // Actually should use：favoriteEmojis = await window.electronAPI.getFavorites();
        // simulated data
        favoriteEmojis = [];
    }

    // Set event listener
    function setupEventListeners() {
        // search input
        const searchInput = document.getElementById('search-input');
        const clearSearch = document.getElementById('clear-search');
        
        searchInput.addEventListener('input', debounce((e) => {
            const query = e.target.value.trim();
            
            if (query === '') {
                // Return to current category view
                showCategoryView(currentCategory);
                return;
            }
            
            // Perform a search
            performSearch(query);
        }, 300));
        
        clearSearch.addEventListener('click', () => {
            searchInput.value = '';
            searchInput.focus();
            showCategoryView(currentCategory);
        });
        
        // copy button
        document.getElementById('btn-copy-char').addEventListener('click', () => {
            if (selectedEmoji) {
                copyToClipboard(selectedEmoji.char);
                showNotification(`Copied: ${selectedEmoji.char}`);
            }
        });
        
        document.getElementById('btn-copy-code').addEventListener('click', () => {
            if (selectedEmoji) {
                copyToClipboard(`U+${selectedEmoji.codePoints}`);
                showNotification(`Code point copied: U+${selectedEmoji.codePoints}`);
            }
        });
        
        // favorite button
        document.getElementById('btn-favorite').addEventListener('click', async () => {
            if (selectedEmoji) {
                await toggleFavorite(selectedEmoji);
            }
        });

        document.getElementById('btn-close-detail').addEventListener('click', closeDetailPanel);
        
        // View switch button
        document.getElementById('btn-recent').addEventListener('click', () => {
            updateActiveTab('btn-recent');
            showRecentView();
        });
        
        document.getElementById('btn-favorites').addEventListener('click', () => {
            updateActiveTab('btn-favorites');
            showFavoritesView();
        });
        
        document.getElementById('btn-settings').addEventListener('click', () => {
            showSettings();
        });
        
        // window control
        document.getElementById('btn-minimize').addEventListener('click', () => {
            window.electronAPI.minimizeWindow();
        });
        
        document.getElementById('btn-close').addEventListener('click', () => {
            window.electronAPI.closeWindow();
        });

        const categoriesContainer = document.getElementById('categories-container');
        if (categoriesContainer) {
            categoriesContainer.addEventListener('click', (e) => {
                const categoryBtn = e.target.closest('.category-btn');
                if (categoryBtn) {
                    // Clean search input
                    const searchInput = document.getElementById('search-input');
                    if (searchInput) {
                        searchInput.value = '';
                        // Trigger input event to clear possible search results
                        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }
            });
        }
        console.log('✅ Event listeners set up');
        setupDatabaseUI();
    }

    // Perform a search
    // renderer.js - Revise performSearch function
    async function performSearch(query) {
        console.log(`🔍 Searching: "${query}"`);
        viewState.setSearchMode(query);
        currentView = 'search';
        
        try {
            const grid = document.getElementById('emoji-grid');
            const emptyState = document.getElementById('empty-state');
            
            // 1. Make sure it displays correctly/hide
            if (emptyState) {
                emptyState.classList.remove('show');
                emptyState.style.display = 'none';
            }
            
            // 2. show loading status
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;">🔍 Searching...</div>';
            grid.style.display = 'grid';
            
            // 3. Perform a search
            const result = await window.electronAPI.searchEmojis(query, currentCategory, 200);
            
            // 4. Processing results
            if (!result.emojis || result.emojis.length === 0) {
                // Show empty status
                grid.innerHTML = '';
                grid.style.display = 'none';
                
                if (emptyState) {
                    emptyState.classList.add('show');
                    emptyState.style.display = 'flex';
                    emptyState.style.flexDirection = 'column';
                    emptyState.style.alignItems = 'center';
                    emptyState.style.justifyContent = 'center';
                    emptyState.style.height = '200px';
                }
                
                updateSelectedInfo('No matching emoji found');
            } else {
                // Hide empty state
                if (emptyState) {
                    emptyState.classList.remove('show');
                    emptyState.style.display = 'none';
                }
                
                // Rendering results
                renderEmojiGrid(result.emojis);
                updateSelectedInfo(`Found ${result.emojis.length} results`);
            }
        } catch (error) {
            console.error('Search failed:', error);
            updateSelectedInfo('Search error');
        }
    }

    // Dedicated search error handling function
    function showSearchError(message, gridElement = null) {
        console.error('🔴 Search error:', message);
        
        // Update status bar information
        updateSelectedInfo(message);
        
        // Show error message in grid
        const grid = gridElement || document.getElementById('emoji-grid');
        if (grid) {
            grid.innerHTML = `
                <div class="search-error" style="
                    grid-column: 1 / -1;
                    text-align: center;
                    padding: 40px;
                    color: var(--danger);
                    border: 2px solid var(--danger);
                    border-radius: 12px;
                    background: rgba(239, 68, 68, 0.1);
                ">
                    <div style="font-size: 48px; margin-bottom: 16px;">❌</div>
                    <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Search Error</div>
                    <div style="font-size: 14px; color: var(--text-secondary);">${message}</div>
                    <button onclick="retrySearch()" style="
                        margin-top: 16px;
                        padding: 8px 16px;
                        background: var(--danger);
                        color: white;
                        border: none;
                        border-radius: 6px;
                        cursor: pointer;
                        font-size: 14px;
                    ">
                        Retry Search
                    </button>
                </div>
            `;
            grid.style.display = 'grid';
        }
        
        // Hide empty state
        const emptyState = document.getElementById('empty-state');
        if (emptyState) {
            emptyState.classList.remove('show');
        }
    }

    // Retry search function（Exposed to the whole world）
    window.retrySearch = function() {
        const searchInput = document.getElementById('search-input');
        if (searchInput && searchInput.value.trim()) {
            performSearch(searchInput.value.trim());
        } else {
            showCategoryView(currentCategory);
        }
    };

    // Show recently used views
    function showRecentView() {
        currentView = 'recent';
        updateActiveTab('btn-recent');
        renderEmojiGrid(recentEmojis);
        updateSelectedInfo(`Recently used (${recentEmojis.length})`);
    }

    // Show favorites view
    function showFavoritesView() {
        currentView = 'favorites';
        updateActiveTab('btn-favorites');
        renderEmojiGrid(favoriteEmojis);
        updateSelectedInfo(`collect (${favoriteEmojis.length})`);
    }

    // Switch collection status
    async function toggleFavorite(emoji) {
        // Actually should use：favoriteEmojis = await window.electronAPI.toggleFavorite(emoji);
        
        const index = favoriteEmojis.findIndex(f => f.id === emoji.id);
        const favoriteBtn = document.getElementById('btn-favorite');
        
        if (index > -1) {
            // Cancel favorites
            favoriteEmojis.splice(index, 1);
            favoriteBtn.innerHTML = '<i class="far fa-star"></i>';
        } else {
            // Add to favorites
            favoriteEmojis.push(emoji);
            favoriteBtn.innerHTML = '<i class="fas fa-star"></i>';
        }
        
        // renewemojiItem's favorite status
        const emojiItem = document.querySelector(`.emoji-item[data-id="${emoji.id}"]`);
        if (emojiItem) {
            if (index > -1) {
                emojiItem.classList.remove('favorite');
            } else {
                emojiItem.classList.add('favorite');
            }
        }
        
        // If favorites view is currently displayed, update list
        if (currentView === 'favorites') {
            showFavoritesView();
        }
    }

    // Show settings panel
    function showSettings() {
        currentView = 'settings';
        updateActiveTab('btn-settings');
        document.getElementById('settings-overlay').classList.add('show');
        loadDatabaseInfo();
    }

    // Utility function
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    function showLoading(show) {
        // Implement loading indicator
    }

    function showError(message) {
        // Show error message
        console.error(message);
    }

    function showNotification(message) {
        // Implement notifications
        console.log(message);
    }

    function updateActiveTab(tabId) {
        document.querySelectorAll('.action-tab').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.category-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
    }

    function updateEmojiCount(count) {
        document.getElementById('emoji-count').textContent = `In total ${count} emojis`;
    }

    function updateSelectedInfo(info) {
        document.getElementById('selected-info').textContent = info;
    }

    async function copyToClipboard(text) {
        try {
            // Actually should use：await window.electronAPI.copyToClipboard(text);
            await navigator.clipboard.writeText(text);
        } catch (err) {
            console.error('Copy failed:', err);
        }
    }

    function showEmojiContextMenu(e, emoji) {
        // Implement right-click menu
        e.preventDefault();
    }

    // event handling
    function setupDatabaseUI() {
        console.log('💾 setupDatabaseUI() Start execution');
    
        function setupButtonEvents() {
            // existing button
            const checkUpdateBtn = document.getElementById('btn-check-update');
            const exportBtn = document.getElementById('btn-export-data');
            const clearBtn = document.getElementById('btn-clear-data');
            
            // New button（HTMLYes but not bound before）
            const initDbBtn = document.getElementById('btn-init-db');
            const updateDbBtn = document.getElementById('btn-update');
            
            console.log('button found:', {
                checkUpdate: checkUpdateBtn,
                export: exportBtn,
                clear: clearBtn,
                initDb: initDbBtn,      // New
                updateDb: updateDbBtn   // New
            });
            
            // 1. Check for updates button
            if (checkUpdateBtn) {
                checkUpdateBtn.addEventListener('click', async () => {
                    console.log('🔄 Check for updates button clicked');
                    const result = await window.electronAPI.databaseCheckUpdates();
                    if (result.updateAvailable) {
                        showToast('An update is available', result.reason, 'info');
                        
                        // Ask the user if they want to update now
                        if (confirm('Updating may take seconds. Continue?')) {
                            startDatabaseUpdate();
                        }
                    } else {
                        showToast('Already the latest version', 'Database is up to date', 'success');
                    }
                });
            }
            
            // 2. Initialize database button
            if (initDbBtn) {
                initDbBtn.addEventListener('click', async () => {
                    console.log('🔄 The Initialize Database button is clicked');
                    
                    if (confirm('This will clear existing data and reinitialize. Continue?')) {
                        showLoading(true);
                        try {
                            const result = await window.electronAPI.databaseInit(true);
                            if (result.success) {
                                showToast('Initialization successful', `Added ${result.count} expression`, 'success');
                                // refreshUI
                                location.reload();
                            } else {
                                showToast('Initialization failed', result.error, 'error');
                            }
                        } catch (error) {
                            showToast('Initialization failed', error.message, 'error');
                        } finally {
                            showLoading(false);
                        }
                    }
                });
            }
            
            // 3. Update database button
            if (updateDbBtn) {
                updateDbBtn.addEventListener('click', () => {
                    console.log('📡 Update database button is clicked');
                    startDatabaseUpdate();
                });
            }
            
            // 4. export button
            if (exportBtn) {
                exportBtn.addEventListener('click', () => {
                    showToast('coming soon', 'Export feature is under development', 'info');
                });
            }
            
            // 5. clear cache button
            if (clearBtn) {
                clearBtn.addEventListener('click', () => {
                    if (confirm('Are you sure you want to clear cache?')) {
                        localStorage.clear();
                        showToast('cache cleared', 'App cache has been cleared', 'success');
                    }
                });
            }
        }
        
        // Try setting it up now, retry if element does not exist
        setupButtonEvents();
        
        // If the button is not found, retry（possibleDOMNot fully loaded yet）
        if (!document.getElementById('btn-check-update')) {
            console.log('🔁 Button not found, retry later...');
            setTimeout(setupButtonEvents, 300);
            setTimeout(setupButtonEvents, 1000); // double insurance
        }
        
        console.log('✅ setupDatabaseUI() Execution completed');
    }

    // Update progress processing
    async function startDatabaseUpdate() {
        console.log('🚀 Start database update...');
        
        // 1. Get and set the update button state
        const updateBtn = document.getElementById('btn-update');
        const updateIcon = updateBtn?.querySelector('i');
        
        if (!updateBtn || !updateIcon) {
            console.error('❌ Update button not found');
            return;
        }
        
        // Save original state
        const originalTitle = updateBtn.title;
        const originalHTML = updateBtn.innerHTML;
        
        // Set to update status
        updateBtn.title = 'Updating...';
        updateBtn.innerHTML = '<i class="fas fa-sync-alt spinning"></i> <span>Updating...</span>';
        updateBtn.disabled = true;
        updateBtn.style.opacity = '0.7';
        updateBtn.style.cursor = 'wait';
        
        // 2. Confirmation dialog
        try {
            await window.electronAPI.setPreventHide?.(true);
        } catch (e) {}
        
        const confirmed = confirm('Updating may take seconds. Continue?');
        
        try {
            await window.electronAPI.setPreventHide?.(false);
        } catch (e) {}
        
        if (!confirmed) {
            console.log('❌ User cancels update');
            resetButton();
            return;
        }
        
        console.log('✅ User confirms update');
        
        try {
            // 3. perform update
            const result = await window.electronAPI.databaseUpdate();
            
            if (result.success) {
                console.log('✅ Update successful');
                showToast('Update successful', 
                    `Updated ${result.count} emojis for ${result.categories} categories`, 
                    'success');
                
                // delayed refreshUI
                setTimeout(async () => {
                    await refreshUIAfterUpdate();
                }, 500);
                
            } else {
                console.error('❌ Update failed:', result.error);
                showToast('Update failed', result.error, 'error');
            }
            
        } catch (error) {
            console.error('❌ An error occurred during update:', error);
            showToast('Update error', error.message, 'error');
            
        } finally {
            // 4. Restore button state（Delay1Let users see the results in seconds）
            setTimeout(resetButton, 1000);
        }
        
        // reset button function
        function resetButton() {
            updateBtn.title = originalTitle;
            updateBtn.innerHTML = originalHTML;
            updateBtn.disabled = false;
            updateBtn.style.opacity = '';
            updateBtn.style.cursor = '';
        }
    }

    // Load database information
    async function loadDatabaseInfo() {
        console.log('📊 loadDatabaseInfo() Start execution');
        
        try {
            // First check if the element exists
            const totalCountEl = document.getElementById('db-total-count');
            const categoryCountEl = document.getElementById('db-category-count');
            const lastUpdatedEl = document.getElementById('db-last-updated');
            const emojiCountEl = document.getElementById('emoji-count');
            
            if (!totalCountEl || !categoryCountEl || !lastUpdatedEl || !emojiCountEl) {
                console.warn('⚠️ The database information element has not been loaded yet, retry later...');
                setTimeout(loadDatabaseInfo, 500); // 500msTry again later
                return;
            }
            
            console.log('✅ allHTMLElement found');
            
            const info = await window.electronAPI.getDatabaseInfo();
            console.log('Obtained database information:', info);
            
            // Set up safely nowinnerHTML
            totalCountEl.textContent = info.total || 0;
            categoryCountEl.textContent = info.categories || 0;
            lastUpdatedEl.textContent = info.lastUpdated ? 
                new Date(info.lastUpdated).toLocaleDateString() : 'Never';
            emojiCountEl.textContent = `${info.total || 0} emojis`;
            
            console.log('✅ Database information update completed');
            
        } catch (error) {
            console.error('❌ Failed to obtain database information:', error);
            // Can display user-friendly prompts
            showToast('Database error', 'Failed to load database info', 'error');
        }
    }

    // at the end of the file（before the last brace）add this function
    async function refreshUIAfterUpdate() {
        console.log('🔄 Refresh after updateUI...');
        
        try {
            // show loading status
            showLoading(true);
            
            // 1. Refresh database information
            await loadDatabaseInfo();
            
            // 2. Reload categories（This will update the count of the category button）
            await loadCategories();
            
            // 3. Refresh content based on current view
            switch (currentView) {
                case 'category':
                    console.log(`Refresh category view: ${currentCategory}`);
                    await showCategoryView(currentCategory);
                    break;
                    
                case 'search':
                    if (viewState.lastSearchQuery) {
                        console.log(`Refresh search view: "${viewState.lastSearchQuery}"`);
                        await performSearch(viewState.lastSearchQuery);
                    } else {
                        await showCategoryView('all');
                    }
                    break;
                    
                case 'recent':
                    console.log('Refresh recently used view');
                    showRecentView();
                    break;
                    
                case 'favorites':
                    console.log('Refresh favorites view');
                    showFavoritesView();
                    break;
                    
                default:
                    await showCategoryView('all');
            }
            
            // 4. Update status bar
            const dbInfo = await window.electronAPI.getDatabaseInfo();
            updateEmojiCount(dbInfo.total);
            
            console.log('✅ UIRefresh completed');
            
        } catch (error) {
            console.error('❌ refreshUIfail:', error);
            showToast('Refresh failed', error.message, 'warning');
        } finally {
            showLoading(false);
        }
    }
});