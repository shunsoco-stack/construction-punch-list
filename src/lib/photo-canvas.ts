import { isPhoto } from "./photos";
import type { Photo, PhotoStage } from "./types";

function tileWall(context: CanvasRenderingContext2D, variant: number) {
  const palette = ["#d5d4c7", "#d7dedb", "#dac5aa", "#d2d9df", "#c9d0bb", "#e5d3b8"];
  context.fillStyle = palette[variant - 1] ?? palette[0];
  context.fillRect(0, 0, 480, 280);
  context.fillStyle = "#f7eedf";
  context.fillRect(34, 22, 410, 206);
  context.strokeStyle = "#aaa99c";
  context.lineWidth = 2;
  for (let x = 34; x <= 444; x += 82) {
    context.beginPath();
    context.moveTo(x, 22);
    context.lineTo(x, 228);
    context.stroke();
  }
  for (let y = 22; y <= 228; y += 51) {
    context.beginPath();
    context.moveTo(34, y);
    context.lineTo(444, y);
    context.stroke();
  }
  context.fillStyle = "#66726b";
  context.fillRect(34, 228, 410, 13);
}

function doorPanel(context: CanvasRenderingContext2D, variant: number) {
  context.fillStyle = "#d9d6c9";
  context.fillRect(0, 0, 480, 280);
  context.fillStyle = "#a3a494";
  context.fillRect(0, 230, 480, 50);
  const x = variant === 2 ? 103 : 189;
  context.fillStyle = "#53584c";
  context.fillRect(x, 26, 147, 212);
  context.fillStyle = variant === 2 ? "#c19b72" : "#809c93";
  context.fillRect(x + 8, 32, 130, 202);
  context.fillStyle = "#dce0dc";
  context.fillRect(x + 104, 131, 26, 5);
  context.fillStyle = "#393b35";
  context.fillRect(x + 109, 143, 4, 6);
}

export function drawSample(canvas: HTMLCanvasElement, variant: number, stage: PhotoStage): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  if (variant === 2 || variant === 5) doorPanel(context, variant);
  else tileWall(context, variant);

  const highlightX = variant === 2 ? 238 : 275;
  const highlightY = variant === 5 ? 233 : 128;
  const fixed = stage === "after";
  if (!fixed) {
    context.strokeStyle = "#543b31";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(highlightX - 19, highlightY + 13);
    context.lineTo(highlightX - 6, highlightY + 5);
    context.lineTo(highlightX + 4, highlightY + 7);
    context.lineTo(highlightX + 16, highlightY - 7);
    context.lineTo(highlightX + 24, highlightY - 10);
    context.stroke();
  }
  context.strokeStyle = fixed ? "#276445" : "#ac4c31";
  context.lineWidth = 4;
  context.beginPath();
  context.arc(highlightX, highlightY, 33, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = "#18332ef2";
  context.fillRect(0, 247, 480, 33);
  context.font = "600 15px sans-serif";
  context.fillStyle = "#ffffff";
  context.fillText(fixed ? "サンプル画像  /  直し後" : "サンプル画像  /  発見時", 16, 270);
}

export async function prepareLocalPhoto(file: File): Promise<Photo> {
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024) {
    throw new Error("20 MB 以下の画像ファイルを選択してください。");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("画像を読み取れませんでした。JPEG、PNG、WebP などの画像を選んでください。");
  }

  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("端末で画像を作成できませんでした。");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.75, 0.55, 0.36, 0.22]) {
      const photo = { kind: "local", dataUrl: canvas.toDataURL("image/jpeg", quality) };
      if (isPhoto(photo)) return photo;
    }
    throw new Error("画像を保存できるサイズに縮小できませんでした。");
  } finally {
    bitmap.close();
  }
}
