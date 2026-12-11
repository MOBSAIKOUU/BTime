import { getScrambleEventCode } from '../puzzles/puzzle-events.js';

export function bindScrambleDrawing({ document, performance, console, loadDrawing, getCurrentEvent, getScrambleText, isScrambleReady }) {
  let scrambleVisualization = document.getElementById('scrambleVisualization');

  const scrambleVisualStatus = document.getElementById('scrambleVisualStatus');

  const solveDetailDrawing = document.getElementById('solveDetailDrawing');

  const solveDetailDrawingStatus = document.getElementById('solveDetailDrawingStatus');

  let scrambleDrawingFailed = false;

  loadDrawing()
    .then(() => {
      if (solveDetailDrawingStatus) {
        solveDetailDrawingStatus.textContent = '';
      }
      if (isScrambleReady()) {
        updateScrambleVisualization(getCurrentEvent(), getScrambleText());
      }
      if (scrambleVisualStatus) {
        scrambleVisualStatus.textContent = '';
      }
    })
    .catch((error) => {
      scrambleDrawingFailed = true;
      if (solveDetailDrawingStatus && solveDetailDrawing?.childElementCount) {
        solveDetailDrawingStatus.textContent = 'Scramble drawing is unavailable.';
      }
      console.error('Unable to load the scramble drawing component.', error);
      if (scrambleVisualStatus) {
        scrambleVisualStatus.textContent = 'Scramble drawing is unavailable.';
      }
    });

  /**
   * Updates the 2D visual representation of the current scramble.
   * @param {string} eventCode - The WCA event code (e.g. '333')
   * @param {string} scrambleValue - The move sequence string
   */
  function updateScrambleVisualization(eventCode, scrambleValue) {
    if (!scrambleVisualization || !scrambleValue) {
      return;
    }

    const startedAt = performance.now();
    const drawingEventCode = getScrambleEventCode(eventCode);
    if (scrambleVisualization.getAttribute('event') !== drawingEventCode) {
      const nextVisualization = document.createElement('scramble-display');
      nextVisualization.id = 'scrambleVisualization';
      nextVisualization.setAttribute('event', drawingEventCode);
      nextVisualization.setAttribute('visualization', '2D');
      nextVisualization.setAttribute('aria-label', 'Current scramble drawing');
      scrambleVisualization.replaceWith(nextVisualization);
      scrambleVisualization = nextVisualization;
    }

    scrambleVisualization.setAttribute('scramble', scrambleValue);
    // Measures the component update only; its internal asynchronous render may finish later.
    console.debug(`[BTime] ${eventCode} drawing update dispatch: ${(performance.now() - startedAt).toFixed(1)}ms`);
  }

  return {
    updateScrambleVisualization,
    hasFailed: () => scrambleDrawingFailed,
  };
}
