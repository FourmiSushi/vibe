# MIDI Visualizer

MIDI 入力をリアルタイムでビジュアライズする Web アプリです。

## 機能

- 画面上部または右側にピアノ鍵盤を配置
- 押下中の鍵盤をハイライト表示
- ノーツが鍵盤からプレイフィールドを横断（音ゲー風スクロール）
- BPM とスクロール拍数で移動速度を調整
- オブジェクトプールによる長時間動作（メモリ増加を抑制）
- `IRenderer` インターフェースで将来のシェーダー描画へ差し替え可能

## 必要条件

- [Node.js](https://nodejs.org/) 18+
- MIDI 入力: **Chrome** または **Edge**（Web MIDI API）
- キーボードデモ: `A S D F G H J K` など（MIDI 未接続でも試せます）

## 起動

```bash
cd app
npm install
npm run dev
```

ブラウザで `http://localhost:5173` が開きます。「MIDI 接続」でデバイスを選んでください。

## ビルド

```bash
cd app
npm run build
npm run preview
```

## アーキテクチャ

```
app/src/
  core/           # MIDI・タイミング・ノートプール（描画非依存）
  render/         # レイアウト計算・Canvas 描画（IRenderer）
  ui/             # DOM コントロール
  VisualizerApp.ts  # オーケストレーション
  main.ts         # エントリポイント
```

- **EventBus**: 層間の疎結合
- **NotePool**: 固定サイズプール（最大 512 ノーツ、枯渇時は最古を再利用）
- **ActiveKeyTracker**: `Uint16Array(128)` で押下状態を追跡（GC なし）
- **TimingEngine**: `pixels/sec = (travelDistance / scrollBeats) * (bpm / 60)`

## 将来の拡張

`CanvasRenderer` を `WebGLRenderer` に差し替え、フラグメントシェーダーでノーツ表現をカスタマイズできます。`Simulation` と `MidiInput` はそのまま再利用可能です。
