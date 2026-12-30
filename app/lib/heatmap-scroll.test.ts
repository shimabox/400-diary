import { describe, expect, test } from 'vitest'
import { computeInitialScrollLeft, decideScrollTarget } from './heatmap-scroll'

describe('decideScrollTarget', () => {
  test('現在年は currentMonth を返す', () => {
    expect(decideScrollTarget(2026, 2026)).toBe('currentMonth')
  })

  test('過去年は rightEdge を返す', () => {
    expect(decideScrollTarget(2025, 2026)).toBe('rightEdge')
  })

  test('未来年は leftEdge を返す', () => {
    expect(decideScrollTarget(2027, 2026)).toBe('leftEdge')
  })
})

describe('computeInitialScrollLeft', () => {
  // 2026年の各月の開始列
  const monthStartCols = [0, 5, 9, 13, 17, 22, 26, 30, 35, 39, 44, 48]
  const scrollWidth = 788
  const clientWidth = 360

  test('leftEdge は scrollWidth に関わらず 0 を返す', () => {
    expect(
      computeInitialScrollLeft({
        target: 'leftEdge',
        currentMonth: 6,
        monthStartCols,
        scrollWidth,
        clientWidth,
      }),
    ).toBe(0)
  })

  test('rightEdge は scrollWidth をそのまま返す(ブラウザがクランプする)', () => {
    expect(
      computeInitialScrollLeft({
        target: 'rightEdge',
        currentMonth: 0,
        monthStartCols,
        scrollWidth,
        clientWidth,
      }),
    ).toBe(788)
  })

  test.each([
    { name: '1月は式が負になるので左端', currentMonth: 0, expected: 0 },
    { name: '7月は8月の開始列から3列分まで', currentMonth: 6, expected: 108 },
    { name: '10月は11月の開始列から3列分まで', currentMonth: 9, expected: 304 },
    { name: '12月は翌月が無いので右端', currentMonth: 11, expected: 788 },
  ])('currentMonth: $name ($expected)', ({ currentMonth, expected }) => {
    expect(
      computeInitialScrollLeft({
        target: 'currentMonth',
        currentMonth,
        monthStartCols,
        scrollWidth,
        clientWidth,
      }),
    ).toBe(expected)
  })

  test('currentMonth は表示幅が狭いほど右へ送る', () => {
    expect(
      computeInitialScrollLeft({
        target: 'currentMonth',
        currentMonth: 6,
        monthStartCols,
        scrollWidth,
        clientWidth: 327,
      }),
    ).toBe(141)
  })

  test('columnPitchPx の上書きが計算に反映される', () => {
    expect(
      computeInitialScrollLeft({
        target: 'currentMonth',
        currentMonth: 6,
        monthStartCols,
        scrollWidth,
        clientWidth: 300,
        columnPitchPx: 10,
      }),
    ).toBe(8 + 30 * 10 + 40 - 300)
  })
})
