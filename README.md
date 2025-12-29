# Keemoji ✨

> Your local emoji command center – lightning-fast, privacy-focused, and effortlessly comprehensive.

Keemoji is a **desktop application** that redefines emoji discovery. Experience the perfect blend of complete Unicode coverage, intelligent search, and offline convenience — all wrapped in a delightful interface inspired by the Japanese *"kimochi"* (気持ち) concept of feeling good.

## 🌟 Why Keemoji?

Tired of emoji tools that are **incomplete**, **slow**, or **always online**?

| Traditional Tools | **Keemoji** |
|-------------------|-------------|
| ❌ Missing newer emojis and variations | ✅ **Full Unicode 15.1+ support** |
| ❌ Requires internet connection | ✅ **100% offline functionality** |
| ❌ Basic keyword matching only | ✅ **Intelligent concept-based search** |
| ❌ Clunky, outdated interfaces | ✅ **Modern, responsive Electron UI** |

## ✨ Features at a Glance

### 🔍 **Intelligent Search**
- **Concept-aware matching** – "building" finds 🏚️🏭🏥🏥🏡...
- **Fuzzy & multilingual** – Tolerating typos
- **Rich keyword expansion** – 10-20 contextual keywords per emoji

### 📚 **Complete Unicode Coverage**
- **5,000+ emojis** with all sequences, flags, and ZWJ combinations
- **Skin tone & gender variations** – Full support for personalization
- **Manual updates** – Stay current with the latest Unicode standards with one click

### ⚡ **Performance Optimized**
- **Local SQLite database** – Instant results, zero latency
- **Memory-efficient caching** – Smooth scrolling through thousands of emojis
- **Native integration** – System tray, global shortcuts, clipboard access

### 🎨 **Beautiful Interface**
- **Dark/Light themes** – Choose what suits your workflow
- **Glass-morphism design** – Modern aesthetics with subtle depth
- **Responsive layout** – Perfectly adapted for any screen size

## 🚀 Quick Start

### Prerequisites
- **Node.js** 16+ and **npm**

### Installation

```bash
# Clone the repository
git clone https://github.com/paradox-solver/keemoji.git
cd keemoji

# Install dependencies
npm install
```

### Usage

- Run the following command to open the main interface (See Fig. 1)

    ```bash
    # Launch the application
    npm start
    ```

    <img src="assets/main.png" height="400" alt="DOCXPress Editor Interface">

    *Fig. 1 The main interface of Keemoji. Click `Update Library` on first use.*

- (Optional) Toggle the `Theme` button to switch between light and dark mode.
- Make sure the library is up-to-date (Click `Update Library` in Fig. 1).
- Search emojis by entering a keyword in the entry (See Fig. 2).

    <img src="assets/building.png" height="400" alt="DOCXPress Editor Interface">

    *Fig. 2 Enter a keyword to search emojis*

- Click any emoji to open the detail panel (See Fig. 3). Click buttons in the panel to *copy the emoji*, *copy its code*, *add it to `favourates`*, or *close the panel*.

    <img src="assets/detail.png" height="400" alt="DOCXPress Editor Interface">

    *Fig. 3 The detail panel of each emoji.*



### Manually Update Emoji Data 📡

Since Keemoji is a fully local application, the first time you launch it you'll only see a few example emojis. To access the full emoji library, you need to perform an initial data sync with the official Unicode database.

> **Important Note**: Keemoji's database is **not updated automatically**. The application will only connect to the remote source [https://unicode.org/Public/emoji/latest/](https://unicode.org/Public/emoji/latest/) when you manually request an update. An **active internet connection** is required for this process.

#### How to Update:
1.  **From the main window**: Click the `🔄 Update Library` button in the bottom status bar (see **Fig. 1**).
2.  **From Settings**: Navigate to `Settings` > click the `🔍 Check for Updates` button.

An update typically takes a few seconds to complete, depending on your connection speed. Once finished, you'll have the complete, up-to-date emoji collection available for offline use! ✅

## 🏗️ Technical Architecture

### Data Pipeline
```
Unicode Official Data → Python Parser → SQLite Database → Electron Frontend
    (emoji-test.txt)      (clean & enrich)     (optimized queries)   (responsive UI)
```

### Search Engine Stack
- **Fuse.js** – Client-side fuzzy matching
- **SQLite FTS5** – Server-side full-text search
- **Custom relevance scoring** – Prioritizes exact matches and common emojis

### Performance Optimizations
- **Connection pooling** for database queries
- **Virtualized rendering** for large result sets
- **Debounced search input** (300ms delay)
- **Lazy loading** of emoji detail panels

## 📁 Project Structure

