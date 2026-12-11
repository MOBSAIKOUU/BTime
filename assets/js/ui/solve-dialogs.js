import { bindConfirmationAction } from './confirmation-tap.js';
import { getEventLabel, getScrambleEventCode } from '../puzzles/puzzle-events.js';
import { formatHistoryValue } from '../solves/solve-format.js';

export function createSolveDialogs({
  document, customElements, performance, setTimeout, timerPanel,
  getCurrentEvent, getTimerPhase, isHistoryLoading, findSolve,
  clearHistory, applySolveAction, hasDrawingFailed,
}) {
  const solveList = document.getElementById('solveList');
  const clearHistoryButton = document.getElementById('clearHistory');
  // Solve Details Dialog Elements
  const solveDetails = document.getElementById('solveDetails');
  const solveDetailTime = document.getElementById('solveDetailTime');
  const solveDetailScramble = document.getElementById('solveDetailScramble');
  const copySolveScramble = document.getElementById('copySolveScramble');
  const copyScrambleStatus = document.getElementById('copyScrambleStatus');
  const solveDetailDrawing = document.getElementById('solveDetailDrawing');
  const solveDetailDrawingStatus = document.getElementById('solveDetailDrawingStatus');
  const closeSolveDetailsButton = document.getElementById('closeSolveDetails');

  // Clear History Confirmation Dialog
  const clearHistoryDialog = document.getElementById('clearHistoryDialog');
  const clearHistoryMessage = document.getElementById('clearHistoryMessage');
  const cancelClearHistoryButton = document.getElementById('cancelClearHistory');
  const confirmClearHistoryButton = document.getElementById('confirmClearHistory');

  // Alt+Z Delete Confirmation Dialog
  const deleteSolveDialog = document.getElementById('deleteSolveDialog');
  const deleteSolveMessage = document.getElementById('deleteSolveMessage');
  const cancelDeleteSolveButton = document.getElementById('cancelDeleteSolve');
  const confirmDeleteSolveButton = document.getElementById('confirmDeleteSolve');
  let pendingDeleteSolve = null;
  let selectedSolveId = null;

  function showSolveDetails(solveId) {
    if (!solveDetails || !solveDetailTime || !solveDetailScramble) {
      return;
    }

    const entry = findSolve(solveId);
    if (!entry) {
      return;
    }

    selectedSolveId = solveId;
    if (copySolveScramble) copySolveScramble.disabled = !entry.scramble;
    if (copyScrambleStatus) copyScrambleStatus.textContent = '';
    solveDetailTime.textContent = formatHistoryValue(entry);
    solveDetailScramble.textContent = entry.scramble || 'Scramble was not saved for this solve.';
    if (solveDetailDrawing) {
      // Recreate the component so switching puzzles cannot retain the previous drawing.
      solveDetailDrawing.replaceChildren();
      solveDetailDrawing.hidden = !entry.scramble;
      if (entry.scramble) {
        const drawing = document.createElement('scramble-display');
        drawing.setAttribute('event', getScrambleEventCode(getCurrentEvent()));
        drawing.setAttribute('visualization', '2D');
        drawing.setAttribute('scramble', entry.scramble);
        drawing.setAttribute('role', 'img');
        drawing.setAttribute('aria-label', `${getEventLabel(getCurrentEvent())} scramble drawing for this solve`);
        solveDetailDrawing.appendChild(drawing);
      }
      if (solveDetailDrawingStatus) {
        solveDetailDrawingStatus.textContent = !entry.scramble ? ''
          : hasDrawingFailed() ? 'Scramble drawing is unavailable.'
          : customElements.get('scramble-display') ? '' : 'Loading scramble drawing…';
      }
    }
    solveDetails.showModal();
  }

  function updateSelectedSolve(solveId, entry, action) {
    // Update open modal if modifying the active solve
    if (selectedSolveId === solveId) {
      if (action === 'delete') {
        solveDetails.close();
        selectedSolveId = null;
      } else {
        solveDetailTime.textContent = formatHistoryValue(entry);
      }
    }
  }

  function focusTimerAfterAction() {
    // A modal makes the timer inert, so close it before returning focus.
    if (solveDetails?.open) {
      solveDetails.close();
    }
    timerPanel?.focus({ preventScroll: true });
  }

  /* ==========================================================================
     12. Input Event Handlers (Keyboard, Pointer, Buttons)
     ========================================================================== */

  function requestDeleteSolve(entry) {
    if (!deleteSolveDialog || !deleteSolveMessage || deleteSolveDialog.open) return;
    // Capture the exact solve and event; confirmation must not retarget another result.
    pendingDeleteSolve = { id: String(entry.id), eventCode: getCurrentEvent() };
    deleteSolveMessage.textContent = `Delete ${formatHistoryValue(entry)} from your ${getEventLabel(getCurrentEvent())} session?`;
    deleteSolveDialog.showModal();
    confirmDeleteSolveButton?.focus({ preventScroll: true });
  }

  // Clear All Solves Handler
  function clearAllSolves() {
    if (confirmClearHistoryButton && clearHistoryDialog) {
      const eventLabel = getEventLabel(getCurrentEvent());
      if (clearHistoryMessage) {
        clearHistoryMessage.textContent = `Are you sure you want to delete all ${eventLabel} session records? This cannot be undone.`;
      }
      clearHistoryDialog.showModal();
      // Focus the confirm button for quick confirmation
      setTimeout(() => {
        if (clearHistoryDialog.open) confirmClearHistoryButton?.focus({ preventScroll: true });
      }, 10);
    }
  }

  function bindConfirmations() {
    const bindTap = (button, action) => bindConfirmationAction(button, action, performance);

    // Alt+Z asks for confirmation; the existing Delete buttons keep their handlers.
    if (deleteSolveDialog) {
      bindTap(cancelDeleteSolveButton, () => {
        if (deleteSolveDialog.open) {
          pendingDeleteSolve = null;
          deleteSolveDialog.close();
        }
      });
      bindTap(confirmDeleteSolveButton, () => {
        if (!deleteSolveDialog.open) return;
        const target = pendingDeleteSolve;
        deleteSolveDialog.close();
        if (target && getTimerPhase() === 'ready' && target.eventCode === getCurrentEvent()) {
          applySolveAction(target.id, 'delete');
          focusTimerAfterAction();
        }
      });
      deleteSolveDialog.addEventListener('close', () => {
        // A queued close event can arrive after the user has reopened this dialog.
        if (deleteSolveDialog.open) return;
        pendingDeleteSolve = null;
        if (solveDetails?.open) closeSolveDetailsButton?.focus({ preventScroll: true });
        else timerPanel?.focus({ preventScroll: true });
      });
    }

    if (clearHistoryButton) {
      clearHistoryButton.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (getTimerPhase() !== 'solving' && !clearHistoryDialog?.open) clearAllSolves();
      });
    }

    if (cancelClearHistoryButton && clearHistoryDialog) {
      bindTap(cancelClearHistoryButton, () => {
        if (!clearHistoryDialog.open) return;
        clearHistoryDialog.close();
        timerPanel?.focus({ preventScroll: true });
      });

      clearHistoryDialog.addEventListener('click', (event) => {
        if (event.target === clearHistoryDialog) {
          clearHistoryDialog.close();
        }
      });
    }

    if (confirmClearHistoryButton && clearHistoryDialog) {
      bindTap(confirmClearHistoryButton, () => {
        if (!clearHistoryDialog.open || getTimerPhase() === 'solving') return;
        if (isHistoryLoading()) return;
        clearHistory();
        clearHistoryDialog.close();
        clearHistoryButton?.blur();
        timerPanel?.focus({ preventScroll: true });
      });
    }
  }

  function bindDetails() {
    // Solve History List Item Click -> Opens Details Modal
    if (solveList) {
      solveList.addEventListener('click', (event) => {
        const recordButton = event.target.closest('.solve-record-button');
        if (recordButton) {
          showSolveDetails(recordButton.dataset.solveId);
        }
      });
    }

    // Close Solve Details Modal
    if (closeSolveDetailsButton && solveDetails) {
      closeSolveDetailsButton.addEventListener('click', () => {
        solveDetails.close();
      });

      solveDetails.addEventListener('close', () => {
        selectedSolveId = null;
      });

      solveDetails.addEventListener('click', (event) => {
        if (event.target === solveDetails) {
          solveDetails.close();
        }
      });
    }
  }

  function bindDetailActions() {
    // Modal Solve Detail Actions
    document.querySelectorAll('.solve-detail-actions .result-action').forEach((button) => {
      button.addEventListener('click', () => {
        if (selectedSolveId) {
          applySolveAction(selectedSolveId, button.dataset.action);
        }
      });
    });
  }

  function bindCopy(copyText) {
    copySolveScramble?.addEventListener('click', async () => {
      const entry = findSolve(selectedSolveId);
      if (!entry?.scramble || getTimerPhase() === 'solving') return;
      const solveId = selectedSolveId;
      try {
        await copyText(entry.scramble, solveDetails, copySolveScramble);
        if (copyScrambleStatus && selectedSolveId === solveId) copyScrambleStatus.textContent = 'Scramble copied.';
      } catch {
        if (copyScrambleStatus && selectedSolveId === solveId) copyScrambleStatus.textContent = 'Unable to copy. Please try again.';
      }
    });
  }

  return {
    showSolveDetails, updateSelectedSolve, requestDeleteSolve, clearAllSolves, focusTimerAfterAction,
    bindConfirmations, bindDetails, bindCopy, bindDetailActions,
    getSelectedSolveId: () => selectedSolveId,
    isSolveDetailsOpen: () => Boolean(solveDetails?.open),
    isDeleteConfirmationOpen: () => Boolean(deleteSolveDialog?.open),
    isClearConfirmationOpen: () => Boolean(clearHistoryDialog?.open),
  };
}
