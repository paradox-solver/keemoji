const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs').promises;
const { app } = require('electron');
const https = require('https');
const { URL } = require('url');

class DatabaseManager {
    constructor() {
        this.userDataPath = app.getPath('userData');
        this.dataDir = path.join(this.userDataPath, 'data');
        this.dbPath = path.join(this.dataDir, 'database.db');
        console.log('📁 Database path:', this.dbPath);
        this.updateLogPath = path.join(this.dataDir, 'update-log.json');
        
        this.unicodeVersion = '15.1';
        this.baseUrl = `https://unicode.org/Public/emoji/${this.unicodeVersion}/`;
        this.dataFiles = [
            'emoji-test.txt',
            'emoji-sequences.txt',
            'emoji-zwj-sequences.txt'
        ];
        
        this.db = null;
        this.isConnected = false;
    }
    
    // Connect to database（Compatible with existing code）
    async connect() {
        if (this.isConnected && this.db) {
            return this.db;
        }
        
        console.log('🔌 Connect to database:', this.dbPath);
        
        // Make sure the directory exists
        const dbDir = path.dirname(this.dbPath);
        await fs.mkdir(dbDir, { recursive: true });
        
        return new Promise((resolve, reject) => {
            // use OPEN_READWRITE | OPEN_CREATE Make sure the file is created if it does not exist
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('❌ Database connection failed:', err.message);
                    reject(err);
                    return;
                }
                
                console.log('✅ Database connection successful');
                this.isConnected = true;
                this.db.serialize();
                this.db.configure("busyTimeout", 5000);
                
                // Automate the initialization process
                this.initializeDatabase()
                    .then(() => resolve(this.db))
                    .catch(reject);
            });
        });
    }

    async initializeDatabase() {
        try {
            // 1. Create table structure
            await this.createTables();
            
            // 2. Check database status
            const count = await this.getEmojiCount();
            console.log(`📊 Database status check: ${count} expression`);
            
            // 3. if database is empty, automatic initialization
            if (count === 0) {
                console.log('🔄 Empty database detected, automatic initialization...');
                const initResult = await this.initDatabase(true);
                
                if (initResult.success) {
                    console.log(`✅ Automatic initialization completed, added ${initResult.count} expression`);
                } else {
                    console.warn('⚠️ Automatic initialization failed:', initResult.error);
                }
            }
        } catch (error) {
            console.error('❌ Database initialization failed:', error);
            // Noreject, Let the app continue running（Just no data）
        }
    }
    
    // Create table
    async createTables() {
        return new Promise((resolve, reject) => {
            this.db.serialize(() => {
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS emojis (
                        id INTEGER PRIMARY KEY,
                        char TEXT NOT NULL,
                        name TEXT NOT NULL,
                        keywords TEXT,
                        codePoints TEXT NOT NULL,
                        category TEXT,
                        subcategory TEXT,
                        version TEXT,
                        status TEXT,
                        sort_order INTEGER DEFAULT 9999
                    )
                `, (err) => {
                    if (err) reject(err);
                    
                    // Create index
                    this.db.run('CREATE INDEX IF NOT EXISTS idx_name ON emojis(name)', (err) => {
                        if (err) reject(err);
                        
                        this.db.run('CREATE INDEX IF NOT EXISTS idx_category ON emojis(category)', (err) => {
                            if (err) reject(err);
                            
                            this.db.run('CREATE INDEX IF NOT EXISTS idx_codePoints ON emojis(codePoints)', (err) => {
                                if (err) reject(err);
                                resolve();
                            });
                        });
                    });
                });
            });
        });
    }
    
    // Disconnect
    async disconnect() {
        if (!this.db || !this.isConnected) {
            console.log('🔌 Database not connected, no need to close');
            return Promise.resolve();
        }
        
        return new Promise((resolve, reject) => {
            console.log('🔌 Closing database connection...');
            
            const timeout = setTimeout(() => {
                console.warn('⚠️  Database shutdown timeout, force close');
                this.db = null;
                this.isConnected = false;
                resolve();
            }, 3000);
            
            this.db.close((err) => {
                clearTimeout(timeout);
                
                if (err) {
                    if (err.code === 'SQLITE_MISUSE' || err.message.includes('closed')) {
                        console.log('ℹ️  Database connection closed, ignore errors');
                        this.db = null;
                        this.isConnected = false;
                        resolve();
                    } else {
                        console.error('❌ Failed to close database connection:', err.message);
                        reject(err);
                    }
                } else {
                    console.log('✅ The database connection was closed gracefully');
                    this.db = null;
                    this.isConnected = false;
                    resolve();
                }
            });
        });
    }
    
    // query function（Keep existing interface）
    async query(sql, params = []) {
        await this.connect(); // Make sure you are connected
        
        return new Promise((resolve, reject) => {
            console.log(`📝 Query: ${sql.substring(0, 60)}...`);
            
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    console.error('❌ Query failed:', err.message);
                    console.error('SQL:', sql.substring(0, 100));
                    reject(err);
                } else {
                    console.log(`✅ Query successful, return ${rows.length} OK`);
                    resolve(rows);
                }
            });
        });
    }
    
    // parse emoji OK
    parseEmojiRow(row) {
        try {
            return {
                id: row.id,
                char: row.char,
                name: row.name,
                keywords: row.keywords ? JSON.parse(row.keywords) : [],
                codePoints: row.codePoints,
                category: row.category || 'Uncategorized',
                subcategory: row.subcategory || '',
                version: row.version || '1.0',
                status: row.status || 'fully-qualified'
            };
        } catch (error) {
            console.error('parse emoji line failed:', error);
            return {
                id: row.id,
                char: row.char,
                name: row.name,
                keywords: [],
                codePoints: row.codePoints,
                category: row.category || 'Uncategorized',
                version: '1.0'
            };
        }
    }
    
    // ============ Database operationsAPI（Keep existing interface） ============
    
    async getCategories() {
        console.log('📊 Get category...');
        const rows = await this.query(`
            SELECT category, COUNT(*) as count 
            FROM emojis 
            WHERE category IS NOT NULL AND category != ''
            GROUP BY category 
            ORDER BY category
        `);
        
        const iconMap = {
            'Smileys & Emotion': '😀',
            'People & Body': '👋',
            'Animals & Nature': '🐶',
            'Food & Drink': '🍎',
            'Travel & Places': '🚗',
            'Activities': '⚽',
            'Objects': '💡',
            'Symbols': '❤️',
            'Flags': '🇨🇳',
            'Sequences': '🔤'
        };
        
        const categories = rows.map(row => ({
            name: row.category,
            count: row.count,
            icon: iconMap[row.category] || '📁'
        }));
        
        console.log(`✅ Get ${categories.length} categories`);
        return categories;
    }
    
    async searchEmojis(queryStr, options = {}) {
        console.log(`🔍 search: "${queryStr}"`);
        
        if (!queryStr || queryStr.trim() === '') {
            console.log('⚠️  Empty search, Return empty result');
            return { emojis: [], total: 0 };
        }
        
        let sql = `
            SELECT * FROM emojis 
            WHERE (
                name LIKE ? OR 
                keywords LIKE ? OR
                codePoints LIKE ?
            )
        `;
        
        let params = [`%${queryStr}%`, `%${queryStr}%`, `%${queryStr}%`];
        
        if (options.category && options.category !== 'all') {
            sql += ' AND category = ?';
            params.push(options.category);
        }
        
        sql += ' ORDER BY id LIMIT ?';
        params.push(options.limit || 200);
        
        const rows = await this.query(sql, params);
        
        let total = rows.length;
        if (rows.length > 0) {
            const countSql = `
                SELECT COUNT(*) as total FROM emojis 
                WHERE name LIKE ? OR keywords LIKE ?
            `;
            const countResult = await this.query(countSql, [`%${queryStr}%`, `%${queryStr}%`]);
            total = countResult[0]?.total || rows.length;
        }
        
        console.log(`✅ Search completed, turn up ${rows.length} results (common ${total} indivual)`);
        return {
            emojis: rows.map(this.parseEmojiRow),
            total: total
        };
    }
    
    async getEmojisByCategory(category, page = 1, pageSize = 200) {
        console.log(`📂 Get category: ${category} (No. ${page} Page)`);
        
        let sql = 'SELECT * FROM emojis';
        let params = [];
        
        if (category !== 'all') {
            sql += ' WHERE category = ?';
            params.push(category);
        }
        
        sql += ' ORDER BY id LIMIT ? OFFSET ?';
        params.push(pageSize, (page - 1) * pageSize);
        
        const rows = await this.query(sql, params);
        
        let total = 0;
        if (page === 1 || rows.length === pageSize) {
            let countSql = 'SELECT COUNT(*) as total FROM emojis';
            let countParams = [];
            
            if (category !== 'all') {
                countSql += ' WHERE category = ?';
                countParams = [category];
            }
            
            const countResult = await this.query(countSql, countParams);
            total = countResult[0]?.total || 0;
        }
        
        console.log(`✅ Get ${rows.length} indivual emoji`);
        return {
            emojis: rows.map(this.parseEmojiRow),
            total: total
        };
    }
    
    async getAllEmojis(page = 1, pageSize = 200) {
        console.log(`📂 Get allemoji (No.${page}Page)`);
        
        const offset = (page - 1) * pageSize;
        const sql = 'SELECT * FROM emojis ORDER BY id LIMIT ? OFFSET ?';
        const params = [pageSize, offset];
        
        const rows = await this.query(sql, params);
        
        // Get total（Only needs to be calculated on the first page）
        let total = 0;
        if (page === 1 || rows.length === pageSize) {
            const countResult = await this.query('SELECT COUNT(*) as total FROM emojis');
            total = countResult[0]?.total || 0;
        }
        
        console.log(`✅ Get ${rows.length} indivualemoji`);
        return {
            emojis: rows.map(this.parseEmojiRow),
            total: total
        };
    }

    async getEmojiCount() {
        console.log('🧮 get emoji total...');
        const result = await this.query('SELECT COUNT(*) as count FROM emojis');
        const count = result[0]?.count || 0;
        console.log(`✅ emoji total: ${count}`);
        return count;
    }
    
    async getDatabaseInfo() {
        console.log('📋 Get database information...');
        
        await this.connect(); // Make sure you are connected
        
        return new Promise((resolve, reject) => {
            this.db.get(`
                SELECT 
                    COALESCE((SELECT version FROM emojis LIMIT 1), 'Unknown') as version,
                    COUNT(*) as total,
                    COUNT(DISTINCT category) as categories
                FROM emojis
            `, async (err, row) => {
                if (err) {
                    console.error('❌ Failed to obtain database information:', err);
                    reject(err);
                    return;
                }
                
                // Check the change log
                let lastUpdated = 'unknown';
                try {
                    const logExists = await fs.access(this.updateLogPath)
                        .then(() => true)
                        .catch(() => false);
                    
                    if (logExists) {
                        const logData = JSON.parse(await fs.readFile(this.updateLogPath, 'utf-8'));
                        lastUpdated = new Date(logData.lastUpdated).toLocaleDateString();
                    }
                } catch (logErr) {
                    console.warn('Unable to read update log:', logErr);
                }
                
                const info = {
                    version: row?.version || 'Unknown',
                    total: row?.total || 0,
                    categories: row?.categories || 0,
                    lastUpdated: lastUpdated,
                    path: this.dbPath,
                    unicodeVersion: this.unicodeVersion
                };
                
                console.log(`✅ Database information: ${info.total} emoji, ${info.categories} Classification`);
                resolve(info);
            });
        });
    }
    
    // ============ Database management functions（fromdb-manager.jstransplant） ============
    
    async initDatabase(sampleData = true) {
        try {
            console.log('🔄 Initialize database...');
            
            // Make sure the directory exists（copyPythonlogic）
            const fs = require('fs').promises;
            await fs.mkdir(this.dataDir, { recursive: true });
            
            // Connect to database
            await this.connect();
            
            // Check existing data（copyPythonlogic）
            const count = await this.getEmojiCount();
            
            if (count === 0 && sampleData) {
                console.log('📝 Database is empty, Insert sample data...');
                const insertedCount = await this.insertSampleData();
                console.log(`✅ Database initialization completed: ${this.dbPath}`);
                return { success: true, count: insertedCount };
            } else {
                console.log(`📊 Database already exists ${count} records`);
                return { success: true, count };
            }
            
        } catch (error) {
            console.error('❌ Database initialization failed:', error);
            return { success: false, error: error.message };
        }
    }
    
    async insertSampleData() {
        const sampleEmojis = [
            {
                id: 1,
                char: '😀',
                name: 'grinning face',
                keywords: JSON.stringify(['face', 'grin', 'smile', 'happy', 'smiley face', 'happy']),
                codePoints: '1F600',
                category: 'Smileys & Emotion',
                subcategory: 'face-smiling',
                version: '1.0',
                status: 'fully-qualified'
            },
            {
                id: 2,
                char: '😂',
                name: 'face with tears of joy',
                keywords: JSON.stringify(['face', 'tears', 'joy', 'laugh', 'cry with laughter', 'laughing out loud']),
                codePoints: '1F602',
                category: 'Smileys & Emotion',
                subcategory: 'face-smiling',
                version: '1.0',
                status: 'fully-qualified'
            },
            {
                id: 3,
                char: '👍',
                name: 'thumbs up',
                keywords: JSON.stringify(['thumbs', 'up', 'ok', 'good', 'praise', 'good']),
                codePoints: '1F44D',
                category: 'People & Body',
                subcategory: 'hand-fingers-closed',
                version: '1.0',
                status: 'fully-qualified'
            },
            {
                id: 4,
                char: '❤️',
                name: 'red heart',
                keywords: JSON.stringify(['heart', 'red', 'love', 'Heart', 'love', 'red heart']),
                codePoints: '2764-FE0F',
                category: 'Smileys & Emotion',
                subcategory: 'emotion',
                version: '1.0',
                status: 'fully-qualified'
            },
            {
                id: 5,
                char: '🔥',
                name: 'fire',
                keywords: JSON.stringify(['fire', 'flame', 'hot', 'fire', 'flame', 'Popular']),
                codePoints: '1F525',
                category: 'Travel & Places',
                subcategory: 'sky & weather',
                version: '1.0',
                status: 'fully-qualified'
            }
        ];
        
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO emojis 
                (id, char, name, keywords, codePoints, category, subcategory, version, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            
            sampleEmojis.forEach(emoji => {
                stmt.run([
                    emoji.id,
                    emoji.char,
                    emoji.name,
                    emoji.keywords,
                    emoji.codePoints,
                    emoji.category,
                    emoji.subcategory,
                    emoji.version,
                    emoji.status
                ]);
            });
            
            stmt.finalize((err) => {
                if (err) {
                    console.error('❌ Inserting sample data failed:', err);
                    reject(err);
                } else {
                    console.log(`✅ inserted ${sampleEmojis.length} sample data`);
                    resolve(sampleEmojis.length);
                }
            });
        });
    }
    
    // Other database management methods（downloadFile, parseEmojiTestwait）...
    // Can be obtained fromdb-manager.jsCopy it
    
    async checkForUpdates() {
        try {
            const logExists = await fs.access(this.updateLogPath)
                .then(() => true)
                .catch(() => false);
            
            if (!logExists) {
                return { updateAvailable: true, reason: 'First run needs to manually update library' };
            }
            
            const logData = JSON.parse(await fs.readFile(this.updateLogPath, 'utf-8'));
            
            if (logData.unicodeVersion !== this.unicodeVersion) {
                return {
                    updateAvailable: true,
                    reason: `New version available: ${logData.unicodeVersion} → ${this.unicodeVersion}`
                };
            }
            
            const lastUpdated = new Date(logData.lastUpdated);
            const daysSinceUpdate = (new Date() - lastUpdated) / (1000 * 60 * 60 * 24);
            
            if (daysSinceUpdate > 30) {
                return {
                    updateAvailable: true,
                    reason: `Data has exceeded${Math.floor(daysSinceUpdate)}Not updated for days`
                };
            }
            
            return { updateAvailable: false };
            
        } catch (error) {
            console.warn('Check for updates failed:', error);
            return { updateAvailable: true, reason: 'Check failed, Recommended updates' };
        }
    }

    // ============ New：fromPythonScript migration function ============
    
    async downloadUnicodeFiles(progressCallback = null) {
        console.log(`🌐 download Unicode Emoji ${this.unicodeVersion} data...`);
        
        const files = [
            'emoji-test.txt',
            'emoji-sequences.txt', 
            'emoji-zwj-sequences.txt'
        ];
        
        let downloadedCount = 0;
        
        for (const filename of files) {
            const url = `https://unicode.org/Public/emoji/${this.unicodeVersion}/${filename}`;
            const localPath = path.join(this.dataDir, filename);
            
            try {
                if (progressCallback) {
                    progressCallback(`Downloading ${filename}...`, downloadedCount / files.length);
                }
                
                console.log(`  → download ${filename}...`);
                await this.downloadFile(url, localPath);
                downloadedCount++;
                
                console.log(`    saved to ${localPath}`);
                
            } catch (error) {
                console.error(`    ❌ Download failed: ${error.message}`);
                throw new Error(`Download failed: ${filename}`);
            }
        }
        
        return downloadedCount;
    }
    
    downloadFile(url, destPath) {
        return new Promise((resolve, reject) => {
            const protocol = url.startsWith('https') ? https : http;
            const fileStream = require('fs').createWriteStream(destPath);
            
            protocol.get(url, (response) => {
                if (response.statusCode !== 200) {
                    reject(new Error(`HTTP ${response.statusCode}`));
                    return;
                }
                
                response.pipe(fileStream);
                
                fileStream.on('finish', () => {
                    fileStream.close();
                    resolve();
                });
                
                fileStream.on('error', (err) => {
                    fileStream.close();
                    reject(err);
                });
                
            }).on('error', reject);
        });
    }
    
    async parseEmojiTest() {
        const filePath = path.join(this.dataDir, 'emoji-test.txt');
        const fs = require('fs').promises;
        
        const content = await fs.readFile(filePath, 'utf-8');
        const lines = content.split('\n');
        
        const emojis = [];
        let currentGroup = '';
        let currentSubgroup = '';
        
        for (const line of lines) {
            const trimmed = line.trim();
            
            if (!trimmed || trimmed.startsWith('#')) {
                // Parse group information
                if (trimmed.startsWith('# group:')) {
                    currentGroup = trimmed.split(': ')[1];
                } else if (trimmed.startsWith('# subgroup:')) {
                    currentSubgroup = trimmed.split(': ')[1];
                }
                continue;
            }
            
            // Parse data rows: code_points ; status # emoji name
            const parts = line.split(';');
            if (parts.length < 2) continue;
            
            const codePoints = parts[0].trim();
            const rest = parts[1].split('#');
            if (rest.length < 2) continue;
            
            const emojiPart = rest[1].trim().split(/\s+/);
            if (!emojiPart.length) continue;
            
            const emojiChar = emojiPart[0];
            const emojiName = emojiPart.slice(1).join(' ');
            
            // skip component
            if (emojiName.toLowerCase().includes('component')) {
                continue;
            }
            
            // Generate stableID（imitatePythonofhashalgorithm）
            const id = this.generateStableId(codePoints + '_' + emojiName);
            
            emojis.push({
                id,
                char: emojiChar,
                name: emojiName,
                codePoints: codePoints.replace(/\s+/g, '-'),
                group: currentGroup,
                subgroup: currentSubgroup,
                version: this.unicodeVersion,
                status: 'fully-qualified'
            });
        }
        
        console.log(`📊 parse out ${emojis.length} a basisemoji`);
        return emojis;
    }
    
    generateStableId(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = ((hash << 5) - hash) + str.charCodeAt(i);
            hash = hash & hash; // Convert to32bit integer
        }
        return Math.abs(hash) % 100000000;
    }
    
    generateKeywords(emoji) {
        // fromPythonScript porting
        const keywords = new Set();
        
        // Extract from name
        emoji.name.toLowerCase().split(/\s+/).forEach(word => {
            if (word.length > 1) keywords.add(word);
        });
        
        // Add category keywords
        keywords.add(emoji.group.toLowerCase());
        keywords.add(emoji.subgroup.toLowerCase());
        
        return JSON.stringify(Array.from(keywords));
    }
    
    async updateDatabase(progressCallback = null) {
        try {
            console.log('='.repeat(60));
            console.log('EmojiData update tool');
            console.log('='.repeat(60));
            
            const steps = [
                { name: 'Download data', weight: 0.3 },
                { name: 'Parse data', weight: 0.3 },
                { name: 'Update database', weight: 0.4 }
            ];
            
            let currentProgress = 0;
            
            // step1: download
            if (progressCallback) {
                progressCallback('DownloadingUnicodedata...', currentProgress);
            }
            
            await this.downloadUnicodeFiles((message, progress) => {
                if (progressCallback) {
                    const stepProgress = progress * steps[0].weight;
                    progressCallback(message, currentProgress + stepProgress);
                }
            });
            
            currentProgress += steps[0].weight;
            
            // step2: parse
            if (progressCallback) {
                progressCallback('ParsingEmojidata...', currentProgress);
            }
            
            const basicEmojis = await this.parseEmojiTest();
            // TODO: Add to parseSequences() method
            
            // for eachemojiGenerate keywords
            basicEmojis.forEach(emoji => {
                emoji.keywords = this.generateKeywords(emoji);
                emoji.category = emoji.group;
                emoji.subcategory = emoji.subgroup;
            });
            
            currentProgress += steps[1].weight;
            
            // step3: Update database
            if (progressCallback) {
                progressCallback('Updating database...', currentProgress);
            }
            
            const result = await this.saveToDatabase(basicEmojis);
            
            // Change log
            await this.updateLogFile(result.count);
            
            if (progressCallback) {
                progressCallback('Update completed！', 1.0);
            }
            
            console.log('='.repeat(60));
            console.log('Update completed！');
            console.log(`Database location: ${this.dbPath}`);
            console.log(`EmojiVersion: ${this.unicodeVersion}`);
            console.log(`Total number of records: ${result.count}`);
            console.log('='.repeat(60));
            
            return {
                success: true,
                count: result.count,
                categories: result.categories,
                version: this.unicodeVersion
            };
            
        } catch (error) {
            console.error('❌ Database update failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    async saveToDatabase(emojis) {
        return new Promise((resolve, reject) => {
            this.db.serialize(() => {
                // start transaction
                this.db.run('BEGIN TRANSACTION');
                
                // Clear table
                this.db.run('DELETE FROM emojis', (err) => {
                    if (err) {
                        this.db.run('ROLLBACK');
                        reject(err);
                        return;
                    }
                    
                    // Prepare insert statement
                    const stmt = this.db.prepare(`
                        INSERT INTO emojis 
                        (id, char, name, keywords, codePoints, category, subcategory, version, status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `);
                    
                    // Batch insert
                    emojis.forEach(emoji => {
                        stmt.run([
                            emoji.id,
                            emoji.char,
                            emoji.name,
                            emoji.keywords,
                            emoji.codePoints,
                            emoji.category,
                            emoji.subcategory,
                            emoji.version,
                            emoji.status || 'fully-qualified'
                        ]);
                    });
                    
                    stmt.finalize((err) => {
                        if (err) {
                            this.db.run('ROLLBACK');
                            reject(err);
                            return;
                        }
                        
                        // commit transaction
                        this.db.run('COMMIT', async (err) => {
                            if (err) {
                                reject(err);
                                return;
                            }
                            
                            // Get statistics
                            const count = await this.getEmojiCount();
                            const categories = await this.getCategoryCount();
                            
                            resolve({ count, categories });
                        });
                    });
                });
            });
        });
    }
    
    async getCategoryCount() {
        const result = await this.query('SELECT COUNT(DISTINCT category) as count FROM emojis');
        return result[0]?.count || 0;
    }
    
    async updateLogFile(emojiCount) {
        const logData = {
            lastUpdated: new Date().toISOString(),
            unicodeVersion: this.unicodeVersion,
            emojiCount: emojiCount,
            dataFiles: [
                'emoji-test.txt',
                'emoji-sequences.txt',
                'emoji-zwj-sequences.txt'
            ]
        };
        
        const fs = require('fs').promises;
        await fs.writeFile(
            this.updateLogPath,
            JSON.stringify(logData, null, 2),
            'utf-8'
        );
        
        console.log(`📝 Update log saved: ${this.updateLogPath}`);
    }
}

// Export singleton instances to maintain compatibility
const dbManager = new DatabaseManager();

// For backward compatibility, Export original function
module.exports = {
    // Original interface
    connect: () => dbManager.connect(),
    disconnect: () => dbManager.disconnect(),
    query: (sql, params) => dbManager.query(sql, params),
    getCategories: () => dbManager.getCategories(),
    searchEmojis: (query, options) => dbManager.searchEmojis(query, options),
    getEmojisByCategory: (category, page, pageSize) => dbManager.getEmojisByCategory(category, page, pageSize),
    getAllEmojis: (page, pageSize) => dbManager.getAllEmojis(page, pageSize),
    getEmojiCount: () => dbManager.getEmojiCount(),
    getDatabaseInfo: () => dbManager.getDatabaseInfo(),
    
    // New database management interface
    initDatabase: (sampleData) => dbManager.initDatabase(sampleData),
    checkForUpdates: () => dbManager.checkForUpdates(),
    updateDatabase: (progressCallback) => dbManager.updateDatabase(progressCallback),
    
    // Instances can also be exported directly for advanced use
    instance: dbManager
};