import * as THREE from "three";
import type { Offer } from "@/lib/offers";

export function canvasTexture(
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Årringer i treverk: mange tynne, bølgete streker. */
export function wood(base: string, dark: string, repeat: [number, number]): THREE.CanvasTexture {
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = dark;
    for (let i = 0; i < 340; i++) {
      const y = r() * h;
      g.globalAlpha = 0.03 + r() * 0.12;
      g.lineWidth = 0.6 + r() * 2.6;
      g.beginPath();
      g.moveTo(0, y);
      const amp = 3 + r() * 4;
      for (let x = 0; x <= w; x += 64)
        g.lineTo(x, y + Math.sin((x / w) * 6.283 * (1 + (i % 2)) + i) * amp);
      g.stroke();
    }
    g.globalAlpha = 0.35;
    g.fillStyle = dark;
    for (let y = 0; y < h; y += 256) g.fillRect(0, y, w, 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  return t;
}

/** Plata: riller, to lysstriper så man ser at den går rundt, og etikett. */
export function record(font: string): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    const c = 256;
    g.fillStyle = "#0b0c0e";
    g.beginPath();
    g.arc(c, c, 254, 0, 7);
    g.fill();
    for (let r = 108; r < 250; r += 3) {
      g.strokeStyle = r % 27 === 0 ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.06)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(c, c, r, 0, 7);
      g.stroke();
    }
    for (const a of [0.4, 0.4 + Math.PI]) {
      const shine = g.createConicGradient(a - 0.4, c, c);
      shine.addColorStop(0, "rgba(255,255,255,0)");
      shine.addColorStop(0.06, "rgba(255,255,255,.2)");
      shine.addColorStop(0.12, "rgba(255,255,255,0)");
      g.fillStyle = shine;
      g.beginPath();
      g.arc(c, c, 250, 0, 7);
      g.fill();
    }
    g.fillStyle = "#d9ff63";
    g.beginPath();
    g.arc(c, c, 92, 0, 7);
    g.fill();
    g.fillStyle = "#0c0e11";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 62px ${font}`;
    g.fillText("EG", c, c - 34);
    g.font = `800 17px ${font}`;
    g.fillText("33⅓", c, c + 46);
    g.beginPath();
    g.arc(c, c, 7, 0, 7);
    g.fill();
  });
}

export function clockFace(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    g.fillStyle = "#f4f1e8";
    g.fillRect(0, 0, 512, 512);
    g.translate(256, 256);
    g.fillStyle = "#0c0e11";
    for (let i = 0; i < 60; i++) {
      const big = i % 5 === 0;
      g.fillRect(big ? -6 : -2, -238, big ? 12 : 4, big ? 44 : 18);
      g.rotate(Math.PI / 30);
    }
  });
}

/* ---------- Skjermen på pulten ---------- */

const SW = 1024;
const SH = 640;

/**
 * Skjermspareren: ukas tilbud i rader som driver hver sin vei, eller en logo som
 * spretter rundt når tilbudene ikke kunne hentes. Hver flis tegnes én gang; per
 * bilde flyttes bare ferdige fliser.
 */
export class ScreenSaver {
  readonly texture: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D | null;
  private tiles: HTMLCanvasElement[] = [];
  private x = 220;
  private y = 160;
  private dx = 92;
  private dy = 71;
  private hue = 0;
  private t = 0;

  constructor(
    offers: Offer[],
    private display: string,
    private mono: string
  ) {
    const c = document.createElement("canvas");
    c.width = SW;
    c.height = SH;
    this.g = c.getContext("2d");
    this.texture = new THREE.CanvasTexture(c);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    if (offers.length >= 9) this.tiles = offers.slice(0, 18).map((o) => this.tile(o));
    this.draw(0);
  }

  private tile(o: Offer): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = 340;
    c.height = 150;
    const g = c.getContext("2d");
    if (!g) return c;
    const ore = o.price % 100;
    g.fillStyle = "#f4f1e8";
    g.beginPath();
    g.roundRect(0, 8, 134, 134, 14);
    g.fill();
    g.fillStyle = "rgba(244,241,232,.6)";
    g.font = `500 17px ${this.mono}`;
    g.fillText(o.store.toUpperCase().slice(0, 15), 152, 38);
    g.fillStyle = "#d9ff63";
    g.font = `800 62px ${this.display}`;
    const kr = String(Math.floor(o.price / 100));
    g.fillText(kr, 150, 110);
    const w = g.measureText(kr).width;
    g.font = `800 26px ${this.display}`;
    g.fillText(ore ? String(ore).padStart(2, "0") : "kr", 154 + w, 86);
    const img = new Image();
    img.onload = () => {
      g.save();
      g.beginPath();
      g.roundRect(0, 8, 134, 134, 14);
      g.clip();
      const s = Math.max(134 / img.width, 134 / img.height);
      g.drawImage(
        img,
        67 - (img.width * s) / 2,
        75 - (img.height * s) / 2,
        img.width * s,
        img.height * s
      );
      g.restore();
    };
    // Gjennom vår egen bildetjeneste: et bilde fra et annet opphav ville låst
    // lerretet, og da kan det ikke brukes som tekstur.
    img.src = `/_next/image?url=${encodeURIComponent(o.imageUrl)}&w=280&q=75`;
    return c;
  }

  draw(dt: number) {
    const g = this.g;
    if (!g) return;
    this.t += dt;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#0c0e11";
    g.fillRect(0, 0, SW, SH);
    if (this.tiles.length) {
      g.translate(SW / 2, SH / 2);
      g.rotate(-0.09);
      for (let r = 0; r < 5; r++) {
        const row = this.tiles.filter((_, i) => i % 3 === r % 3);
        const span = row.length * 360;
        const drift = this.t * 34 * (r % 2 ? -1 : 1) + r * 130;
        const off = ((drift % span) + span) % span;
        for (let x = -SW / 2 - 120 - off; x < SW / 2 + 120; x += span)
          row.forEach((tile, k) => {
            const tx = x + k * 360;
            if (tx > -SW / 2 - 460 && tx < SW / 2 + 120) g.drawImage(tile, tx, -420 + r * 168);
          });
      }
    } else {
      this.x += this.dx * dt;
      this.y += this.dy * dt;
      g.font = `800 120px ${this.display}`;
      const w = g.measureText("Tilbud").width;
      if (this.x < 20 || this.x + w > SW - 20) {
        this.dx *= -1;
        this.hue = (this.hue + 1) % 3;
        this.x = Math.max(20, Math.min(SW - 20 - w, this.x));
      }
      if (this.y < 100 || this.y > SH - 40) {
        this.dy *= -1;
        this.hue = (this.hue + 1) % 3;
        this.y = Math.max(100, Math.min(SH - 40, this.y));
      }
      g.fillStyle = ["#d9ff63", "#ff8f5a", "#4fc3c3"][this.hue];
      g.fillText("Tilbud", this.x, this.y);
    }
    this.texture.needsUpdate = true;
  }
}

/**
 * Hjemskjermen på mobilen, med ekte klokkeslett — den samme som HTML-en viser
 * når mobilen er løftet fram.
 */
export class HomeScreen {
  readonly texture: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D | null;
  private icons: [HTMLImageElement, string][];

  constructor(
    private display: string,
    private body: string,
    onLoad: () => void
  ) {
    const c = document.createElement("canvas");
    c.width = 620;
    c.height = 1314;
    this.g = c.getContext("2d");
    this.texture = new THREE.CanvasTexture(c);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.icons = (["vane", "slips"] as const).map((a) => {
      const img = new Image();
      img.onload = onLoad;
      img.src = `/img/pult/ikon-${a}.webp`;
      return [img, a === "vane" ? "Vane" : "Slipsgutta"];
    });
  }

  draw(time: string, date: string) {
    const g = this.g;
    if (!g) return;
    g.fillStyle = "#0f1318";
    g.fillRect(0, 0, 620, 1314);
    for (const [x, y, rx, ry, color] of [
      [620, 131, 558, 788, "#3d2a86"],
      [124, 1314, 744, 788, "#7d9c2a"],
    ] as const) {
      g.save();
      g.translate(x, y);
      g.scale(1, ry / rx);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, rx * 0.7);
      r.addColorStop(0, color);
      r.addColorStop(1, `${color}00`);
      g.fillStyle = r;
      g.fillRect(-1400, -2600, 2800, 5200);
      g.restore();
    }
    g.fillStyle = "#0a0b0d";
    g.beginPath();
    g.roundRect(218, 20, 184, 52, 40);
    g.fill();
    g.fillStyle = "#f4f1e8";
    g.textAlign = "center";
    g.font = `800 152px ${this.display}`;
    g.letterSpacing = "-9px";
    g.fillText(time, 306, 268);
    g.letterSpacing = "0px";
    g.globalAlpha = 0.8;
    g.font = `400 32px ${this.body}`;
    g.fillText(date, 310, 356);
    g.globalAlpha = 1;
    g.font = `600 28px ${this.body}`;
    this.icons.forEach(([img, name], i) => {
      const x = i ? 344 : 120;
      g.save();
      g.beginPath();
      g.roundRect(x, 988, 156, 156, 38);
      g.clip();
      if (img.complete && img.naturalWidth) g.drawImage(img, x, 988, 156, 156);
      g.restore();
      g.fillText(name, x + 78, 1190);
    });
    g.beginPath();
    g.roundRect(180, 1286, 260, 10, 5);
    g.fill();
    this.texture.needsUpdate = true;
  }
}
