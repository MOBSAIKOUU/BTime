export const EVENTS = [
  { code: '333', label: '3x3' },
  { code: '333oh', label: '3x3 OH', scrambleCode: '333' },
  { code: '222', label: '2x2' },
  { code: '444', label: '4x4' },
  { code: '555', label: '5x5' },
  { code: '666', label: '6x6' },
  { code: '777', label: '7x7' },
  { code: 'clock', label: 'Clock' },
  { code: 'minx', label: 'Megaminx' },
  { code: 'pyram', label: 'Pyraminx' },
  { code: 'skewb', label: 'Skewb' },
  { code: 'sq1', label: 'Square-1' },
];

export function getScrambleEventCode(eventCode) {
  return EVENTS.find((event) => event.code === eventCode)?.scrambleCode || eventCode;
}

export function getEventLabel(eventCode) {
  return EVENTS.find((event) => event.code === eventCode)?.label || eventCode;
}
