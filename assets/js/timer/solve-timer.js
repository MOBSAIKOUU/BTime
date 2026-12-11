import { formatTime, parseManualTime } from '../solves/solve-time.js';

const INSPECTION_SECONDS = 15;
const INSPECTION_GRACE_SECONDS = 1;
const REQUIRED_HOLD_MS = 300;
const MIN_START_PRESS_MS = 100;

export function createTimer({
  document, window, navigator, performance, setTimeout, clearTimeout,
  requestAnimationFrame, cancelAnimationFrame, timerPanel, timerDisplay, timerState,
  isHistoryLoading, isInspectionEnabled, isManualEntryEnabled, isHoldDelayEnabled,
  isTimeHidden, recordSolve, getLastSolve, clearLastSolve,
  closeSettingsMenu, syncStatisticButtons, syncSolveActionAvailability, onPhaseChanged,
}) {
  let state = 'ready';

  let manualTimeDraftActive = false;
  let isSpaceDown = false;
  let justStopped = false;
  let spaceStartedInspection = false;
  let pointerStartedInspection = false;
  let justStoppedPointer = false;
  let holdTimeoutId = null;
  let isHoldReady = false;
  let lastSolveStoppedAt = 0;

  // High-resolution Timestamps
  let solveStartTimestamp = null;
  let inspectionStartTimestamp = null;
  let rafId = null;
  let inspectionGraceTimeoutId = null;

  const runningControlStates = new Map();

  function hasManualTimeDraft() {
    return isManualEntryEnabled() && state === 'ready' && Boolean(timerDisplay?.value.trim());
  }

  function syncDisplayWidth(value) {
    if (timerDisplay) {
      timerDisplay.style.width = `${Math.max(3.2, value.length * 0.8 + 1.2)}ch`;
    }
  }

  function updateDisplay(value) {
    if (timerDisplay) {
      timerDisplay.value = value;
      syncDisplayWidth(value);
    }
  }

  function flashDisplay() {
    if (!timerDisplay) {
      return;
    }
    timerDisplay.classList.remove('flash');
    void timerDisplay.offsetWidth;
    timerDisplay.classList.add('flash');
  }

  /**
   * Updates the visual timer state and styles.
   * @param {'ready' | 'holding' | 'inspecting' | 'readyToSolve' | 'solving'} nextState
   */
  function syncRunningControls() {
    if (state === 'solving') {
      closeSettingsMenu();
      document.querySelectorAll('button, select, input:not(#timerDisplay)').forEach((control) => {
        if (!runningControlStates.has(control)) {
          runningControlStates.set(control, control.disabled);
        }
        control.disabled = true;
      });
    } else {
      runningControlStates.forEach((disabled, control) => {
        control.disabled = disabled;
      });
      runningControlStates.clear();
    }
  }

  function setTimerState(nextState) {
    state = nextState;

    const labels = {
      ready: 'Ready',
      holding: 'Release to start',
      inspecting: 'Inspecting',
      readyToSolve: 'Ready',
      solving: 'Solving',
    };

    if (!timerState || !timerDisplay) {
      return;
    }

    syncRunningControls();
    syncStatisticButtons();
    syncManualTimeEntry();

    timerState.textContent = labels[nextState] || 'Ready';
    timerState.className = `timer-state ${nextState}`;

    if (nextState === 'holding' || nextState === 'readyToSolve') {
      timerDisplay.classList.add('holding');
    } else {
      timerDisplay.classList.remove('holding');
    }

    if (nextState === 'inspecting') {
      timerDisplay.classList.add('inspecting');
    } else {
      timerDisplay.classList.remove('inspecting');
      timerDisplay.classList.remove('space-held');
    }
    onPhaseChanged();
  }

  /**
   * Synchronizes the input element state between physical timer mode and manual entry mode.
   */
  function syncManualTimeEntry() {
    if (!timerDisplay) {
      return;
    }

    const canEditTime = isManualEntryEnabled() && state === 'ready';
    timerDisplay.readOnly = !canEditTime;
    timerDisplay.inputMode = canEditTime ? 'decimal' : 'none';
    timerDisplay.tabIndex = canEditTime ? 0 : -1;
    timerDisplay.setAttribute('aria-label', canEditTime ? 'Enter solve time' : 'Timer display');
    timerPanel?.classList.toggle('manual-entry-active', canEditTime);


    if (canEditTime) {
      if (!manualTimeDraftActive) {
        timerDisplay.value = '';
        timerDisplay.style.width = '3.2ch';
      }
    } else {
      manualTimeDraftActive = false;
      if (!isManualEntryEnabled() && state === 'ready' && !timerDisplay.value) {
        timerDisplay.value = '0.00';
        timerDisplay.style.width = '5.2ch';
      }
      timerDisplay.removeAttribute('aria-invalid');
    }

    syncSolveActionAvailability();
  }

  function cancelAnimation() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function cancelInspectionGracePeriod() {
    if (inspectionGraceTimeoutId !== null) {
      window.clearTimeout(inspectionGraceTimeoutId);
      inspectionGraceTimeoutId = null;
    }
  }

  /**
   * Initiates the 15-second WCA inspection countdown.
   */
  function beginInspection() {
    if (isHistoryLoading()) return;
    if (!timerPanel || !timerDisplay) {
      return;
    }

    cancelAnimation();
    setTimerState('inspecting');
    inspectionStartTimestamp = performance.now();
    const startValue = INSPECTION_SECONDS * 1000;

    const tick = () => {
      const elapsed = performance.now() - inspectionStartTimestamp;
      const remaining = Math.max(0, startValue - elapsed);
      const display = String(Math.ceil(remaining / 1000));
      updateDisplay(display);

      if (remaining > 0) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      // 15 seconds elapsed: enter 1s grace countdown before DNF
      timerDisplay.classList.remove('space-held');
      setTimerState('readyToSolve');
      timerState.textContent = 'Start now';
      const graceStartTimestamp = performance.now();
      updateDisplay(String(INSPECTION_GRACE_SECONDS));
      flashDisplay();

      const updateGraceDisplay = () => {
        if (state !== 'readyToSolve') {
          return;
        }
        const graceRemaining = Math.max(
          0,
          INSPECTION_GRACE_SECONDS * 1000 - (performance.now() - graceStartTimestamp),
        );
        updateDisplay(String(Math.ceil(graceRemaining / 1000)));
        if (graceRemaining > 0) {
          rafId = requestAnimationFrame(updateGraceDisplay);
        }
      };

      rafId = requestAnimationFrame(updateGraceDisplay);
      inspectionGraceTimeoutId = window.setTimeout(() => {
        inspectionGraceTimeoutId = null;
        if (state === 'readyToSolve' || state === 'holding') {
          recordInspectionDnf();
        }
      }, INSPECTION_GRACE_SECONDS * 1000);
    };

    rafId = requestAnimationFrame(tick);
  }

  /**
   * Starts the live solving timer.
   */
  function beginSolve() {
    if (isHistoryLoading()) return;
    cancelInspectionGracePeriod();
    if (!timerPanel || !timerDisplay) {
      return;
    }

    cancelAnimation();
    setTimerState('solving');
    solveStartTimestamp = performance.now();

    if (isTimeHidden()) {
      updateDisplay('...');
      return; // Timing uses the start timestamp; no live display frames are needed.
    }
    updateDisplay(formatTime(0));

    const tick = () => {
      const elapsed = performance.now() - solveStartTimestamp;
      updateDisplay(formatTime(elapsed));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  function recordInspectionDnf() {
    if (isHistoryLoading()) return;
    cancelAnimation();
    recordSolve(0, 'dnf');
    setTimerState('ready');
    updateDisplay('DNF');
    syncSolveActionAvailability();
    solveStartTimestamp = null;
    inspectionStartTimestamp = null;
  }

  /**
   * Halts the solving timer and records the solve.
   */
  function finishSolve() {
    cancelAnimation();
    const elapsed = performance.now() - solveStartTimestamp;
    const finalTime = Math.max(0, elapsed);
    recordSolve(finalTime);
    setTimerState('ready');
    updateDisplay(formatTime(finalTime));
    flashDisplay();
    syncSolveActionAvailability();
    solveStartTimestamp = null;
    inspectionStartTimestamp = null;
  }

  function recordManualTime(resultOverride = null) {
    if (!timerDisplay || !isManualEntryEnabled() || state !== 'ready' || isHistoryLoading()) {
      return;
    }

    const parsedTime = resultOverride === 'dnf'
      ? { timeMs: 0, result: 'dnf' }
      : parseManualTime(timerDisplay.value);

    if (parsedTime === null || (resultOverride === '+2' && parsedTime.result === 'dnf')) {
      timerDisplay.setAttribute('aria-invalid', 'true');
      timerDisplay.select();
      return;
    }

    const result = resultOverride || parsedTime.result;
    manualTimeDraftActive = false;
    recordSolve(parsedTime.timeMs, result);
    setTimerState('ready');
    timerDisplay.value = '';
    timerDisplay.style.width = '3.2ch';
    flashDisplay();
    syncSolveActionAvailability();
    timerDisplay.removeAttribute('aria-invalid');
    // Keep focus on timer display for fast entry
    timerDisplay.focus({ preventScroll: true });
  }

  function clearManualTimeDraft() {
    if (!timerDisplay) {
      return;
    }
    manualTimeDraftActive = false;
    timerDisplay.value = '';
    timerDisplay.style.width = '3.2ch';
    timerDisplay.removeAttribute('aria-invalid');
    syncSolveActionAvailability();
    timerDisplay.focus({ preventScroll: true });
  }

  function resetSession() {
    cancelInspectionGracePeriod();
    cancelAnimation();
    clearHoldTimeout();
    isHoldReady = false;
    isSpaceDown = false;
    justStopped = false;
    spaceStartedInspection = false;
    pointerStartedInspection = false;
    justStoppedPointer = false;
    solveStartTimestamp = null;
    inspectionStartTimestamp = null;
    clearLastSolve();
    syncSolveActionAvailability();
    setTimerState('ready');
    updateDisplay(isManualEntryEnabled() ? '' : '0.00');
    timerDisplay?.classList.remove('holding-wait', 'holding-ready', 'space-held');
  }

  function isSpaceKey(event) {
    return event.code === 'Space' || event.key === ' ' || event.keyCode === 32;
  }

  // Shared delayed-start feedback for keyboard and touch, including optional haptics.
  function prepareDelayedStart(vibrate = false, delayMs = REQUIRED_HOLD_MS) {
    if (isHistoryLoading()) return;
    const inspecting = state === 'inspecting' || state === 'readyToSolve';
    isHoldReady = false;
    if (holdTimeoutId !== null) clearTimeout(holdTimeoutId);
    if (!inspecting) {
      spaceStartedInspection = false;
      pointerStartedInspection = false;
      cancelAnimation();
      setTimerState('holding');
      updateDisplay('0.00');
    }
    timerState.textContent = 'Hold...';
    if (!inspecting) timerState.className = 'timer-state holding holding-wait';
    timerDisplay.classList.add('holding-wait');
    if (inspecting) timerDisplay.classList.add('space-held');
    timerDisplay.classList.remove('holding-ready');
    holdTimeoutId = window.setTimeout(() => {
      holdTimeoutId = null;
      isHoldReady = true;
      timerState.textContent = 'Release to start';
      if (!inspecting) timerState.className = 'timer-state holding holding-ready';
      timerDisplay.classList.remove('holding-wait');
      timerDisplay.classList.add('holding-ready');
      flashDisplay();
      if (vibrate && navigator.vibrate) {
        try { navigator.vibrate(40); } catch { /* Haptics are optional. */ }
      }
    }, delayMs);
  }

  // Even with hold delay off, ignore accidental presses shorter than 100 ms.
  function prepareQuickStart() {
    prepareDelayedStart(false, MIN_START_PRESS_MS);
  }

  function clearHoldTimeout() {
    if (holdTimeoutId !== null) {
      clearTimeout(holdTimeoutId);
      holdTimeoutId = null;
    }
  }

  function prepareStartPress(vibrate = false) {
    if (isHoldDelayEnabled()) {
      prepareDelayedStart(vibrate);
    } else {
      prepareQuickStart();
    }
  }

  function restoreLastSolveDisplay() {
    const lastSolve = getLastSolve();
    const value = lastSolve && Number.isFinite(lastSolve.baseTimeMs) ? formatTime(lastSolve.baseTimeMs) : '0.00';
    updateDisplay(value);
  }

  // Return whether the release starts a solve or cancels a pending start.
  function releasePreparedStart() {
    const wasHoldReady = isHoldReady;
    isHoldReady = false;
    timerDisplay.classList.remove('holding-wait', 'holding-ready', 'space-held');

    if (wasHoldReady) {
      if (state === 'holding' || state === 'inspecting' || state === 'readyToSolve') {
        beginSolve();
        return true;
      }
      return false;
    }

    if (state === 'holding') {
      setTimerState('ready');
      restoreLastSolveDisplay();
      return true;
    }
    if (state === 'inspecting') {
      timerState.textContent = 'Inspecting';
      timerState.className = 'timer-state inspecting';
    }
    return false;
  }

  function bindKeyboardAndStopControls(handleShortcut) {
    // Global Keyboard Handler (Spacebar Start, Any Key Stop)
    // A stopping touch must never activate the control beneath the finger.
    let stoppedTouchTarget = null;
    let stoppedTouchAt = -Infinity;
    const blockRunningControlInteraction = (event) => {
      if (event.type === 'pointerdown' && state === 'solving' && event.pointerType !== 'mouse') {
        event.preventDefault();
        event.stopImmediatePropagation();
        stoppedTouchTarget = event.target;
        stoppedTouchAt = performance.now();
        finishSolve();
        lastSolveStoppedAt = performance.now();
        justStopped = true;
        justStoppedPointer = true;
        return;
      }
      if (event.type === 'click' && event.target === stoppedTouchTarget && performance.now() - stoppedTouchAt < 700) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (state === 'solving' && event.target?.closest?.('button, select, input:not(#timerDisplay), label')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('pointerdown', blockRunningControlInteraction, { capture: true });
    window.addEventListener('click', blockRunningControlInteraction, { capture: true });
    window.addEventListener('change', blockRunningControlInteraction, { capture: true });

    window.addEventListener('keydown', (event) => {
      if (timerPanel && state === 'solving') {
        event.preventDefault();
        // Holding the start key must not immediately stop the solve.
        if (event.repeat || (isSpaceKey(event) && isSpaceDown)) {
          return;
        }

        if (isSpaceKey(event)) {
          isSpaceDown = true;
          justStopped = true;
        }
        finishSolve();
        lastSolveStoppedAt = performance.now();
        return;
      }

      if (handleShortcut(event, isSpaceKey(event))) return;

      if (!timerPanel) {
        return;
      }

      const isReadOnlyTimerDisplay = event.target === timerDisplay && timerDisplay.readOnly;
      if (
        !isReadOnlyTimerDisplay &&
        event.target?.closest?.('input, button, select, textarea, #solveList, [contenteditable="true"]')
      ) {
        return;
      }

      if (isManualEntryEnabled() && state !== 'solving') {
        event.preventDefault();
        return;
      }

      event.preventDefault();

      // Suppress OS key repeat events while holding space
      if (event.repeat || isSpaceDown) {
        return;
      }

      isSpaceDown = true;

      if (state === 'ready' && isInspectionEnabled()) {
        spaceStartedInspection = true;
        beginInspection();
        return;
      }

      if (state === 'ready' || state === 'inspecting' || state === 'readyToSolve') {
        prepareStartPress();
      }
    });
    window.addEventListener('keyup', (event) => {
      if (!isSpaceKey(event) || !timerPanel) {
        return;
      }

      const startedInspection = spaceStartedInspection;
      spaceStartedInspection = false;
      isSpaceDown = false;

      clearHoldTimeout();

      // Ignore keyup from the stopping tap
      if (justStopped) {
        justStopped = false;
        return;
      }

      // If space tap started inspection, ignore keyup
      if (startedInspection) {
        return;
      }

      if (isManualEntryEnabled() && state !== 'solving') {
        timerDisplay.classList.remove('space-held', 'holding-wait', 'holding-ready');
        if (state === 'holding') {
          resetSession();
        }
        return;
      }
      releasePreparedStart();
    });

    window.addEventListener('blur', () => {
      clearHoldTimeout();
      isHoldReady = false;
      timerDisplay?.classList.remove('holding-wait', 'holding-ready', 'space-held');
      if (state === 'holding') {
        resetSession();
      }
      isSpaceDown = false;
      justStopped = false;
      spaceStartedInspection = false;
      pointerStartedInspection = false;
      justStoppedPointer = false;
    });
  }

  function bindManualEntry() {
    // Manual Timer Display Input Handlers
    if (timerDisplay) {
      timerDisplay.addEventListener('focus', () => {
        if (!timerDisplay.readOnly) {
          timerDisplay.select();
        }
      });

      timerDisplay.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !timerDisplay.readOnly) {
          event.preventDefault();
          recordManualTime();
        } else if (event.key === 'Escape' && !timerDisplay.readOnly) {
          event.preventDefault();
          updateDisplay('0.00');
          timerDisplay.blur();
        }
      });

      timerDisplay.addEventListener('input', () => {
        syncDisplayWidth(timerDisplay.value);
        timerDisplay.removeAttribute('aria-invalid');
        manualTimeDraftActive = hasManualTimeDraft();
        syncSolveActionAvailability();
      });
    }
  }

  function bindPointerInput({ isEditableTouchTarget, clearAccidentalTouchSelection }) {
    // Touch / Mouse Pointer Interaction on Timer Panel
    if (timerPanel) {
      // iOS can show its tap-and-hold loupe despite user-select:none. Cancel the
      // native touch gesture here; pointer events still own timer holds/releases.
      timerPanel.addEventListener('touchstart', (event) => {
        if (event.touches.length !== 1 ||
            (isManualEntryEnabled() && state !== 'solving') ||
            isEditableTouchTarget(event.target) ||
            event.target.closest('button, select, label, a, [role="button"]')) return;
        event.preventDefault();
        clearAccidentalTouchSelection(event);
      }, { passive: false });

      // Prevent context menu (magnifier/copy callout) on long press
      timerPanel.addEventListener('contextmenu', (event) => {
        if (event.target !== timerDisplay || timerDisplay.readOnly) {
          event.preventDefault();
        }
      });

      const shouldIgnorePointer = (event) => {
        // Disallow mouse clicks on PC - only allow touch/smartphone/tablet interactions
        if (event.pointerType === 'mouse') {
          return true;
        }
        if (isManualEntryEnabled() && state !== 'solving') {
          return true;
        }
        const isReadOnlyTimerDisplay = event.target === timerDisplay && timerDisplay.readOnly;
        if (event.target.closest('button, select, label, [role="button"]') && !isReadOnlyTimerDisplay) {
          return true;
        }
        return false;
      };

      // The timer's release handler owns its cooldown. Never cancel pointerup globally:
      // doing so can suppress native taps on dialog/menu buttons in mobile browsers.

      let activeTouchId = null;
      const handlePointerPress = (event) => {
        if (activeTouchId !== null || event.isPrimary === false) return;
        if (shouldIgnorePointer(event)) {
          return;
        }

        // Cooldown lockout after stopping a solve
        if (performance.now() - lastSolveStoppedAt < 600) {
          event.preventDefault();
          return;
        }

        if (state === 'solving') {
          finishSolve();
          lastSolveStoppedAt = performance.now();
          justStopped = true;
          justStoppedPointer = true;
          event.preventDefault();
          return;
        }

        activeTouchId = event.pointerId ?? 0;
        if (event.pointerId !== undefined) timerPanel.setPointerCapture?.(event.pointerId);
        justStoppedPointer = false;

        if (state === 'ready' && isInspectionEnabled()) {
          pointerStartedInspection = true;
          beginInspection();
          event.preventDefault();
          return;
        }

        if (state === 'ready' || state === 'inspecting' || state === 'readyToSolve') {
          prepareStartPress(true);
          event.preventDefault();
        }
      };
      timerPanel.addEventListener('pointerdown', handlePointerPress);
      // Passive mobile surfaces share the timer's existing hold/inspection state machine.
      document.addEventListener('pointerdown', (event) => {
        const target = event.target;
        if (!target?.closest?.('.page-shell') || target.closest('#timerPanel, #settingsMenu, button, select, input, label, a, dialog, .solve-list, [role="button"]')) return;
        const text = target.closest('.scramble-text');
        if (text && text.scrollHeight > text.clientHeight) return;
        if (!window.matchMedia?.('(max-width: 840px), (max-height: 540px) and (orientation: landscape)').matches) return;
        handlePointerPress(event);
      });

      const handlePointerRelease = (event, ownedTouch = false) => {
        if (activeTouchId !== null && event.pointerId !== undefined && activeTouchId !== event.pointerId) return;
        if (!ownedTouch && shouldIgnorePointer(event)) {
          return;
        }

        clearHoldTimeout();

        activeTouchId = null;
        if (justStoppedPointer || performance.now() - lastSolveStoppedAt < 600) {
          justStoppedPointer = false;
          return;
        }

        // If tap started inspection, ignore pointerup
        if (pointerStartedInspection) {
          pointerStartedInspection = false;
          return;
        }
        if (releasePreparedStart()) {
          pointerStartedInspection = false;
          event.preventDefault();
        }
      };

      timerPanel.addEventListener('pointerup', handlePointerRelease);
      // Safari may retain the original release target despite pointer capture.
      document.addEventListener('pointerup', (event) => {
        if (activeTouchId !== null && !event.target?.closest?.('#timerPanel')) handlePointerRelease(event, true);
      });
      const cancelPointerHold = (event) => {
        if (activeTouchId !== null && event.pointerId !== undefined && activeTouchId !== event.pointerId) return;
        activeTouchId = null;
        clearHoldTimeout();
        isHoldReady = false;
        timerDisplay.classList.remove('holding-wait', 'holding-ready', 'space-held');

        if (state === 'holding') {
          setTimerState('ready');
          restoreLastSolveDisplay();
        }
        pointerStartedInspection = false;
        justStoppedPointer = false;
      };
      timerPanel.addEventListener('pointercancel', cancelPointerHold);
      document.addEventListener('pointercancel', (event) => {
        if (activeTouchId !== null && !event.target?.closest?.('#timerPanel')) cancelPointerHold(event);
      });
    }
  }

  return {
    getPhase: () => state,
    bindKeyboardAndStopControls, bindManualEntry, bindPointerInput,
    beginInspection, beginSolve, finishSolve, recordInspectionDnf,
    resetSession, recordManualTime, clearManualTimeDraft, hasManualTimeDraft,
    syncManualTimeEntry, updateDisplay,
  };
}
