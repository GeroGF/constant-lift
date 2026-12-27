// La imagen para compartir se dibuja en el navegador: no se sube a ningún sitio.
import { catImage, coatImage, type Pose } from "@/lib/pose";
import type { Coat, Look } from "@/lib/band";
import type { Rarity } from "@/lib/nickname";

// El tamaño de una historia de Instagram o un estado de WhatsApp.
const W = 1080;
const H = 1920;
const INK = "#0b0d18";
/** La placa cambia con la rareza del mote. Los mismos colores que en globals.css. */
const PLATE: Record<Rarity, [string, string, string]> = {
  common: ["#b4bccb", "#e6eaf2", "#a9b2c3"],
  uncommon: ["#5fce78", "#c9f7cf", "#4dbb68"],
  rare: ["#5aa2ff", "#cfe5ff", "#4a90f0"],
  epic: ["#b07bff", "#ead9ff", "#9f66f5"],
  legendary: ["#f5b942", "#ffe9ae", "#eba93a"],
};
/** La luz de detrás del gato: el color de su cinta. */
const GLOW: Record<Look, string> = { sunrise: "#ff7a4d", white: "#6fa8ee", yellow: "#d9a520", orange: "#e0692a", green: "#2f9e5c", blue: "#3b6fe0", brown: "#a0613a", black: "#6a6f9c", gold: "#e59a16" };
/** Una hoguera de cinco lenguas, con la base en y = 1500. */
const FIRE = "M120 1500C10 1420-5 1270 75 1130C85 1210 110 1250 150 1268C105 1110 130 950 236 800C232 900 255 955 300 985C296 850 380 730 520 620C508 730 560 790 620 850C645 880 662 920 666 962C735 920 795 840 806 720C890 850 935 1030 905 1190C945 1155 966 1110 970 1040C1065 1200 1080 1400 960 1500Z";

