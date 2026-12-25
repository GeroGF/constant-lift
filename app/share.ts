// La imagen para compartir se dibuja en el navegador: no se sube a ningún sitio.
import type { Look } from "@/lib/band";

const W = 1080;
const H = 1350;
const INK = "#1f2f5c";
const COLORS: Record<Look, string> = { sunrise: "#fa8014", white: "#ffffff", yellow: "#ffdf4d", orange: "#f9913a", green: "#4fbc6a", blue: "#4d83f3", brown: "#955f3a", black: "#3b3d50", gold: "#f0a51f" };

async function load(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.stroke();
}

export type Card = { look: Look; band: string; weeks: string; label: string };

export async function drawCard({ look, band, weeks, label }: Card): Promise<Blob> {
  const display = '"Lilita One"';
  const body = '"Rubik Variable"';
  const [cat, clouds, wordmark] = await Promise.all([
    load(look === "white" ? "/mascot.webp" : `/bands/${look}.webp`),
    load("/clouds.svg"),
    load("/wordmark.png"),
    document.fonts.load(`100px ${display}`),
    document.fonts.load(`600 40px ${body}`),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;

  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#a9cff6");
  sky.addColorStop(1, "#dcebfc");
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.8;
  c.drawImage(clouds, (W - H * 1.6) / 2, 0, H * 1.6, H);
  c.globalAlpha = 1;

  c.drawImage(wordmark, 180, 64, 720, 125);
  c.fillStyle = "rgb(31 47 92 / 0.22)";
  c.beginPath();
  c.ellipse(550, 958, 330, 34, 0, 0, Math.PI * 2);
  c.fill();
  c.drawImage(cat, 110, 200, 860, 776);

  box(c, 70, 1000, W - 140, 236, 48, "#ffffff");
  c.save();
  c.translate(112, 1016);
  c.scale(3.6, 3.6);
  for (const [path, fill] of [["M25 3c2 8 15 14 15 30a16 16 0 0 1-32 1c0-7 4-11 6-16 1 4 3 6 5 7 1-8 0-15 6-22Z", "#ff8a1f"], ["M24.5 28c1 5 7 7 7 14a7.5 7.5 0 0 1-15 0c0-6 6-8 8-14Z", "#ffd84a"]] as const) {
    const p = new Path2D(path);
    c.fillStyle = fill;
    c.fill(p);
    if (fill === "#ff8a1f") {
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke(p);
    }
  }
  c.restore();

  c.fillStyle = INK;
  c.textBaseline = "alphabetic";
  c.font = `170px ${display}`;
  c.fillText(weeks, 300, 1180);
  const x = 300 + c.measureText(weeks).width + 36;
  const room = W - 110 - x;
  c.font = `600 48px ${body}`;
  c.fillText(label, x, 1112, room);
  box(c, x + 3, 1142, 84, 34, 17, COLORS[look]);
  c.fillStyle = INK;
  c.font = `500 38px ${body}`;
  c.fillText(band, x + 108, 1173, room - 108);

  c.textAlign = "center";
  c.font = `500 34px ${body}`;
  c.fillText(`Don't drop it. ${location.host}`, W / 2, 1300);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("sin imagen"))), "image/png"));
}

/** Abre el menú de compartir del móvil o, si no hay, descarga la imagen. */
export async function shareCard(card: Card): Promise<"shared" | "saved" | "cancelled"> {
  const file = new File([await drawCard(card)], "constant-lift.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      if ((error as Error).name === "AbortError") return "cancelled";
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return "saved";
}
