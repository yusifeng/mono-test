export const utils = {
  add: (a: number, b: number) => a + b,
  subtract: (a: number, b: number) => a - b,
  multiply: (a: number, b: number) => a * b,
  divide: (a: number, b: number) => a / b,
  getCurrentVersion: () => {
    return '1.0.0'
  },
  updateVersions: (version: string) => {
    return '1.0.0'
  },
  ask: (question: string) => {
    return '1.0.0'
  },
  incVersion: (current: string, type: 'patch' | 'minor' | 'major') => {
    return '1.0.0'
  },
  help: () => {
    return '1.0.0'
  }
}
