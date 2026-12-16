/**
 * biraj-mpv-conf Documentation Scripts
 */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
    initDynamicYear();
    initMobileNavigation();
    initHeroViewportTabs();
    initSpotlightSurfaces();
    initDownloadRingSimulator();
    initOsTabs();
    initShortcutsFiltering();
    initLightboxModal();
    initScrollSpy();
    initScrollTopButton();
});

const scrollLock = (() => {
    const owners = new Set();
    let lockedY = 0;

    const apply = (owner) => {
        const alreadyLocked = owners.size > 0;
        owners.add(owner);
        if (alreadyLocked) return;

        lockedY = window.scrollY || window.pageYOffset || 0;
        document.documentElement.classList.add('scroll-locked');
        document.body.classList.add('scroll-locked');
        document.body.style.top = `-${lockedY}px`;
    };

    const release = (owner) => {
        if (!owners.has(owner)) return;
        owners.delete(owner);
        if (owners.size > 0) return;

        const y = lockedY;
        const root = document.documentElement;
        const prevBehavior = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        root.classList.remove('scroll-locked');
        document.body.classList.remove('scroll-locked');
        document.body.style.top = '';
        window.scrollTo(0, y);
        root.style.scrollBehavior = prevBehavior;
    };

    const isLocked = () => owners.size > 0;

    return { apply, release, isLocked };
})();

function initDynamicYear() {
    const yearEl = document.getElementById('currentYear');
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }
}

function initMobileNavigation() {
    const mobileToggle = document.getElementById('mobileToggle');
    const navLinks = document.getElementById('navLinks');
    const navBackdrop = document.getElementById('navBackdrop');

    if (!mobileToggle || !navLinks || !navBackdrop) return;

    const setMenuState = (open) => {
        const wasOpen = navLinks.classList.contains('open');
        if (open === wasOpen) return;

        navLinks.classList.toggle('open', open);
        navBackdrop.classList.toggle('active', open);
        mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        navLinks.setAttribute('aria-hidden', open ? 'false' : 'true');

        if (open) {
            navLinks.scrollTop = 0;
            scrollLock.apply('nav');
        } else {
            scrollLock.release('nav');
        }
    };

    mobileToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        setMenuState(!navLinks.classList.contains('open'));
    });

    navBackdrop.addEventListener('click', () => setMenuState(false));
    navBackdrop.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

    navLinks.querySelectorAll('.nav-link, .btn-mobile-dl').forEach((link) => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href') || '';
            if (href.startsWith('#')) {
                e.preventDefault();
                setMenuState(false);
                const targetId = href.slice(1);
                requestAnimationFrame(() => {
                    if (!targetId) {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                        const targetEl = document.getElementById(targetId);
                        if (targetEl) {
                            targetEl.scrollIntoView({ behavior: 'smooth' });
                        }
                    }
                    if (window.history && window.history.replaceState) {
                        window.history.replaceState(null, '', href);
                    }
                });
                return;
            }
            setMenuState(false);
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navLinks.classList.contains('open')) {
            setMenuState(false);
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth >= 1024 && navLinks.classList.contains('open')) {
            setMenuState(false);
        }
    });
}

function initHeroViewportTabs() {
    const tabs = document.querySelectorAll('.hero-shot-tab');
    const panels = document.querySelectorAll('.hero-shot-panel');
    const labelEl = document.getElementById('heroViewportLabel');

    if (!tabs.length || !panels.length) return;

    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            const key = tab.getAttribute('data-hero-shot');

            tabs.forEach((t) => {
                const active = t === tab;
                t.setAttribute('aria-selected', active ? 'true' : 'false');
                t.classList.toggle('is-active', active);
            });

            panels.forEach((panel) => {
                const match = panel.id === `hero-panel-${key}`;
                panel.classList.toggle('active', match);
                if (match && labelEl) {
                    labelEl.textContent = panel.getAttribute('data-label') || '';
                }
            });
        });
    });
}

function initSpotlightSurfaces() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const surfaces = document.querySelectorAll('[data-spotlight]');
    surfaces.forEach((el) => {
        el.addEventListener('pointermove', (e) => {
            const rect = el.getBoundingClientRect();
            el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
            el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
        });
    });
}