```
keemoji/
├── main.js                    # Electron main process
├── preload.js                 # Secure IPC bridge
├── package.json
├── src/
│   ├── index.html             # Main application window
│   ├── renderer.js            # Frontend logic & UI management
│   ├── search.js              # Search algorithms
│   ├── styles.css             # All styling (CSS variables for theming)
│   ├── ui-enhancements.js     # Interactive UI effects
│   └── database.js            # Database connection wrapper
├── icons/                     # Icons
└── assets/                    # Other static resources
```

## 🗃️ Database Location

By default, Keemoji stores its database in:
- **macOS**: `~/Library/Application Support/keemoji/data/database.db`
- **Windows**: `%APPDATA%/Roaming/keemoji/data/database.db`
- **Linux**: `~/.config/keemoji/data/database.db`

## 📈 Roadmap

### 🎯 Short-term Goals (Next Release)
- [ ] Export/import custom keyword sets
- [ ] Advanced filtering (skin tones, gender variations)
- [ ] Usage statistics and frequency tracking
- [ ] Improved category organization

### 🔮 Long-term Vision
- [ ] Plugin system for custom data sources
- [ ] Collaborative keyword improvements via community
- [ ] Machine learning for search relevance optimization
- [ ] Optional cross-device synchronization

## 🎯 Design Rationale & Philosophy

Keemoji is built on a pragmatic engineering philosophy: **choose tools that directly solve user pain points, avoid unnecessary complexity, and deliver a snappy, reliable experience right out of the box.** Every technical decision is a direct response to the limitations of existing solutions.

### 🗺️ Core Principles
**📍 Offline‑First, Truly Local**

No emoji data is ever fetched from the internet *unless you explicitly request it*. The app runs entirely on a local **SQLite database**, which means instant startup, zero‑latency search, and complete privacy—your queries never leave your machine.

**📦 Lean Data, Smart Updates**

We sidestep the bloat of bundled JSON files and the latency of online APIs. The database is compact and query‑optimized. Updates are a manual, one‑click process that fetches data directly from the official Unicode source, ensuring you get the full, verified dataset without automatic background downloads.

**🧠 Search That Understands Intent**

Instead of just matching official names, we build a **search layer that thinks with you**. It expands keywords with synonyms, maps related concepts (like “building” or “smile”), and supports fuzzy matching. The goal is simple: you should find the emoji you’re thinking of, even if you don’t remember its exact name.

**⚙️ Pragmatic Tech Stack**

We use **Electron** for a clear reason: it lets us deliver a **single, consistent native experience across Windows, macOS, and Linux** with system‑level integration (tray, shortcuts, clipboard). It’s the most straightforward path to a standalone desktop app that feels at home on your OS.

### 🔧 Philosophy in Practice
This mindset translates directly into how the app is built and behaves:

*   **Explicit User Control** – The database doesn’t update unless you click “Update Library”. You control when and if new data comes in.
*   **Concept‑Aware Queries** – Under the hood, search works by querying a pre‑computed keyword graph, not just text. This makes “building” also match “house” and “construction”.
*   **Everything in One Place**
 – Emoji data, settings, and cache are all stored in a single, portable SQLite file within the app’s user data directory, making backup and inspection straightforward.
*   **Focused Scope** – Keemoji is an emoji *picker and manager*, not a full graphic suite. By focusing on fast retrieval, clean presentation, and easy copying, it avoids feature creep and stays fast.

In short, Keemoji is built like a well‑crafted utility: it does one job exceptionally well, respects your system and attention, and gets out of your way.


## 🤝 Contributing

Any contributions from the community are welcomed. Whether you're fixing bugs, adding features, or improving documentation, your help makes Keemoji better for everyone.

### How to Contribute
1. **Fork** the repository
2. **Create a feature branch** (`git checkout -b feature/amazing-feature`)
3. **Commit your changes** (`git commit -m 'Add amazing feature'`)
4. **Push to the branch** (`git push origin feature/amazing-feature`)
5. **Open a Pull Request**

### Areas Needing Help
- **Localization** – Add support for more languages
- **Search optimization** – Improve keyword mappings and relevance
- **UI/UX enhancements** – Suggest or implement interface improvements
- **Testing** – Help ensure cross-platform compatibility


## 📄 License

[MIT-LICENSE](LICENSE): free to use, modify, and share..

## 🙏 Acknowledgments

- **Unicode Consortium** – For maintaining the official emoji standard
- **Electron Team** – For enabling cross-platform desktop apps with web technologies
- **Fuse.js Developers** – For the excellent fuzzy search library
- **All Contributors** – For making Keemoji better through code, issues, and discussions

> *"**Keemoji**: Your expression, in your hands."*