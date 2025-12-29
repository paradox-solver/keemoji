// search engine - use Fuse.js Perform fuzzy search
class EmojiSearchEngine {
    constructor() {
        this.fuse = null;
        this.isReady = false;
        this.cache = new Map();
        this.maxCacheSize = 100;
    }

    async initialize(emojis) {
        console.time('Initialize search index');
        
        // dynamic import Fuse.js（avoid blocking）
        const Fuse = (await import('https://cdn.jsdelivr.net/npm/fuse.js@6.6.2/dist/fuse.esm.js')).default;
        
        // Prepare to search data
        const searchData = emojis.map(emoji => ({
            id: emoji.id,
            char: emoji.char,
            name: emoji.name,
            keywords: emoji.keywords || [],
            category: emoji.category,
            codePoints: emoji.codePoints
        }));

        // Configuration Fuse.js
        this.fuse = new Fuse(searchData, {
            keys: [
                { name: 'name', weight: 2 },
                { name: 'keywords', weight: 1.5 },
                { name: 'category', weight: 0.5 },
                { name: 'codePoints', weight: 1 }
            ],
            threshold: 0.3, // fuzzy matching threshold（0-1，The smaller, the stricter）
            includeScore: true,
            includeMatches: true,
            minMatchCharLength: 1,
            ignoreLocation: true, // Allows matching anywhere
            shouldSort: true,
            findAllMatches: true,
            useExtendedSearch: true
        });

        this.isReady = true;
        console.timeEnd('Initialize search index');
        console.log(`Indexed ${searchData.length} emojis`);
    }

    search(query, options = {}) {
        if (!this.isReady || !query.trim()) {
            return options.defaultResults || [];
        }

        // Check cache
        const cacheKey = `${query}|${JSON.stringify(options)}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        let searchQuery = query;
        
        // Handle special searches
        if (this.isCodePointQuery(query)) {
            // code point search：U+1F600 or 1F600
            const code = query.replace(/^U\+/i, '').toUpperCase();
            searchQuery = `codePoints:"${code}"`;
        } else if (this.isUnicodeRangeQuery(query)) {
            // Unicoderange search：U+1F600..U+1F64F
            const match = query.match(/U\+([0-9A-F]+)\.\.\.?U\+([0-9A-F]+)/i);
            if (match) {
                const start = parseInt(match[1], 16);
                const end = parseInt(match[2], 16);
                return this.searchByUnicodeRange(start, end);
            }
        }

        // Perform a search
        const results = this.fuse.search(searchQuery, {
            limit: options.limit || 200
        });

        // Process search results
        const processed = results.map(result => ({
            ...result.item,
            score: result.score,
            matches: result.matches
        }));

        // cache results
        this.addToCache(cacheKey, processed);

        return processed;
    }

    isCodePointQuery(query) {
        return /^U\+?[0-9A-F]{4,}$/i.test(query.trim());
    }

    isUnicodeRangeQuery(query) {
        return /U\+[0-9A-F]+\.\.\.?U\+[0-9A-F]+/i.test(query);
    }

    searchByUnicodeRange(start, end) {
        // Here you need to access the original data
        // In actual implementation，should be queried from the database
        return [];
    }

    searchByCategory(category) {
        if (!this.isReady) return [];
        
        return this.fuse.search(`category:"${category}"`, {
            limit: 1000
        }).map(r => r.item);
    }

    addToCache(key, value) {
        if (this.cache.size >= this.maxCacheSize) {
            // Remove oldest cache（MapIterate in insertion order）
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }
        this.cache.set(key, value);
    }

    clearCache() {
        this.cache.clear();
    }

    // Get popular search suggestions
    getSearchSuggestions(query, limit = 5) {
        if (!query.trim()) return [];
        
        const results = this.search(query, { limit: 10 });
        const suggestions = new Set();
        
        results.forEach(result => {
            // Extract keywords from matching fields as suggestions
            if (result.matches) {
                result.matches.forEach(match => {
                    match.indices.forEach(([start, end]) => {
                        const text = match.value.substring(start, end + 1);
                        if (text.length > 2) {
                            suggestions.add(text.toLowerCase());
                        }
                    });
                });
            }
            
            // Add words in name
            result.name.split(' ').forEach(word => {
                if (word.length > 3 && word.toLowerCase().includes(query.toLowerCase())) {
                    suggestions.add(word.toLowerCase());
                }
            });
        });
        
        return Array.from(suggestions).slice(0, limit);
    }
}

// Global search engine instance
window.emojiSearchEngine = new EmojiSearchEngine();