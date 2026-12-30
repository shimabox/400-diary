import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { computeInitialScrollLeft, decideScrollTarget } from './heatmap-scroll'
import {
  HEATMAP_SCROLL_INLINE_SCRIPT,
  HEATMAP_SCROLL_INLINE_SCRIPT_HASH,
} from './heatmap-scroll-inline'

describe('HEATMAP_SCROLL_INLINE_SCRIPT_HASH', () => {
  test('スクリプト本体の SHA-256 とハッシュ定数が一致する', async () => {
    // スクリプトを変更したのにハッシュを更新し忘れると、本番では CSP に
    // ブロックされて静かに壊れる。ここで再計算して不一致を CI で検知する。
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(HEATMAP_SCROLL_INLINE_SCRIPT),
    )
    const base64 = btoa(String.fromCharCode(...new Uint8Array(digest)))
    const expected = `'sha256-${base64}'`

    expect(HEATMAP_SCROLL_INLINE_SCRIPT_HASH).toBe(expected)
  })
})

describe('HEATMAP_SCROLL_INLINE_SCRIPT', () => {
  // 配信する文字列そのものを実行し、TS 側 (decideScrollTarget +
  // computeInitialScrollLeft) と計算結果がズレないことを担保する。
  const monthStartCols = [0, 5, 9, 13, 17, 22, 26, 30, 35, 39, 44, 48]

  type FakeScrollContainer = {
    scrollWidth: number
    clientWidth: number
    dataset: { year: string; monthStartCols: string }
    scrollLeft?: number
  }

  /** スクリプトを実行し、書き込まれた scrollLeft を返す（触れなければ undefined） */
  function runInlineScript(params: {
    year: number
    scrollWidth: number
    clientWidth: number
  }): number | undefined {
    const el: FakeScrollContainer = {
      scrollWidth: params.scrollWidth,
      clientWidth: params.clientWidth,
      dataset: {
        year: String(params.year),
        monthStartCols: monthStartCols.join(','),
      },
    }
    const fakeDocument = { currentScript: { previousElementSibling: el } }
    new Function('document', HEATMAP_SCROLL_INLINE_SCRIPT)(fakeDocument)
    return el.scrollLeft
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // 時刻は JST の月初 0 時。UTC では前月なので、JST で判定していることも確かめる
  test.each([
    { name: '今年・1月', year: 2026, currentMonth: 0 },
    { name: '今年・7月', year: 2026, currentMonth: 6 },
    { name: '今年・10月', year: 2026, currentMonth: 9 },
    { name: '今年・12月', year: 2026, currentMonth: 11 },
    { name: '過去年', year: 2025, currentMonth: 6 },
    { name: '未来年', year: 2027, currentMonth: 6 },
  ])('$name: TS 側の計算結果と一致する', ({ year, currentMonth }) => {
    const month = String(currentMonth + 1).padStart(2, '0')
    vi.setSystemTime(new Date(`2026-${month}-01T00:00:00+09:00`))
    const scrollWidth = 788
    const clientWidth = 360

    expect(runInlineScript({ year, scrollWidth, clientWidth })).toBe(
      computeInitialScrollLeft({
        target: decideScrollTarget(year, 2026),
        currentMonth,
        monthStartCols,
        scrollWidth,
        clientWidth,
      }),
    )
  })

  test('横スクロールが不要な幅では scrollLeft に触れない', () => {
    vi.setSystemTime(new Date('2026-07-01T00:00:00+09:00'))

    expect(
      runInlineScript({ year: 2026, scrollWidth: 788, clientWidth: 788 }),
    ).toBeUndefined()
  })
})
