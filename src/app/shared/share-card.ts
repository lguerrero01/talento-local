import { AtsResult } from '../core/models';
import { TONE_LABEL, scoreTone } from './ui';

/** Colores claros sobre el fondo oscuro de la tarjeta, por tono de puntaje. */
const RING = { good: '#4ade80', mid: '#fbbf24', low: '#fb7185', '': '#e2e8f0' };
const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';

/**
 * Imagen 1080×1920 (formato de estado de WhatsApp / historia de Instagram) con el puntaje ATS.
 * Solo muestra puntaje y área: nunca datos del CV.
 */
export async function scoreCard(r: AtsResult, site: string): Promise<Blob> {
  await document.fonts.load(`800 100px ${FONT}`).catch(() => {});
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const g = c.getContext('2d')!;

  const bg = g.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#075985');
  bg.addColorStop(0.55, '#0369a1');
  bg.addColorStop(1, '#047857');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = 'rgb(255 255 255 / .06)';
  for (const [x, y, rad] of [[980, 160, 420], [120, 1800, 340]]) {
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }

  const text = (s: string, y: number, size: number, weight: number, color = '#fff') => {
    g.font = `${weight} ${size}px ${FONT}`;
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(s, 540, y);
  };

  text('Talento Local', 230, 64, 800);
  text('Mi CV en el auditor ATS', 470, 56, 600, '#dbeafe');

  const tone = scoreTone(r.total, r.max);
  g.lineCap = 'round';
  g.lineWidth = 48;
  g.strokeStyle = 'rgb(255 255 255 / .18)';
  g.beginPath();
  g.arc(540, 880, 270, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = RING[tone];
  g.beginPath();
  g.arc(540, 880, 270, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * r.total) / r.max);
  g.stroke();
  text(String(r.total), 930, 230, 800);
  text(`de ${r.max} puntos`, 1010, 52, 600, '#dbeafe');

  if (TONE_LABEL[tone]) text(TONE_LABEL[tone], 1300, 64, 800, RING[tone]);
  text(r.area, 1385, 48, 600, '#dbeafe');

  text('¿Y el tuyo? Mídelo gratis en', 1660, 50, 600, '#dbeafe');
  text(`${site}/ats`, 1745, 60, 800);

  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('canvas'))), 'image/jpeg', 0.9));
}
