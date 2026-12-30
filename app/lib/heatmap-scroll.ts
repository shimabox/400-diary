/** 列の送り。calendar-view.tsx のマスの幅 12px + gap 2px に対応する */
export const HEATMAP_COLUMN_PITCH_PX = 14
/** スクロール領域の左余白。calendar-view.tsx の padding '0 0.5rem' に対応する */
export const HEATMAP_PADDING_LEFT_PX = 8
/**
 * 翌月の開始列の左端から右に見せる幅。3列分のマス（12px × 3 + gap 2px × 2）。
 * 今月の最終日は翌月の開始列かその1つ左の列に入るので、今月の全日が見える。
 * 翌月のラベル（左の padding 6px + 文字幅 約22px）も欠けず、マスの境目で切れる。
 */
export const HEATMAP_NEXT_MONTH_PEEK_PX = 40

export type ScrollTarget = 'currentMonth' | 'rightEdge' | 'leftEdge'

export function decideScrollTarget(
  viewYear: number,
  currentYear: number,
): ScrollTarget {
  if (viewYear === currentYear) return 'currentMonth'
  if (viewYear < currentYear) return 'rightEdge'
  return 'leftEdge'
}

/**
 * ヒートマップの初期 scrollLeft を返す。上限を超える値はブラウザが丸める。
 * hydration 前に同じ計算をする heatmap-scroll-inline.ts のスクリプトと式を揃えること
 * （一致は heatmap-scroll-inline.test.ts が検証する）。
 */
export function computeInitialScrollLeft(params: {
  target: ScrollTarget
  /** 0 始まり（1月が 0） */
  currentMonth: number
  monthStartCols: number[]
  scrollWidth: number
  clientWidth: number
  columnPitchPx?: number
}): number {
  const {
    target,
    currentMonth,
    monthStartCols,
    scrollWidth,
    clientWidth,
    columnPitchPx = HEATMAP_COLUMN_PITCH_PX,
  } = params

  if (target === 'leftEdge') return 0
  if (target === 'rightEdge') return scrollWidth

  // 今月が画面の右端に来るようにする。12月は翌月が無いので右端まで送る
  const nextMonthCol: number | undefined = monthStartCols[currentMonth + 1]
  if (nextMonthCol === undefined) return scrollWidth
  return Math.max(
    0,
    HEATMAP_PADDING_LEFT_PX +
      nextMonthCol * columnPitchPx +
      HEATMAP_NEXT_MONTH_PEEK_PX -
      clientWidth,
  )
}