function initDownloadRingSimulator() {
    const slider = document.getElementById('dlSimSlider');
    const arc = document.getElementById('dlSimArc');
    const tooltip = document.getElementById('dlSimTooltip');
    const pctLabel = document.getElementById('dlSimPctLabel');
    const statusEl = document.getElementById('dlSimStatus');
    const btn = document.getElementById('dlSimBtn');
    const runBtn = document.getElementById('dlSimRunBtn');
    const savedBtn = document.getElementById('dlSimSavedBtn');
    const abortBtn = document.getElementById('dlSimAbortBtn');

    if (!slider || !arc || !tooltip || !pctLabel || !statusEl || !btn) return;

    const circumference = 125.66;
    const totalMiB = 17.14;
    let timer = null;

    const stopTimer = () => {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
        if (runBtn) runBtn.textContent = 'Run Demo';
    };

    const render = (pct) => {
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const offset = circumference * (1 - clamped / 100);
        arc.style.strokeDashoffset = offset.toFixed(2);
        pctLabel.textContent = `${clamped}%`;
        slider.value = String(clamped);

        if (clamped >= 100) {
            statusEl.textContent = 'Already Downloaded';
            statusEl.className = 'text-emerald tabular-nums';
            tooltip.textContent = 'Already downloaded: MPV-Downloads';
        } else if (clamped >= 96) {
            statusEl.textContent = 'Post-processing';
            statusEl.className = 'text-accent tabular-nums';
            tooltip.textContent = `Muxing metadata & chapters (${clamped}%)`;
        } else {
            const doneMiB = ((clamped / 100) * totalMiB).toFixed(2);
            statusEl.textContent = 'Downloading';
            statusEl.className = 'text-ink-secondary tabular-nums';
            tooltip.textContent = `Downloading: ${clamped}% - ${doneMiB} MiB / ${totalMiB.toFixed(2)} MiB`;
        }
    };

    const toggleDemo = () => {
        if (timer) {
            stopTimer();
            return;
        }
        let val = Number(slider.value) >= 100 ? 0 : Number(slider.value);
        render(val);
        if (runBtn) runBtn.textContent = 'Pause Demo';
        timer = setInterval(() => {
            val += 4;
            if (val >= 100) {
                render(100);
                stopTimer();
                return;
            }
            render(val);
        }, 70);
    };

    slider.addEventListener('input', (e) => {
        stopTimer();
        render(e.target.value);
    });

    btn.addEventListener('click', toggleDemo);
    if (runBtn) runBtn.addEventListener('click', toggleDemo);

    if (savedBtn) {
        savedBtn.addEventListener('click', () => {
            stopTimer();
            render(100);
        });
    }

    if (abortBtn) {
        abortBtn.addEventListener('click', () => {
            stopTimer();
            arc.style.strokeDashoffset = circumference.toFixed(2);
            pctLabel.textContent = '0%';
            slider.value = '0';
            statusEl.textContent = 'Exited Cleanly';
            statusEl.className = 'text-ink-muted tabular-nums';
            tooltip.textContent = 'mpv closed: child procs killed & .part wiped';
        });
    }
}

function initOsTabs() {
    const osTabButtons = document.querySelectorAll('.os-tab-btn');
    const osContents = document.querySelectorAll('.os-content');

    if (!osTabButtons.length || !osContents.length) return;

    osTabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetOs = btn.getAttribute('data-os');

            osTabButtons.forEach((b) => {
                const active = b === btn;
                b.setAttribute('aria-selected', active ? 'true' : 'false');
                b.classList.toggle('is-active', active);
            });

            osContents.forEach((panel) => {
                panel.classList.toggle('active', panel.id === `content-${targetOs}`);
            });
        });
    });
}

function initShortcutsFiltering() {
    const searchInput = document.getElementById('shortcutSearch');
    const table = document.getElementById('shortcutsTable');
    const filterPills = document.querySelectorAll('.filter-pill');
    const emptyState = document.getElementById('shortcutsEmptyState');
    const countEl = document.getElementById('shortcutsCount');
    const resetBtn = document.getElementById('shortcutsResetBtn');

    if (!table) return;

    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const totalCount = rows.length;
    let activeCategory = 'all';
    let searchQuery = '';

    const applyFilters = () => {
        let visibleCount = 0;
        rows.forEach((row) => {
            const rowText = row.textContent.toLowerCase();
            const rowCategory = row.getAttribute('data-cat') || '';
            const show = (activeCategory === 'all' || rowCategory === activeCategory)
                && (!searchQuery || rowText.includes(searchQuery));
            row.style.display = show ? '' : 'none';
            if (show) visibleCount += 1;
        });

        if (countEl) {
            countEl.textContent = `Showing ${visibleCount} of ${totalCount} shortcuts`;
        }
        if (resetBtn) {
            resetBtn.classList.toggle('hidden', activeCategory === 'all' && !searchQuery);
        }
        if (emptyState) {
            emptyState.classList.toggle('hidden', visibleCount > 0);
        }
    };

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value.toLowerCase().trim();
            applyFilters();
        });
    }

    filterPills.forEach((pill) => {
        pill.addEventListener('click', () => {
            filterPills.forEach((p) => p.classList.toggle('is-active', p === pill));
            activeCategory = pill.getAttribute('data-category') || 'all';
            applyFilters();
        });
    });

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            activeCategory = 'all';
            searchQuery = '';
            if (searchInput) searchInput.value = '';
            filterPills.forEach((p) => p.classList.toggle('is-active', p.getAttribute('data-category') === 'all'));
            applyFilters();
        });
    }
}

