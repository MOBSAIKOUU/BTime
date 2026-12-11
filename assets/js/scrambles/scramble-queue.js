import { EVENTS, getEventLabel, getScrambleEventCode } from '../puzzles/puzzle-events.js';

const CUBE_EVENTS = new Set(['222', '333', '444', '555', '666', '777']);
const VALID_MOVE_REGEX = /^(?:[URFDLB]w?|[2-6][URFDLB]w?|[urfdlb])(?:2|')?$/;
const SCRAMBLE_PREFETCH_COUNT = 5;

export function createScrambles({
  getCurrentEvent, canWarmUp, loadClient, loadSavedScramble, saveScramble,
  scrambleText, updateScrambleVisualization, scheduleTimeout, performance, console,
}) {
  let scramble = [];
  let scrambleReady = false;
  let scrambleRequestPromise = null;
  let scrambleRequestId = 0;
  let scrambleRequestEvent = null;
  const scrambleQueues = new Map();
  let scrambleWarmupTimer = null;

  let tnoodleScramblerPromise = null;

  async function loadScrambler() {
    if (!tnoodleScramblerPromise) {
      tnoodleScramblerPromise = loadClient()
        .then(({ randomScrambleForEvent, setActiveEvent }) => (eventCode, options) => {
          setActiveEvent(getScrambleEventCode(getCurrentEvent()));
          return randomScrambleForEvent(getScrambleEventCode(eventCode), options);
        })
        .catch((error) => { tnoodleScramblerPromise = null; throw error; });
    }
    return tnoodleScramblerPromise;
  }

  /**
   * Generates a valid TNoodle scramble sequence for the given WCA event.
   * @param {string} eventCode
   * @returns {Promise<string>}
   */
  async function getNewScramble(eventCode, background = false) {
    const startedAt = performance.now();
    const randomScrambleForEvent = await loadScrambler();
    const isCube = CUBE_EVENTS.has(getScrambleEventCode(eventCode));

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const generatedScramble = await randomScrambleForEvent(eventCode, { background });
      const moves = generatedScramble.toString().trim().split(/\s+/);
      const isValid =
            moves.length > 0 &&
            (isCube ? moves.every((move) => VALID_MOVE_REGEX.test(move)) : true);

      if (isValid) {
        console.debug(`[BTime] ${eventCode} scramble generation: ${Math.round(performance.now() - startedAt)}ms`);
        return moves.join(' ');
      }
    }

    throw new Error(`The ${eventCode} scrambler did not return a valid sequence after 10 attempts.`);
  }

  function getScrambleQueue(eventCode) {
    if (!scrambleQueues.has(eventCode)) {
      scrambleQueues.set(eventCode, { items: [], pending: null, error: null });
    }
    return scrambleQueues.get(eventCode);
  }

  /**
   * Proactively fetches scrambles in the background so solves load immediately.
   * @param {string} eventCode
   */
  function prefetchScrambles(eventCode = getCurrentEvent(), warmup = false) {
    // An inactive event gets at most one idle warmup, never a five-item refill.
    if (eventCode !== getCurrentEvent() && !warmup) return;
    const queue = getScrambleQueue(eventCode);
    const targetCount = eventCode === getCurrentEvent() ? SCRAMBLE_PREFETCH_COUNT : 1;
    if (queue.pending || queue.error || queue.items.length >= targetCount) {
      scheduleScrambleWarmup();
      return;
    }

    queue.pending = getNewScramble(eventCode, eventCode !== getCurrentEvent())
      .then((nextScramble) => {
        queue.items.push(nextScramble);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          queue.error = error;
          console.error(`Unable to prefetch a ${eventCode} scramble.`, error);
        }
      })
      .finally(() => {
        queue.pending = null;
        if (eventCode === getCurrentEvent() && !queue.error && queue.items.length < SCRAMBLE_PREFETCH_COUNT) {
          prefetchScrambles(eventCode);
        }
        scheduleScrambleWarmup();
      });
  }

  function scheduleScrambleWarmup() {
    if (scrambleWarmupTimer !== null) return;
    scrambleWarmupTimer = scheduleTimeout(() => {
      scrambleWarmupTimer = null;
      const activeQueue = getScrambleQueue(getCurrentEvent());
      if (!canWarmUp() || activeQueue.error) {
        scheduleScrambleWarmup();
        return;
      }
      // Active generation/refills always take priority over another idle job.
      if (activeQueue.items.length < SCRAMBLE_PREFETCH_COUNT ||
          [...scrambleQueues.values()].some((queue) => queue.pending)) {
        scheduleScrambleWarmup();
        return;
      }
      const nextEvent = EVENTS.find(({ code }) => {
        const queue = getScrambleQueue(code);
        return code !== getCurrentEvent() && !queue.items.length && !queue.error;
      });
      if (nextEvent) prefetchScrambles(nextEvent.code, true);
    }, 1500);
  }

  /**
   * Retrieves the next available scramble from the prefetch queue or generates one.
   * @param {string} eventCode
   * @returns {Promise<string>}
   */
  async function getQueuedScramble(eventCode) {
    const queue = getScrambleQueue(eventCode);
    while (!queue.items.length) {
      if (eventCode !== getCurrentEvent()) {
        throw new Error('Scramble request superseded by an event switch.');
      }
      if (!queue.pending) {
        prefetchScrambles(eventCode);
      }
      if (queue.pending) {
        await queue.pending;
      }
      if (!queue.items.length && queue.error) {
        const error = queue.error;
        queue.error = null;
        throw error;
      }
    }

    const nextScramble = queue.items.shift();
    prefetchScrambles(eventCode);
    return nextScramble;
  }

  /**
   * Generates and displays a new scramble for the active event.
   * @param {string} eventCode
   */
  function generateScramble(eventCode = getCurrentEvent()) {
    // Repeated refresh taps share an outstanding request instead of discarding its result.
    if (!scrambleReady && scrambleRequestPromise && scrambleRequestEvent === eventCode) {
      return scrambleRequestPromise;
    }
    scrambleRequestEvent = eventCode;
    const startedAt = performance.now();
    const requestId = ++scrambleRequestId;
    scrambleReady = false;

    if (scrambleText) {
      scrambleText.textContent = `Generating ${getEventLabel(eventCode)} scramble…`;
    }

    scrambleRequestPromise = getQueuedScramble(eventCode)
      .then((nextScramble) => {
        if (requestId !== scrambleRequestId) {
          return false;
        }

        scramble = nextScramble.split(' ');
        scrambleReady = true;
        console.debug(`[BTime] ${eventCode} scramble wait: ${Math.round(performance.now() - startedAt)}ms`);
        saveScramble(eventCode, nextScramble);

        if (scrambleText) {
          scrambleText.textContent = nextScramble;
        }
        updateScrambleVisualization(eventCode, nextScramble);
        return true;
      })
      .catch((error) => {
        if (requestId === scrambleRequestId) {
          scrambleReady = false;
          if (scrambleText) {
            scrambleText.textContent = 'Scramble generation failed. Select New scramble to retry.';
          }
          console.error(`Unable to generate a ${eventCode} TNoodle scramble.`, error);
        }
        return false;
      });

    return scrambleRequestPromise;
  }

  /**
   * Restores the previously saved scramble or generates a new one on startup/event switch.
   * @param {string} eventCode
   */
  function restoreScramble(eventCode = getCurrentEvent()) {
    prefetchScrambles(eventCode);
    const savedScramble = loadSavedScramble(eventCode);

    if (!savedScramble) {
      return generateScramble(eventCode);
    }

    const requestId = ++scrambleRequestId;
    scrambleRequestEvent = eventCode;
    scramble = savedScramble.split(/\s+/);
    scrambleReady = true;
    scrambleRequestPromise = Promise.resolve(true);

    if (scrambleText) {
      scrambleText.textContent = savedScramble;
    }
    updateScrambleVisualization(eventCode, savedScramble);
    return Promise.resolve(requestId === scrambleRequestId);
  }

  return {
    generate: generateScramble,
    restore: restoreScramble,
    getCurrentText: () => scramble.join(' '),
    isReady: () => scrambleReady,
  };
}
