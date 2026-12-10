export function bindClipboard({ document, window, navigator, timerDisplay, timerPanel }) {
  let scrambleCopyFallbackText = null;
  function isEditableTouchTarget(target) {
    return Boolean(target?.closest?.('input:not([readonly]):not([type="checkbox"]):not([type="radio"]):not([type="button"]), textarea:not([readonly]), select, [contenteditable="true"]'));
  }

  function clearAccidentalTouchSelection(event) {
    const touchDevice = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches;
    if (!touchDevice || scrambleCopyFallbackText !== null || isEditableTouchTarget(event?.target)) return;
    const selection = window.getSelection?.();
    if (selection?.rangeCount) selection.removeAllRanges();
    if (document.activeElement === timerDisplay && timerDisplay.readOnly) {
      timerDisplay.blur();
      timerPanel?.focus({ preventScroll: true });
    }
  }

  document.addEventListener('pointerdown', clearAccidentalTouchSelection, { capture: true });
  document.addEventListener('touchend', clearAccidentalTouchSelection, { passive: true });
  document.addEventListener('selectionchange', () => {
    clearAccidentalTouchSelection({ target: document.activeElement });
  });
  document.addEventListener('contextmenu', (event) => {
    const touchDevice = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches;
    if (touchDevice && !isEditableTouchTarget(event.target)) {
      event.preventDefault();
      clearAccidentalTouchSelection(event);
    }
  });
  document.addEventListener('copy', (event) => {
    event.preventDefault();
    if (scrambleCopyFallbackText !== null) {
      event.clipboardData?.setData('text/plain', scrambleCopyFallbackText);
    }
  });
  document.addEventListener('cut', (event) => event.preventDefault());
  document.addEventListener('selectstart', (event) => event.preventDefault());

  async function copyText(text, container, trigger) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
    } catch {
      // Keep fallback selection inside the active modal for Safari and older browsers.
      const input = document.createElement('textarea');
      input.value = text;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      input.style.top = '0';
      input.style.left = '0';
      input.readOnly = true;
      input.style.setProperty('user-select', 'text', 'important');
      input.style.setProperty('-webkit-user-select', 'text', 'important');
      container.appendChild(input);
      try {
        scrambleCopyFallbackText = text;
        input.select();
        if (!document.execCommand('copy')) throw new Error('Copy failed');
      } finally {
        scrambleCopyFallbackText = null;
        input.remove();
        trigger.focus({ preventScroll: true });
      }
    }
  }

  return { copyText, isEditableTouchTarget, clearAccidentalTouchSelection };
}
