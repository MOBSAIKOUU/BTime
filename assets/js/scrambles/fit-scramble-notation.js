export function fitScrambleNotation(text, window) {
  if (!text || !window.ResizeObserver) return;

  function fitText() {
    text.style.removeProperty('font-size');
    const { clientWidth, clientHeight } = text;
    if (!clientWidth || !clientHeight) return;

    const fits = () => text.scrollWidth <= clientWidth && text.scrollHeight <= clientHeight;
    if (fits()) return;

    let fittingSize = 1;
    let oversized = parseFloat(window.getComputedStyle(text).fontSize);
    // Measure the actual line breaks, including different move lengths and fonts.
    while (oversized - fittingSize > 0.25) {
      const trialSize = (fittingSize + oversized) / 2;
      text.style.fontSize = `${trialSize}px`;
      if (fits()) fittingSize = trialSize;
      else oversized = trialSize;
    }
    text.style.fontSize = `${fittingSize}px`;
  }

  new window.ResizeObserver(fitText).observe(text);
  new window.MutationObserver(fitText).observe(text, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  fitText();
}
