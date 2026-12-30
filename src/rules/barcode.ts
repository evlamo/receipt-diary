import type { Day } from './day.ts'

/** Code 39: 1 is a bar, 0 is a space, twelve units to a character. */
const CODE: Record<string, string> = {
  0: '101001101101', 1: '110100101011', 2: '101100101011', 3: '110110010101', 4: '101001101011',
  5: '110100110101', 6: '101100110101', 7: '101001011011', 8: '110100101101', 9: '101100101101', '*': '100101101101',
}

/** The date as bars, between the start and stop signs. It holds nothing else, so the picture gives nothing away here. */
export const bars = (day: Day): string => [...`*${day.replaceAll('-', '')}*`].map((c) => CODE[c]).join('0')
