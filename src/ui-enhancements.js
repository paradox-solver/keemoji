// ui-enhancements.js - modernUIInteractive enhancement
document.addEventListener('DOMContentLoaded', () => {
    // theme switching
    const themeBtn = document.getElementById('btn-theme');
    const themeOptions = document.querySelectorAll('.theme-option');
    
    themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-theme');
        updateThemeIcon();
        showToast('theme switching', 'Theme mode has been switched', 'success');
    });
    
    themeOptions.forEach(option => {
        option.addEventListener('click', () => {
            themeOptions.forEach(opt => opt.classList.remove('active'));
            option.classList.add('active');
            
            const theme = option.dataset.theme;
            document.body.className = theme === 'dark' ? 'dark-theme' : '';
            if (theme === 'auto') {
                // Automatic themes can be set based on system preferences
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
                document.body.className = prefersDark.matches ? 'dark-theme' : '';
            }
            showToast('Theme settings', `Switched to${option.textContent.trim()}theme`, 'success');
        });
    });
    
    function updateThemeIcon() {
        const icon = themeBtn.querySelector('i');
        const isDark = document.body.classList.contains('dark-theme');
        icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
        themeBtn.title = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    }
    
    // Emoji Size slider
    const sizeSlider = document.getElementById('setting-emoji-size');
    const sizePreview = document.getElementById('size-preview-emoji');
    const sizeLabel = document.getElementById('size-label');
    
    if (sizeSlider) {
        sizeSlider.addEventListener('input', (e) => {
            const size = e.target.value;
            sizePreview.style.fontSize = `${size}px`;
            sizeLabel.textContent = `${size}px`;
            
            // Update the grid in real timeemojisize
            document.querySelectorAll('.emoji-item .emoji-char').forEach(char => {
                char.style.fontSize = `${size}px`;
            });
        });
    }
    
    // Category navigation scroll
    const scrollLeft = document.getElementById('scroll-left');
    const scrollRight = document.getElementById('scroll-right');
    const categoriesContainer = document.getElementById('categories-container');
    
    if (scrollLeft && scrollRight && categoriesContainer) {
        scrollLeft.addEventListener('click', () => {
            categoriesContainer.scrollBy({ left: -200, behavior: 'smooth' });
        });
        
        scrollRight.addEventListener('click', () => {
            categoriesContainer.scrollBy({ left: 200, behavior: 'smooth' });
        });
        
        // Display based on scroll position/Hide scroll button
        categoriesContainer.addEventListener('scroll', () => {
            const { scrollLeft, scrollWidth, clientWidth } = categoriesContainer;
            scrollLeft.style.opacity = scrollLeft > 0 ? '1' : '0.5';
            scrollRight.style.opacity = scrollLeft + clientWidth < scrollWidth ? '1' : '0.5';
        });
    }
    
    // settings panel
    const settingsBtn = document.getElementById('btn-settings');
    const settingsOverlay = document.getElementById('settings-overlay');
    const closeSettings = document.getElementById('btn-close-settings');
    
    if (settingsBtn && settingsOverlay) {
        settingsBtn.addEventListener('click', () => {
            settingsOverlay.classList.add('show');
            updateDatabaseInfo();
        });
        
        closeSettings.addEventListener('click', () => {
            settingsOverlay.classList.remove('show');
        });
        
        settingsOverlay.addEventListener('click', (e) => {
            if (e.target === settingsOverlay) {
                settingsOverlay.classList.remove('show');
            }
        });
    }
    
    async function updateDatabaseInfo() {
        try {
            const info = await window.electronAPI.getDatabaseInfo();
            document.getElementById('db-total-count').textContent = info.total;
            document.getElementById('db-category-count').textContent = info.categories;
            document.getElementById('db-last-updated').textContent = new Date().toLocaleDateString();
        } catch (error) {
            console.error('Failed to update database information:', error);
        }
    }
    
    // Toast Notification system
    window.showToast = function(title, message, type = 'info', duration = 3000) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <div class="toast-icon">
                <i class="fas fa-${getToastIcon(type)}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        container.appendChild(toast);
        
        // Automatically remove
        const removeToast = () => {
            toast.style.animation = 'slideInRight 0.3s ease-out reverse';
            setTimeout(() => toast.remove(), 300);
        };
        
        toast.querySelector('.toast-close').addEventListener('click', removeToast);
        
        if (duration > 0) {
            setTimeout(removeToast, duration);
        }
        
        return toast;
    };
    
    function getToastIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };
        return icons[type] || 'info-circle';
    }
    
    // Water wave animation effect
    document.addEventListener('click', (e) => {
        if (e.target.matches('.emoji-item, .action-btn, .detail-action-btn, .status-btn')) {
            createRipple(e);
        }
    });
    
    function createRipple(event) {
        const button = event.currentTarget;
        const circle = document.createElement('span');
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;
        
        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${event.clientX - button.getBoundingClientRect().left - radius}px`;
        circle.style.top = `${event.clientY - button.getBoundingClientRect().top - radius}px`;
        circle.classList.add('ripple');
        
        const ripple = button.getElementsByClassName('ripple')[0];
        if (ripple) {
            ripple.remove();
        }
        
        button.appendChild(circle);
    }
    
    // Search box focus effect
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('focus', () => {
            searchInput.parentElement.classList.add('focused');
        });
        
        searchInput.addEventListener('blur', () => {
            searchInput.parentElement.classList.remove('focused');
        });
    }
    
    // initialization
    updateThemeIcon();
    
    // welcome message
    setTimeout(() => {
        showToast('Welcome to Keemoji!', 'All emoji loaded. Start searching!', 'success', 2000);
    }, 1000);
});