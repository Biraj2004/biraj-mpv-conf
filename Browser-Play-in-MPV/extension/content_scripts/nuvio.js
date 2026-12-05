'use strict';

window.addEventListener('message', async (event) => {
  const request = event.data;
  if (event.source !== window || event.origin !== location.origin ||
      request?.type !== 'nuvio:open-mpv' || typeof request.id !== 'string') return;

  let success = false;
  try {
    const result = await chrome.runtime.sendMessage({
      action: 'nuvio_play_in_mpv',
      url: request.url,
      time: request.time,
      title: request.title,
    });
    success = result?.success === true;
  } catch {
    // The extension may have been reloaded since this page opened.
  }
  window.postMessage({ type: 'nuvio:mpv-result', id: request.id, success }, location.origin);
});
