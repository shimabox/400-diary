# Calendar & Heatmap

## Overview

GitHub 風のヒートマップと月間カレンダーの2つのビューで日記の執筆状況を可視化する。セルの色は mood（気分）に連動。

## 1日1件の表示

下書きを含め、日記は対象日ごとに1件。DB の日付ユニーク制約を前提に、`Map<date, entry>` で1日と1件の日記を対応させる。制約と既存データの移行は [Database & Publishing](./database.md#日付ごとの制限) を参照。

- 1日のセルは1つの気分を表示する。認証済みでは編集中の気分、未認証では公開スナップショットの気分を使う。
- 日記のある日を押すと、本人は編集画面、訪問者は公開詳細へ直接進む。日付内の一覧や件数表示は設けない。
- 日記のない日や、訪問者から見た未公開の日はリンクにしない。
- 「日記を書く」から `/new` を開くと、常に新規作成画面を表示する。今日の日記があれば、日付の初期値を次に日記のない日にし、今日の日記の編集リンクを添える。

## 2つのビュー

```mermaid
stateDiagram-v2
    [*] --> HeatmapView: / にアクセス
    HeatmapView --> MonthView: 月ラベルをクリック
    MonthView --> HeatmapView: 年間に戻る
    MonthView --> MonthView: 前月 / 次月
    HeatmapView --> HeatmapView: 前年 / 翌年 (リンク遷移)
```

## ヒートマップビュー

### 構造

```
  1月    2月    3月    ...                    12月
┌──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬─────────────────┐
│  │  │  │  │  │  │  │  │  │  │ ...             │ 日
│  │  │  │  │  │  │  │  │  │  │                 │ 月
│  │  │  │  │  │  │  │  │  │  │                 │ 火
│  │  │  │  │  │  │  │  │  │  │                 │ 水
│  │  │  │  │  │  │  │  │  │  │                 │ 木
│  │  │  │  │  │  │  │  │  │  │                 │ 金
│  │  │  │  │  │  │  │  │  │  │                 │ 土
└──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴─────────────────┘
← 横スクロール可能 (初期スクロール位置は表示年で決まる)
```

### CSS Grid レイアウト

```
gridTemplateRows: auto repeat(7, 12px)      ← 月ラベル行 + 7曜日行
gridTemplateColumns: repeat(52~53, 12px) 30px ← 週数 + 曜日ラベル列
gap: 2px
```

- セルサイズ: 12px × 12px
- 各セルは `gridRow` と `gridColumn` で明示的に配置
- 年の初日の曜日(`startDow`)でオフセットを計算

### セル配置アルゴリズム

```mermaid
flowchart TD
    A["年の全日を列挙 (1/1 ~ 12/31)"] --> B[各日に対してループ]
    B --> C["pos = startDow + dayIndex"]
    C --> D["col = floor(pos / 7) + 1"]
    C --> E["row = (pos % 7) + 2"]
    D & E --> F{entryMap に該当日あり?}
    F -->|Yes| G["getCellColor(entry)"]
    F -->|No| H["#ebedf0 (灰色)"]
    G --> I{mood あり?}
    I -->|Yes| J[mood の色]
    I -->|No| K["#bdbdbd (mood 未選択の灰色)"]
```

## 月間カレンダービュー

```
        4月
日 月 火 水 木 金 土
         1  2  3  4
 5  6  7  8  9 10 11
12 13 14 15 16 17 18
19 20 21 22 23 24 25
26 27 28 29 30
```

- `gridTemplateColumns: repeat(7, 1fr)` の標準グリッド
- `firstDow` で月初の空白セルを挿入
- 日記のある日はリンクになる。mood がある日は mood 色、mood 未選択の日は `#bdbdbd`、日記のない日は `#ebedf0`

## Mood（気分）システム

```mermaid
graph LR
    subgraph Moods
        H["😊 嬉しい<br/>#FFD700"]
        C["😌 穏やか<br/>#87CEEB"]
        S["😢 悲しい<br/>#6495ED"]
        A["😠 怒り<br/>#FF6347"]
        X["😟 不安<br/>#DDA0DD"]
        F["😆 楽しい<br/>#c6e48b"]
    end

    style H fill:#FFD700,color:#000
    style C fill:#87CEEB,color:#000
    style S fill:#6495ED,color:#fff
    style A fill:#FF6347,color:#fff
    style X fill:#DDA0DD,color:#000
    style F fill:#c6e48b,color:#000
```

| キー | ラベル | 絵文字 | 色 |
|------|--------|--------|------|
| `happy` | 嬉しい | 😊 | `#FFD700` (Gold) |
| `calm` | 穏やか | 😌 | `#87CEEB` (Sky Blue) |
| `sad` | 悲しい | 😢 | `#6495ED` (Cornflower Blue) |
| `angry` | 怒り | 😠 | `#FF6347` (Tomato) |
| `anxious` | 不安 | 😟 | `#DDA0DD` (Plum) |
| `fun` | 楽しい | 😆 | `#c6e48b` (Light Green) |

- エディタで6つの絵文字ボタンから選択（トグル式）
- 未選択なら `null`（カレンダーでは `#bdbdbd`）

## データフロー

```mermaid
flowchart TD
    A["/?year=2026"] --> B{認証済み?}
    B -->|Yes| C[listDiaryCalendarEntries]
    B -->|No| D[listPublishedCalendarEntries]
    C --> E["全日記の id, diary_date, mood"]
    D --> F["公開済みのみ (snapshot の mood)"]
    E & F --> G["entryMap = Map<date, entry>"]
    G --> H[CalendarView コンポーネント]
```

### 認証別のデータ

| 認証状態 | 関数 | データソース | 表示対象 |
|---------|------|------------|---------|
| 認証済み | `listDiaryCalendarEntries` | `diaries` テーブル | 下書き含む全日記 |
| 未認証 | `listPublishedCalendarEntries` | `diaries JOIN diary_snapshots` | 公開済みのみ |

## リンク先

| 認証状態 | クリック先 |
|---------|-----------|
| 認証済み | `/edit/{id}` |
| 未認証 | `/d/{id}` |

## 年ナビゲーション

- `minYear` / `maxYear` は全日記の `diary_date` から算出
- 範囲外の年はボタンを非表示
- URL パラメータ `?year=YYYY` で年を指定

## レスポンシブ対応

- ヒートマップは横スクロール可能（`overflowX: auto`）
- `hide-scrollbar` クラスでスクロールバーを非表示
- PC（横スクロール余地が無い幅）ではヒートマップ全体がそのまま見えるため、初期スクロール処理は何もしない
- モバイル（横スクロール余地がある幅）では表示中の year に応じて初期スクロール位置を決める
  - 現在年: 現在月が画面の右端に来る位置。ここ数か月に書いた日記が最初から見えるようにする
    - 1〜11月: 翌月の開始列から3列分まで見せる（`max(0, 8 + 14 * monthStartCols[currentMonth + 1] + 40 - clientWidth)`px。`currentMonth` は 0 始まり）。8 は左余白、14 は列の送り、40 は3列分の幅。現在月の全日と翌月のラベルが欠けずに見え、右に続きがあることも伝わる
    - 式が 0 以下になる年の初めは左端（1月から）
    - 12月: 右端（`scrollLeft = scrollWidth`）
  - 過去年: 右端（12月、`scrollLeft = scrollWidth`）
  - 未来年: 左端（1月、`scrollLeft = 0`）
- 現在年・現在月は `toLocalDateString()`（JST）で判定
- スクロール位置決定ロジックは純粋関数として `app/lib/heatmap-scroll.ts` に切り出してテスト
- 初期 scrollLeft はヒートマップ scroll コンテナの直下に置いたインライン `<script>` でハイドレーション前に確定させ、左端からのジャンプを抑える。同じ計算は Island の `useEffect` でも行い、年ナビゲーション後の再調整やインラインスクリプト失敗時のフェイルセーフとする
- インラインスクリプトの計算式は TS 側の純粋関数 `computeInitialScrollLeft` と同じ内容にする。`heatmap-scroll-inline.test.ts` が、配信するスクリプトの文字列そのものを偽の `document` と固定した時計で実行し、書き込まれた `scrollLeft` と `decideScrollTarget` + `computeInitialScrollLeft` の結果の一致を assert してズレを検知する

## 関連ファイル

| ファイル | 役割 |
|---------|------|
| `app/islands/calendar-view.tsx` | CalendarView, HeatmapView, MonthView コンポーネント |
| `app/lib/heatmap-scroll.ts` | ヒートマップ初期スクロール位置を決める純粋関数 |
| `app/lib/mood.ts` | Mood 定義 (`MOODS`, `getMoodByKey`) |
| `app/lib/db.ts` | `listDiaryCalendarEntries`, `listPublishedCalendarEntries` |
| `app/routes/index.tsx` | カレンダーデータの取得とレンダリング |
| `app/islands/vertical-editor.tsx` | Mood 選択 UI |