async function load(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

type C = CanvasRenderingContext2D;

/** Texto con contorno gordo, como el del logotipo. Encoge si no cabe. */
function big(c: C, text: string, y: number, size: number, fill: string | CanvasGradient, room = 960) {
  c.font = `${size}px "Lilita One"`;
  const fit = Math.min(1, room / c.measureText(text).width);
  c.font = `${size * fit}px "Lilita One"`;
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = size * fit * 0.17;
  c.strokeText(text, W / 2, y + size * 0.035);
  c.fillStyle = fill;
  c.fillText(text, W / 2, y);
}

function shape(c: C, path: Path2D, fill: string | CanvasGradient, line = 8) {
  c.fillStyle = fill;
  c.fill(path);
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = line;
  c.stroke(path);
}

function vertical(c: C, from: number, to: number, ...stops: string[]) {
  const g = c.createLinearGradient(0, from, 0, to);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

export type Card = { look: Look; coat?: Coat; pose?: Pose; weeks: string; label: string; name: string; nick: string; rarity?: Rarity };

export async function drawCard({ look, coat = "gray", pose = "press", weeks, label, name, nick, rarity = "legendary" }: Card): Promise<Blob> {
  const fur = coatImage(pose, coat);
  const [cat, wordmark, layer] = await Promise.all([
    load(catImage(pose, look)),
    load("/wordmark.png"),
    fur ? load(fur) : null,
    document.fonts.load('100px "Lilita One"'),
    document.fonts.load('600 40px "Rubik Variable"'),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const cx = W / 2;
  const cy = 1060;

  // Un foco del color de la cinta y rayos que salen de detrás del gato.
  const light = c.createRadialGradient(cx, cy, 80, cx, cy, 1150);
  light.addColorStop(0, GLOW[look]);
  light.addColorStop(0.5, `color-mix(in oklab, ${GLOW[look]} 72%, #12173a)`);
  light.addColorStop(1, `color-mix(in oklab, ${GLOW[look]} 28%, #0f1330)`);
  c.fillStyle = light;
  c.fillRect(0, 0, W, H);
  const ray = c.createRadialGradient(cx, cy, 200, cx, cy, 1200);
  ray.addColorStop(0, "rgb(255 255 255 / 0.3)");
  ray.addColorStop(1, "rgb(255 255 255 / 0.06)");
  c.fillStyle = ray;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + 0.1;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * 1600, cy + Math.sin(a) * 1600);
    c.lineTo(cx + Math.cos(a + 0.19) * 1600, cy + Math.sin(a + 0.19) * 1600);
    c.fill();
  }

  // El fuego: el mismo dibujo tres veces, cada vez más pequeño y más claro.
  const outer = new Path2D(FIRE);
  shape(c, outer, vertical(c, 640, 1500, "#ff9a24", "#fb6a1c", "#df3a1e"), 14);
  for (const [k, from, to] of [[0.8, "#ffc23a", "#ff8a1f"], [0.58, "#fff0a0", "#ffc736"]] as const) {
    const inner = new Path2D();
    inner.addPath(outer, new DOMMatrix([k, 0, 0, k, cx * (1 - k), 1500 * (1 - k)]));
    c.fillStyle = vertical(c, 1500 - 860 * k, 1500, from, to);
    c.fill(inner);
  }

  // Chispas, siempre en el mismo sitio.
  for (let i = 0; i < 46; i++) {
    const x = (i * 397 + 60) % W;
    const y = 250 + ((i * 613) % 1180);
    const r = 4 + ((i * 7) % 9);
    if (Math.abs(x - cx) < 330 && y < 780) continue;
    c.fillStyle = i % 3 ? "#ffd34f" : "#ff8a1f";
    c.beginPath();
    c.moveTo(x, y - r * 1.7);
    c.quadraticCurveTo(x + r * 0.3, y - r * 0.3, x + r * 1.2, y);
    c.quadraticCurveTo(x + r * 0.3, y + r * 0.3, x, y + r * 1.7);
    c.quadraticCurveTo(x - r * 0.3, y + r * 0.3, x - r * 1.2, y);
    c.quadraticCurveTo(x - r * 0.3, y - r * 0.3, x, y - r * 1.7);
    c.fill();
  }

  c.drawImage(wordmark, cx - 300, 120, 600, 104);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  big(c, weeks, 600, 420, vertical(c, 300, 600, "#fff6c9", "#ffd34f", "#ff9f1f"));
  big(c, label, 712, 84, "#ffffff");

  // El gato, encima de su propio trofeo.
  const base = new Path2D("M250 1494h580l34 66h-648z");
  const block = new Path2D("M176 1556h728q22 0 26 22l30 206q4 26-22 26H142q-26 0-22-26l30-206q4-22 26-22Z");
  shape(c, block, vertical(c, 1556, 1810, "#3a3c4e", "#1d1f2b"), 12);
  shape(c, base, vertical(c, 1494, 1560, "#565a72", "#33364a"), 12);
  c.fillStyle = "rgb(0 0 0 / 0.35)";
  c.beginPath();
  c.ellipse(cx, 1502, 260, 16, 0, 0, Math.PI * 2);
  c.fill();
  c.drawImage(cat, cx - 412, 768, 824, 743);
  if (layer) c.drawImage(layer, cx - 412, 768, 824, 743);

  // La placa dorada, con su mote y su nombre grabados.
  const brass = c.createLinearGradient(200, 1582, 880, 1784);
  PLATE[rarity].forEach((color, i) => brass.addColorStop([0, 0.45, 1][i], color));
  const plate = new Path2D();
  plate.roundRect(198, 1582, 684, 204, 18);
  shape(c, plate, brass, 8);
  c.fillStyle = "rgb(27 20 40 / 0.6)";
  for (const x of [222, 858]) {
    c.beginPath();
    c.arc(x, 1684, 7, 0, Math.PI * 2);
    c.fill();
  }
  const lines = [nick || "Constant Lift", name].filter(Boolean);
  let y = lines.length === 2 ? 1672 : 1704;
  c.fillStyle = "#1d1730";
  lines.forEach((text, i) => {
    const size = i === 0 ? 66 : 54;
    c.font = `${size}px "Lilita One"`;
    // Los motes largos encogen en vez de aplastarse.
    c.font = `${size * Math.min(1, 590 / c.measureText(text).width)}px "Lilita One"`;
    c.fillText(text, cx, y);
    y += 70;
  });
  c.textAlign = "center";
  c.fillStyle = "#ffffff";
  c.font = '600 36px "Rubik Variable"';
  c.fillText(`Don't drop it. ${location.host}`, cx, 1872);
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