function initLightboxModal() {
    const modal = document.getElementById('lightboxModal');
    const img = document.getElementById('lightboxImg');
    const caption = document.getElementById('lightboxCaption');
    const counter = document.getElementById('lightboxCounter');
    const closeBtn = document.getElementById('lightboxClose');
    const backdrop = document.getElementById('lightboxBackdrop');
    const prevBtn = document.getElementById('lightboxPrev');
    const nextBtn = document.getElementById('lightboxNext');

    if (!modal || !img) return;

    const triggers = Array.from(document.querySelectorAll('.zoomable-trigger'));
    let currentIdx = -1;

    const openModal = (src, titleText, idx = -1) => {
        currentIdx = idx;
        img.src = src;
        if (caption) caption.textContent = titleText || '';
        if (counter) {
            counter.textContent = idx >= 0 && triggers.length
                ? `${idx + 1} / ${triggers.length}`
                : 'Preview';
        }
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        scrollLock.apply('lightbox');
    };

    const closeModal = () => {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        scrollLock.release('lightbox');
    };

    const step = (delta) => {
        if (!triggers.length || currentIdx < 0) return;
        const nextIdx = (currentIdx + delta + triggers.length) % triggers.length;
        const el = triggers[nextIdx];
        const src = el.getAttribute('data-img') || el.querySelector('img')?.src || '';
        const title = el.querySelector('.gallery-title')?.textContent?.trim() || '';
        openModal(src, title, nextIdx);
    };

    triggers.forEach((card, idx) => {
        const triggerOpen = () => {
            const src = card.getAttribute('data-img') || card.querySelector('img')?.src || '';
            const title = card.querySelector('.gallery-title')?.textContent?.trim() || '';
            openModal(src, title, idx);
        };
        card.addEventListener('click', triggerOpen);
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerOpen();
            }
        });
    });

    document.querySelectorAll('.hero-image').forEach((heroImg) => {
        heroImg.addEventListener('click', () => {
            const src = heroImg.getAttribute('data-img') || heroImg.src;
            const matchIdx = triggers.findIndex((t) => t.getAttribute('data-img') === src);
            openModal(src, heroImg.getAttribute('data-title') || heroImg.alt || '', matchIdx);
        });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (backdrop) backdrop.addEventListener('click', closeModal);
    if (prevBtn) prevBtn.addEventListener('click', () => step(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => step(1));

    document.addEventListener('keydown', (e) => {
        if (!modal.classList.contains('active')) return;
        if (e.key === 'Escape') closeModal();
        else if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
    });
}

function initScrollSpy() {
    const sections = Array.from(document.querySelectorAll('section[id]'));
    const navLinks = Array.from(document.querySelectorAll('header nav .nav-link'));
    const header = document.getElementById('header');

    if (!sections.length && !header) return;

    const updateSpy = () => {
        if (scrollLock.isLocked()) return;
        const scrollY = window.scrollY;
        if (header) {
            header.style.boxShadow = scrollY > 16 ? '0 8px 24px rgba(0, 0, 0, 0.45)' : 'none';
        }
        if (!sections.length || !navLinks.length) return;

        let activeId = '';
        const atBottom = (window.innerHeight + scrollY) >= (document.documentElement.scrollHeight - 24);
        if (atBottom) {
            activeId = sections[sections.length - 1].getAttribute('id') || '';
        } else {
            for (const sec of sections) {
                const top = sec.getBoundingClientRect().top;
                if (top <= 110) {
                    activeId = sec.getAttribute('id') || '';
                }
            }
        }

        navLinks.forEach((link) => {
            link.classList.toggle('active', Boolean(activeId) && link.getAttribute('href') === `#${activeId}`);
        });
    };

    window.addEventListener('scroll', updateSpy, { passive: true });
    updateSpy();
}

function initScrollTopButton() {
    const scrollTopBtn = document.getElementById('scrollTopBtn');
    if (!scrollTopBtn) return;

    window.addEventListener('scroll', () => {
        if (scrollLock.isLocked()) return;
        const show = window.scrollY > 400;
        scrollTopBtn.classList.toggle('opacity-100', show);
        scrollTopBtn.classList.toggle('pointer-events-auto', show);
        scrollTopBtn.classList.toggle('translate-y-0', show);
        scrollTopBtn.classList.toggle('opacity-0', !show);
        scrollTopBtn.classList.toggle('pointer-events-none', !show);
        scrollTopBtn.classList.toggle('translate-y-2', !show);
    }, { passive: true });

    scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

function copyCode(elementId, btn) {
    const target = document.getElementById(elementId);
    if (!target) return;
    const text = target.innerText || target.textContent || '';

    const markCopied = () => {
        if (!btn) return;
        btn.classList.add('copied');
        setTimeout(() => btn.classList.remove('copied'), 1800);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(markCopied).catch(() => {});
        return;
    }

    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
        if (document.execCommand('copy')) markCopied();
    } finally {
        document.body.removeChild(area);
    }
}
