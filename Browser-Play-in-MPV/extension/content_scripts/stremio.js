/**
 * stremio.js — Content script for Stremio Web ("Play in MPV")
 * Part of: biraj-mpv-conf | github.com/Biraj2004/biraj-mpv-conf
 *
 * Injects "Play in MPV" directly into Stremio Web's stream context menus
 * and in-player options menus on https://web.stremio.com/ and https://app.strem.io/.
 *
 * Designed for clean React reconciliation:
 *  - Single debounced scan via requestAnimationFrame (no render cycles or DOM spam).
 *  - Creates a clean, isolated option element with dedicated icon container.
 *  - Dispatches native copy click exactly once (no duplicate toasts or multiple copies).
 *  - Nonce-authenticated main-world bridge.
 *
 * Zero network calls. No external dependencies. Purely DOM + messaging.
 */

(function () {
  'use strict';

  const MPV_CLASS = 'biraj-stremio-mpv-option';

  // Crisp circular purple MPV badge matching extension branding
  const MPV_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
      width="20" height="20" style="display:block; flex-shrink:0;" aria-hidden="true">
    <defs>
      <linearGradient id="stremioMpvGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#8B5CF6"/>
        <stop offset="100%" stop-color="#4C1D95"/>
      </linearGradient>
    </defs>
    <circle cx="12" cy="12" r="11" fill="url(#stremioMpvGrad)"/>
    <circle cx="12" cy="12" r="10.5" fill="none" stroke="#A78BFA" stroke-width="0.8" opacity="0.6"/>
    <polygon points="9.5,7 16.8,12 9.5,17" fill="#FFFFFF"/>
  </svg>`;

  let pendingResolver = null;
  let pendingTimer = null;
  let scanScheduled = false;

  // Listen for captured stream URLs from stremio_bridge.js in the main world
  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data) return;

    if (
      event.data.source === 'PLAY_IN_MPV_BRIDGE' &&
      event.data.type === 'CAPTURED_STREAM_URL'
    ) {
      const url = event.data.url;
      if (typeof url === 'string' && /^(https?|http|magnet):/i.test(url)) {
        if (pendingResolver) {
          pendingResolver(url);
          pendingResolver = null;
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            pendingTimer = null;
          }
        }
      }
    }
  });

  /** Display a floating toast directly in Stremio Web. */
  function showStremioToast(message, type = 'info') {
    try {
      let toast = document.getElementById('biraj-stremio-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'biraj-stremio-toast';
        document.body.appendChild(toast);
      }
      toast.textContent = message;
      toast.className = `biraj-stremio-toast-visible biraj-stremio-toast-${type}`;
      clearTimeout(toast._hideTimer);
      toast._hideTimer = setTimeout(() => {
        toast.className = '';
      }, 2500);
    } catch (e) {}
  }

  /**
   * Strictly finds the genuine "Play" option in a stream selection context menu or player.
   * Completely excludes any navigation / profile / magnet shortcuts like "Play URL/Magnet link".
   */
  function findPlayOption(menu) {
    if (!menu) return null;
    const items = menu.querySelectorAll(
      '[class*="menu-option"], [class*="context-menu-option"], [class*="option-container"], button, [role="button"], a'
    );
    for (const item of items) {
      if (item.classList.contains(MPV_CLASS)) continue;
      if (item.closest('[class*="nav-menu"]')) continue;

      const title = (item.getAttribute('title') || '').trim().toLowerCase();
      const text = (item.textContent || '').trim().toLowerCase();
      const aria = (item.getAttribute('aria-label') || '').trim().toLowerCase();

      // Must never match navigation, magnet links, or URL paste options
      if (
        title.includes('magnet') || text.includes('magnet') || aria.includes('magnet') ||
        title.includes('url') || text.includes('url') || aria.includes('url') ||
        title.includes('settings') || text.includes('settings') ||
        title.includes('addon') || text.includes('addon')
      ) {
        continue;
      }

      if (
        title === 'play' || text === 'play' || aria === 'play' ||
        title === 'ctx_play' || text === 'ctx_play' ||
        title === 'reproducir' || text === 'reproducir' ||
        title === 'lire' || text === 'lire' ||
        title === 'abspielen' || text === 'abspielen'
      ) {
        return item;
      }
    }
    return null;
  }

  /**
   * Strictly finds the stream URL copy button in a stream context menu or in-player options.
   * Excludes any navigation / profile dropdown options.
   */
  function findStreamCopyOption(menu) {
    if (!menu) return null;

    // 1. Direct Stremio data-link attribute on stream buttons (most reliable)
    const streamBtn = menu.querySelector('[data-link="streaming"], [data-link="download"]');
    if (streamBtn && !streamBtn.closest('[class*="nav-menu"]')) {
      return streamBtn;
    }

    // 2. Fallback: text or title matching in player options or context menu
    const items = menu.querySelectorAll(
      '[class*="menu-option"], [class*="option-container"], [class*="context-menu-option"], button, [role="button"]'
    );
    for (const item of items) {
      if (item.classList.contains(MPV_CLASS)) continue;
      if (item.closest('[class*="nav-menu"]')) continue;

      const title = (item.getAttribute('title') || '').toLowerCase();
      const text = (item.textContent || '').toLowerCase();
      const dataLink = (item.getAttribute('data-link') || '').toLowerCase();

      // Ignore navigation / magnet-url options
      if (title.includes('play url') || text.includes('play url')) continue;

      if (dataLink === 'streaming' || dataLink === 'download') return item;
      if (
        title.includes('copy stream link') || text.includes('copy stream link') ||
        title.includes('stream link') || text.includes('stream link') ||
        title.includes('copy video download') || text.includes('copy video download') ||
        title.includes('download video') || text.includes('download video')
      ) {
        return item;
      }
    }
    return null;
  }

  /** Check if extension context is valid and runtime is available. */
  function isExtensionValid() {
    try {
      return typeof chrome !== 'undefined' &&
             Boolean(chrome?.runtime) &&
             typeof chrome.runtime.sendMessage === 'function' &&
             Boolean(chrome.runtime.id);
    } catch {
      return false;
    }
  }

  /** Send message to background service worker with automatic retry. */
  function sendMessageWithRetry(msg, maxAttempts = 3) {
    if (!isExtensionValid()) return;
    let attempts = 0;
    function trySend() {
      if (!isExtensionValid()) return;
      attempts++;
      try {
        chrome.runtime.sendMessage(msg, (response) => {
          const err = chrome.runtime?.lastError;
          if (err && attempts < maxAttempts) {
            setTimeout(trySend, 200 * attempts);
          }
        });
      } catch (e) {
        // Context invalidated
      }
    }
    trySend();
  }

  /**
   * Firmly pauses Stremio Web playback and prevents auto-resume during MPV handoff.
   */
  function pauseStremioPlayback() {
    const pauseAllMedia = () => {
      const media = document.querySelectorAll('video, audio');
      media.forEach((el) => {
        try {
          if (!el.paused) el.pause();
          el.muted = true;
        } catch (e) {}
      });
    };

    // 1. Immediate pause and mute
    pauseAllMedia();

    // 2. Click native UI pause button if active in Stremio's player bar
    try {
      const pauseBtns = document.querySelectorAll(
        'button[title*="Pause" i], button[aria-label*="Pause" i], [class*="play-pause"], [class*="play-button"]'
      );
      for (const btn of pauseBtns) {
        const label = (btn.getAttribute('title') || btn.getAttribute('aria-label') || '').toLowerCase();
        if (label.includes('pause')) {
          btn.click();
          break;
        }
      }
    } catch (e) {}

    // 3. Document-level capturing listener:
    // Stremio's options menu closing event often triggers video.play() on unmount.
    // Intercept and halt any play event during the handoff window.
    const interceptPlay = (evt) => {
      try {
        if (evt.target && typeof evt.target.pause === 'function') {
          evt.target.pause();
          evt.target.muted = true;
        }
      } catch (e) {}
    };

    document.addEventListener('play', interceptPlay, { capture: true });

    // 4. Polling safeguard during the handoff transition window (1.5s)
    let checks = 0;
    const interval = setInterval(() => {
      pauseAllMedia();
      checks++;
      if (checks > 20) {
        clearInterval(interval);
      }
    }, 75);

    // 5. Clean up interceptor after MPV launch window and allow audio on user-initiated play
    setTimeout(() => {
      document.removeEventListener('play', interceptPlay, { capture: true });
      document.querySelectorAll('video, audio').forEach((el) => {
        const restoreAudioOnManualPlay = () => {
          el.muted = false;
          el.removeEventListener('play', restoreAudioOnManualPlay);
        };
        el.addEventListener('play', restoreAudioOnManualPlay, { once: true });
      });
    }, 2000);
  }

  /** Injects "Play in MPV" into a detected Stremio menu. */
  function injectIntoMenu(menu) {
    if (!menu) return;

    // Immediately reject anything inside Stremio's top navigation / profile dropdown
    if (menu.closest('[class*="nav-menu"]') || (typeof menu.className === 'string' && menu.className.includes('nav-menu'))) {
      return;
    }

    // Locate the reference stream options
    const copyStreamBtn = findStreamCopyOption(menu);
    const playBtn = findPlayOption(menu);

    // Require at least one genuine stream option
    if (!copyStreamBtn && !playBtn) {
      return;
    }

    // If only playBtn was found, verify it's strictly in a stream menu or player context
    if (!copyStreamBtn) {
      const isStreamOrPlayerContext =
        menu.querySelector('[data-link]') ||
        menu.querySelector('[class*="menu-title"]') ||
        menu.closest('[class*="portal-layer"]') ||
        menu.closest('[class*="options-menu-container"]');
      if (!isStreamOrPlayerContext) {
        return;
      }
    }

    const refOption = playBtn || copyStreamBtn;
    if (!refOption) return;

    // Target the parent element hosting the options (e.g. Stream.less .menu, OptionsMenu.less .options-menu-container)
    const parentContainer = (playBtn && playBtn.parentElement) || (copyStreamBtn && copyStreamBtn.parentElement) || menu;
    if (!parentContainer || parentContainer.closest('[class*="nav-menu"]')) {
      return;
    }

    // Strict deduplication guard across the whole container hierarchy
    if (
      parentContainer.querySelector(`.${MPV_CLASS}`) ||
      menu.querySelector(`.${MPV_CLASS}`) ||
      (parentContainer.parentElement && parentContainer.parentElement.querySelector(`.${MPV_CLASS}`))
    ) {
      return;
    }

    // Construct clean, isolated option element matching native item styling
    const mpvOption = document.createElement('div');
    mpvOption.className = refOption.className;
    mpvOption.classList.add(MPV_CLASS);
    mpvOption.setAttribute('title', 'Play in MPV');
    mpvOption.setAttribute('role', 'button');
    mpvOption.setAttribute('tabindex', '0');

    // Dedicated icon container with explicit layout
    const iconWrap = document.createElement('div');
    const refIcon = refOption.querySelector('[class*="icon"], svg');
    if (refIcon && refIcon.className && typeof refIcon.className === 'string') {
      iconWrap.className = refIcon.className;
    }
    iconWrap.classList.add('biraj-mpv-icon-wrap');
    iconWrap.innerHTML = MPV_SVG;

    // Clean label element copying Stremio's native typography
    const labelDiv = document.createElement('div');
    const refLabel = refOption.querySelector('[class*="label"]');
    if (refLabel && refLabel.className && typeof refLabel.className === 'string') {
      labelDiv.className = refLabel.className;
    }
    labelDiv.textContent = 'Play in MPV';

    mpvOption.appendChild(iconWrap);
    mpvOption.appendChild(labelDiv);

    // Keyboard support (Enter / Space)
    mpvOption.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        mpvOption.click();
      }
    });

    // Single click handler
    mpvOption.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (!isExtensionValid()) {
        showStremioToast('Extension reloaded. Please refresh the page (F5).', 'warning');
        return;
      }

      // Extract title:
      // 1. Menu title in stream popup (stream description e.g. "WebDL AVC 3.6 GB...")
      // 2. Active stream description or media title
      // 3. Document title fallback
      const titleEl = parentContainer.querySelector('[class*="title"]') || menu.querySelector('[class*="title"]');
      let title = titleEl ? titleEl.textContent.trim() : '';
      if (!title) {
        const metaTitleEl = document.querySelector('[class*="meta-details"] [class*="title"], [class*="details-meta"] [class*="title"], [class*="title-container"] [class*="name"]');
        if (metaTitleEl && metaTitleEl.textContent.trim()) {
          title = metaTitleEl.textContent.trim();
        } else {
          title = (document.title || '').replace(/\s*-\s*Stremio.*$/i, '').trim();
        }
      }

      // Check current playback timestamp BEFORE pausing
      const video = document.querySelector('video');
      const time = (video && Number.isFinite(video.currentTime) && video.currentTime > 2)
        ? Math.floor(video.currentTime)
        : 0;

      // Check if video already has a direct HTTP/HTTPS stream URL (not a blob)
      const directVideoSrc = video && video.currentSrc && !video.currentSrc.startsWith('blob:') && /^(https?|http):/i.test(video.currentSrc)
        ? video.currentSrc
        : null;

      // Firmly pause and mute web player if active
      pauseStremioPlayback();

      function sendUrl(targetUrl) {
        if (!targetUrl) {
          showStremioToast('Could not retrieve stream link.', 'error');
          return;
        }
        showStremioToast('Opening in MPV...', 'info');
        sendMessageWithRetry({ action: 'play_in_mpv', url: targetUrl, time, title });
      }

      function dismissMenu() {
        setTimeout(() => {
          const activeMenu = document.querySelector(
            '[class*="portal-layer"], [class*="portal-menu"], [class*="context-menu-content"], [class*="options-menu-container"]'
          );
          if (activeMenu) {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
          }
        }, 120);
      }

      if (directVideoSrc) {
        sendUrl(directVideoSrc);
        dismissMenu();
        return;
      }

      const targetCopyBtn = findStreamCopyOption(parentContainer) || findStreamCopyOption(menu);

      if (!targetCopyBtn) {
        showStremioToast('Stream option not found.', 'warning');
        dismissMenu();
        return;
      }

      const capturePromise = new Promise((resolve) => {
        pendingResolver = resolve;
        pendingTimer = setTimeout(() => {
          if (pendingResolver === resolve) {
            pendingResolver = null;
            resolve(null);
          }
        }, 1500);
      });

      // Dispatch click to trigger Stremio's clipboard write cleanly
      try {
        if (typeof targetCopyBtn.click === 'function') {
          targetCopyBtn.click();
        } else {
          targetCopyBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        }
      } catch (err) {
        try {
          targetCopyBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        } catch (e) {}
      }

      capturePromise.then((capturedUrl) => {
        if (capturedUrl) {
          sendUrl(capturedUrl);
          return;
        }

        // Fallback: try reading clipboard if permissions permit
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then((clipText) => {
            if (typeof clipText === 'string' && /^(https?|http|magnet):/i.test(clipText.trim())) {
              sendUrl(clipText.trim());
            } else {
              showStremioToast('Could not capture stream link.', 'warning');
            }
          }).catch(() => {
            showStremioToast('Could not capture stream link.', 'warning');
          });
        } else {
          showStremioToast('Could not capture stream link.', 'warning');
        }
      });

      dismissMenu();
    });

    // Placement: right after "Play", or before "Copy Stream Link"
    if (playBtn && playBtn.parentElement === parentContainer) {
      playBtn.after(mpvOption);
    } else if (copyStreamBtn && copyStreamBtn.parentElement === parentContainer) {
      copyStreamBtn.before(mpvOption);
    } else {
      parentContainer.appendChild(mpvOption);
    }
  }

  /** Scan active DOM for visible context or options menus (debounced via rAF). */
  function scanMenus() {
    // 0. Auto-cleanup any stray options accidentally injected into nav-menu
    const rogue = document.querySelectorAll('[class*="nav-menu"] .' + MPV_CLASS);
    for (const r of rogue) {
      r.remove();
    }

    // 1. Known container selectors (modern Stremio Web popup/portals, in-player options, context menus)
    const containerSelectors = [
      '[class*="portal-menu"] [class*="menu"]:not([class*="nav-menu"])',
      '[class*="portal-layer"] [class*="menu"]:not([class*="nav-menu"])',
      '[class*="options-menu-container"]:not([class*="nav-menu"])',
      '[class*="options-menu"]:not([class*="nav-menu"])',
      '[class*="context-menu"]:not([class*="context-menu-container"]):not([class*="nav-menu"])',
      '[class*="context-menu-content"]:not([class*="nav-menu"])'
    ].join(', ');

    const menus = document.querySelectorAll(containerSelectors);
    for (const menu of menus) {
      if (!menu.closest('[class*="nav-menu"]')) {
        injectIntoMenu(menu);
      }
    }

    // 2. Direct attribute heuristic: any stream item with data-link="streaming" or data-link="download"
    const streamButtons = document.querySelectorAll(
      '[data-link="streaming"], [data-link="download"]'
    );
    for (const btn of streamButtons) {
      if (btn.closest('[class*="nav-menu"]')) continue;
      const parentMenu = btn.closest('[class*="menu"]') || btn.parentElement;
      if (parentMenu && !parentMenu.closest('[class*="nav-menu"]')) {
        injectIntoMenu(parentMenu);
      }
    }
  }

  function requestScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      scanMenus();
    });
  }

  // Observe DOM for dynamic popup menus rendered by Stremio
  const observer = new MutationObserver(() => {
    requestScan();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // User interaction triggers (lightweight debounced scan)
  ['pointerdown', 'mouseup', 'contextmenu'].forEach((evt) => {
    document.addEventListener(evt, () => {
      requestScan();
    }, { capture: true, passive: true });
  });

  // SPA navigation triggers
  window.addEventListener('hashchange', requestScan);
  window.addEventListener('popstate', requestScan);

  // Initial check
  requestScan();
})();
