import jsPDF from 'jspdf';
import type { Audiogram, AudiogramPoint } from '@/types';

// Color palette (matches prescriptionPdf.ts)
const COLORS = {
  primary: [30, 64, 175] as [number, number, number],
  primaryLight: [219, 234, 254] as [number, number, number],
  secondary: [15, 118, 110] as [number, number, number],
  dark: [15, 23, 42] as [number, number, number],
  text: [51, 65, 85] as [number, number, number],
  lightText: [100, 116, 139] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],
  bg: [248, 250, 252] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  red: [185, 28, 28] as [number, number, number],
  amber: [180, 83, 9] as [number, number, number],
  green: [21, 128, 61] as [number, number, number],
  purple: [109, 40, 217] as [number, number, number],
  blue: [59, 130, 246] as [number, number, number],
  indigo: [79, 70, 229] as [number, number, number],
  teal: [20, 184, 166] as [number, number, number],
};

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_LEFT = 20;
const MARGIN_RIGHT = 20;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

const FREQUENCIES = [250, 500, 1000, 2000, 4000, 8000];
const FREQ_LABELS = ['250', '500', '1k', '2k', '4k', '8k'];

export interface AudiogramPdfOptions {
  audiogram: Audiogram;
  logoUrl?: string;
  reviewerName?: string;
  clinicName?: string;
  clinicAddress?: string;
  clinicPhone?: string;
  clinicEmail?: string;
}

/**
 * Load an image URL as a base64 data URL for embedding in PDF
 */
async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } else {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  } catch {
    return null;
  }
}

function drawRoundedRect(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  style: 'S' | 'F' | 'FD' = 'S'
) {
  doc.roundedRect(x, y, w, h, r, r, style);
}

function checkPageBreak(doc: jsPDF, y: number, neededHeight: number): number {
  if (y + neededHeight > PAGE_HEIGHT - 30) {
    doc.addPage();
    return 20;
  }
  return y;
}

function getHearingLevel(avgDb: number): { label: string; color: [number, number, number]; bgColor: [number, number, number] } {
  if (avgDb <= 20) return { label: 'Normal Hearing', color: COLORS.green, bgColor: [220, 252, 231] };
  if (avgDb <= 40) return { label: 'Mild Hearing Loss', color: COLORS.amber, bgColor: [254, 243, 199] };
  if (avgDb <= 55) return { label: 'Moderate Hearing Loss', color: [234, 88, 12], bgColor: [255, 237, 213] };
  if (avgDb <= 70) return { label: 'Moderately Severe Loss', color: COLORS.red, bgColor: [254, 226, 226] };
  return { label: 'Severe Hearing Loss', color: [127, 29, 29], bgColor: [254, 202, 202] };
}

function getDbDescription(avgDb: number): string {
  if (avgDb <= 20) return 'Hearing thresholds are within normal limits. No significant hearing loss detected.';
  if (avgDb <= 40) return 'Mild difficulty hearing soft sounds. May struggle with faint speech or distant conversations.';
  if (avgDb <= 55) return 'Difficulty hearing normal conversational speech. Hearing aids may be recommended.';
  if (avgDb <= 70) return 'Significant difficulty with conversational speech. Hearing aids are strongly recommended.';
  return 'Severe difficulty hearing most sounds. Amplification or assistive devices are essential.';
}

/**
 * Draw the audiogram chart directly in the PDF
 */
function drawAudiogramChart(
  doc: jsPDF,
  rightEarData: AudiogramPoint[],
  leftEarData: AudiogramPoint[],
  x: number,
  y: number,
  width: number,
  height: number
): number {
  const chartX = x + 15;
  const chartY = y;
  const chartW = width - 20;
  const chartH = height - 15;

  const dbMin = 0;
  const dbMax = 90;
  const dbStep = 10;
  const dbLevels: number[] = [];
  for (let d = dbMin; d <= dbMax; d += dbStep) dbLevels.push(d);

  // Chart background
  doc.setFillColor(...COLORS.white);
  drawRoundedRect(doc, x, y - 5, width, height + 10, 3, 'F');
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, x, y - 5, width, height + 10, 3, 'S');

  // Normal hearing zone (0-20 dB)
  const normalTopY = chartY;
  const normalBottomY = chartY + (20 / dbMax) * chartH;
  doc.setFillColor(220, 252, 231); // Green-100
  doc.rect(chartX, normalTopY, chartW, normalBottomY - normalTopY, 'F');

  // Mild zone (20-40 dB)
  const mildBottomY = chartY + (40 / dbMax) * chartH;
  doc.setFillColor(254, 249, 195); // Yellow-100
  doc.rect(chartX, normalBottomY, chartW, mildBottomY - normalBottomY, 'F');

  // Grid lines - horizontal (dB levels)
  for (let i = 0; i < dbLevels.length; i++) {
    const lineY = chartY + (dbLevels[i] / dbMax) * chartH;
    doc.setDrawColor(220, 225, 235);
    doc.setLineWidth(0.15);
    doc.line(chartX, lineY, chartX + chartW, lineY);

    // dB labels
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.lightText);
    doc.text(`${dbLevels[i]}`, chartX - 2, lineY + 1.5, { align: 'right' });
  }

  // Grid lines - vertical (frequencies)
  const freqSpacing = chartW / (FREQUENCIES.length - 1);
  for (let i = 0; i < FREQUENCIES.length; i++) {
    const lineX = chartX + i * freqSpacing;
    doc.setDrawColor(220, 225, 235);
    doc.setLineWidth(0.15);
    doc.line(lineX, chartY, lineX, chartY + chartH);

    // Frequency labels
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.lightText);
    doc.text(FREQ_LABELS[i], lineX, chartY + chartH + 5, { align: 'center' });
  }

  // Axis labels
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...COLORS.text);
  doc.text('Frequency (Hz)', chartX + chartW / 2, chartY + chartH + 10, { align: 'center' });

  // dB label (rotated)
  doc.setFontSize(6.5);
  doc.text('dB HL', x + 2, chartY + chartH / 2, { angle: 90 });

  // Zone labels
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(5);
  doc.setTextColor(34, 197, 94); // Green-500
  doc.text('Normal', chartX + chartW - 1, normalTopY + 4, { align: 'right' });
  doc.setTextColor(234, 179, 8); // Yellow-500
  doc.text('Mild', chartX + chartW - 1, normalBottomY + 4, { align: 'right' });

  // Helper: get x,y position for a data point
  const getPointPos = (point: AudiogramPoint): { px: number; py: number } | null => {
    const freqIndex = FREQUENCIES.indexOf(point.frequency);
    if (freqIndex === -1) return null;
    const px = chartX + freqIndex * freqSpacing;
    const py = chartY + (Math.min(Math.max(point.decibel, dbMin), dbMax) / dbMax) * chartH;
    return { px, py };
  };

  // Draw RIGHT EAR line and circles (blue)
  if (rightEarData && rightEarData.length > 0) {
    // Sort by frequency
    const sorted = [...rightEarData].sort((a, b) => a.frequency - b.frequency);
    const points = sorted.map(p => getPointPos(p)).filter(Boolean) as { px: number; py: number }[];

    // Line
    if (points.length > 1) {
      doc.setDrawColor(59, 130, 246); // Blue-500
      doc.setLineWidth(0.8);
      for (let i = 0; i < points.length - 1; i++) {
        doc.line(points[i].px, points[i].py, points[i + 1].px, points[i + 1].py);
      }
    }

    // Circles (O symbol)
    for (const pt of points) {
      doc.setFillColor(59, 130, 246);
      doc.circle(pt.px, pt.py, 2, 'F');
      doc.setFillColor(...COLORS.white);
      doc.circle(pt.px, pt.py, 1, 'F');
      doc.setFillColor(59, 130, 246);
      doc.circle(pt.px, pt.py, 0.4, 'F');
    }
  }

  // Draw LEFT EAR line and X marks (purple/red)
  if (leftEarData && leftEarData.length > 0) {
    const sorted = [...leftEarData].sort((a, b) => a.frequency - b.frequency);
    const points = sorted.map(p => getPointPos(p)).filter(Boolean) as { px: number; py: number }[];

    // Line (dashed)
    if (points.length > 1) {
      doc.setDrawColor(147, 51, 234); // Purple-600
      doc.setLineWidth(0.8);
      doc.setLineDashPattern([1.5, 1], 0);
      for (let i = 0; i < points.length - 1; i++) {
        doc.line(points[i].px, points[i].py, points[i + 1].px, points[i + 1].py);
      }
      doc.setLineDashPattern([], 0);
    }

    // X marks
    const xSize = 1.8;
    doc.setDrawColor(147, 51, 234);
    doc.setLineWidth(0.7);
    for (const pt of points) {
      doc.line(pt.px - xSize, pt.py - xSize, pt.px + xSize, pt.py + xSize);
      doc.line(pt.px + xSize, pt.py - xSize, pt.px - xSize, pt.py + xSize);
    }
  }

  // Legend
  const legendY = chartY + chartH + 14;
  // Right ear legend
  doc.setFillColor(59, 130, 246);
  doc.circle(chartX + 10, legendY, 1.5, 'F');
  doc.setFillColor(...COLORS.white);
  doc.circle(chartX + 10, legendY, 0.7, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(...COLORS.text);
  doc.text('Right Ear (O)', chartX + 14, legendY + 1.5);

  // Left ear legend
  doc.setDrawColor(147, 51, 234);
  doc.setLineWidth(0.6);
  const lx = chartX + 48;
  doc.line(lx - 1.5, legendY - 1.5, lx + 1.5, legendY + 1.5);
  doc.line(lx + 1.5, legendY - 1.5, lx - 1.5, legendY + 1.5);
  doc.setTextColor(...COLORS.text);
  doc.text('Left Ear (X)', lx + 4, legendY + 1.5);

  // Normal range legend
  doc.setFillColor(220, 252, 231);
  doc.rect(chartX + 86, legendY - 1.5, 4, 3, 'F');
  doc.text('Normal Range (0-20 dB)', chartX + 92, legendY + 1.5);

  return y + height + 18;
}

/**
 * Generate a professional audiogram report PDF
 */
export async function generateAudiogramPdf(options: AudiogramPdfOptions): Promise<void> {
  const {
    audiogram,
    logoUrl,
    reviewerName,
    clinicName = 'ZAHDIP Hearing Clinic',
    clinicAddress = 'Lusaka, Zambia',
    clinicPhone = '+260 950 092 429',
    clinicEmail = 'info@zahdip.org',
  } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Try to load logo
  let logoData: string | null = null;
  if (logoUrl) {
    logoData = await loadImageAsBase64(logoUrl);
  }

  let y = 15;

  // ========================================
  // HEADER SECTION
  // ========================================
  doc.setFillColor(79, 70, 229); // Indigo-600
  doc.rect(0, 0, PAGE_WIDTH, 44, 'F');

  // Gradient overlay effect
  doc.setFillColor(109, 40, 217); // Violet-700
  doc.rect(PAGE_WIDTH * 0.6, 0, PAGE_WIDTH * 0.4, 44, 'F');

  // Accent line
  doc.setFillColor(139, 92, 246); // Violet-500
  doc.rect(0, 42, PAGE_WIDTH, 2, 'F');

  // Logo
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', MARGIN_LEFT, 6, 30, 30);
    } catch {
      doc.setFillColor(...COLORS.white);
      doc.circle(MARGIN_LEFT + 15, 22, 12, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(79, 70, 229);
      doc.text('Z', MARGIN_LEFT + 11.5, 27);
    }
  } else {
    doc.setFillColor(255, 255, 255, 0.2);
    doc.circle(MARGIN_LEFT + 15, 22, 12, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...COLORS.white);
    doc.text('Z', MARGIN_LEFT + 11.5, 27);
  }

  // Clinic name
  const textStartX = logoData ? MARGIN_LEFT + 36 : MARGIN_LEFT + 32;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.white);
  doc.text(clinicName, textStartX, 17);

  // Clinic details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(199, 210, 254); // Indigo-200
  doc.text(clinicAddress, textStartX, 23);
  doc.text(`Tel: ${clinicPhone}  |  Email: ${clinicEmail}`, textStartX, 28);

  // Report label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.white);
  doc.text('AUDIOGRAM REPORT', PAGE_WIDTH - MARGIN_RIGHT, 17, { align: 'right' });

  // Report ID
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(199, 210, 254);
  doc.text(`Ref: ${audiogram.id.substring(0, 8).toUpperCase()}`, PAGE_WIDTH - MARGIN_RIGHT, 23, { align: 'right' });

  // Date
  doc.text(
    `Date: ${new Date(audiogram.created_at).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    })}`,
    PAGE_WIDTH - MARGIN_RIGHT, 28, { align: 'right' }
  );

  // Status badge
  const statusText = audiogram.status.toUpperCase();
  const statusBadgeColor: Record<string, [number, number, number]> = {
    pending: [254, 243, 199],
    approved: [220, 252, 231],
    rejected: [254, 226, 226],
  };
  const statusTextColor: Record<string, [number, number, number]> = {
    pending: COLORS.amber,
    approved: COLORS.green,
    rejected: COLORS.red,
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const sWidth = doc.getTextWidth(statusText) + 8;
  const sX = PAGE_WIDTH - MARGIN_RIGHT - sWidth;
  doc.setFillColor(...(statusBadgeColor[audiogram.status] || [240, 240, 240]));
  drawRoundedRect(doc, sX, 31, sWidth, 6, 1.5, 'F');
  doc.setTextColor(...(statusTextColor[audiogram.status] || COLORS.text));
  doc.text(statusText, sX + 4, 35.5);

  y = 52;

  // ========================================
  // CLIENT INFORMATION BOX
  // ========================================
  doc.setFillColor(239, 246, 255); // Blue-50
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 30, 3, 'F');
  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 30, 3, 'S');

  // Client avatar
  const genderColor: Record<string, [number, number, number]> = {
    Female: [236, 72, 153],
    Male: [59, 130, 246],
  };
  doc.setFillColor(...(genderColor[audiogram.clients?.gender || ''] || COLORS.primary));
  drawRoundedRect(doc, MARGIN_LEFT + 5, y + 5, 20, 20, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.white);
  const initials = audiogram.clients?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2) || '??';
  doc.text(initials, MARGIN_LEFT + 10.5, y + 18);

  // Client name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.dark);
  doc.text(audiogram.clients?.full_name || 'Unknown Client', MARGIN_LEFT + 30, y + 12);

  // Client details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.lightText);
  const details: string[] = [];
  if (audiogram.clients?.phone) details.push(`Tel: ${audiogram.clients.phone}`);
  if (audiogram.clients?.email) details.push(`Email: ${audiogram.clients.email}`);
  if (audiogram.clients?.gender) details.push(`Gender: ${audiogram.clients.gender}`);
  if (audiogram.clients?.date_of_birth) {
    details.push(`DOB: ${new Date(audiogram.clients.date_of_birth).toLocaleDateString()}`);
  }
  doc.text(details.join('  |  ') || 'No contact information', MARGIN_LEFT + 30, y + 19);

  // Test type badge (right side)
  const testTypeLabel = audiogram.test_type === 'staff_assisted' ? 'STAFF-ASSISTED' :
    audiogram.test_type === 'self_test' ? 'SELF-TEST' :
    audiogram.test_type === 'manual_upload' ? 'MANUAL UPLOAD' : 'PROFESSIONAL';
  const testTypeBg: Record<string, [number, number, number]> = {
    self_test: [237, 233, 254],
    staff_assisted: [204, 251, 241],
    manual_upload: [219, 234, 254],
    professional: [224, 231, 255],
  };
  const testTypeTextColor: Record<string, [number, number, number]> = {
    self_test: [109, 40, 217],
    staff_assisted: [15, 118, 110],
    manual_upload: [30, 64, 175],
    professional: [79, 70, 229],
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const ttWidth = doc.getTextWidth(testTypeLabel) + 8;
  const ttX = PAGE_WIDTH - MARGIN_RIGHT - ttWidth - 5;
  doc.setFillColor(...(testTypeBg[audiogram.test_type] || [240, 240, 240]));
  drawRoundedRect(doc, ttX, y + 6, ttWidth, 6, 1.5, 'F');
  doc.setTextColor(...(testTypeTextColor[audiogram.test_type] || COLORS.text));
  doc.text(testTypeLabel, ttX + 4, y + 10.5);

  // Conducted by (if staff-assisted)
  if (audiogram.conducted_by_name) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.lightText);
    doc.text('Conducted by:', PAGE_WIDTH - MARGIN_RIGHT - 5, y + 19, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 118, 110);
    doc.text(audiogram.conducted_by_name, PAGE_WIDTH - MARGIN_RIGHT - 5, y + 24, { align: 'right' });
  }

  y += 36;

  // ========================================
  // TEST INFORMATION
  // ========================================
  doc.setFillColor(...COLORS.bg);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 18, 2, 'F');
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 18, 2, 'S');

  const colWidth = CONTENT_WIDTH / 4;
  const infoItems = [
    { label: 'Test Date', value: new Date(audiogram.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) },
    { label: 'Test Time', value: new Date(audiogram.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) },
    { label: 'Test Type', value: audiogram.test_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) },
    { label: 'Device', value: audiogram.device_info ? (audiogram.device_info.length > 25 ? audiogram.device_info.substring(0, 25) + '...' : audiogram.device_info) : 'N/A' },
  ];

  infoItems.forEach((item, i) => {
    const ix = MARGIN_LEFT + 5 + i * colWidth;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.lightText);
    doc.text(item.label, ix, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.dark);
    doc.text(item.value, ix, y + 12);
  });

  y += 24;

  // ========================================
  // AUDIOGRAM CHART
  // ========================================
  y = checkPageBreak(doc, y, 100);

  // Section header
  doc.setFillColor(79, 70, 229);
  doc.rect(MARGIN_LEFT, y, 3, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(79, 70, 229);
  doc.text('AUDIOGRAM CHART', MARGIN_LEFT + 6, y + 4.5);
  y += 10;

  // Draw the chart
  y = drawAudiogramChart(doc, audiogram.right_ear_data || [], audiogram.left_ear_data || [], MARGIN_LEFT, y, CONTENT_WIDTH, 70);

  y += 4;

  // ========================================
  // HEARING LEVEL ASSESSMENT
  // ========================================
  y = checkPageBreak(doc, y, 60);

  // Section header
  doc.setFillColor(15, 118, 110);
  doc.rect(MARGIN_LEFT, y, 3, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 118, 110);
  doc.text('HEARING LEVEL ASSESSMENT', MARGIN_LEFT + 6, y + 4.5);
  y += 10;

  // Calculate averages
  const avgRight = audiogram.right_ear_data?.length > 0
    ? Math.round(audiogram.right_ear_data.reduce((s, p) => s + p.decibel, 0) / audiogram.right_ear_data.length)
    : 0;
  const avgLeft = audiogram.left_ear_data?.length > 0
    ? Math.round(audiogram.left_ear_data.reduce((s, p) => s + p.decibel, 0) / audiogram.left_ear_data.length)
    : 0;

  const rightLevel = getHearingLevel(avgRight);
  const leftLevel = getHearingLevel(avgLeft);

  // Right Ear Assessment Box
  const earBoxWidth = (CONTENT_WIDTH - 4) / 2;

  // Right ear box
  doc.setFillColor(...rightLevel.bgColor);
  drawRoundedRect(doc, MARGIN_LEFT, y, earBoxWidth, 38, 3, 'F');
  doc.setDrawColor(...rightLevel.color);
  doc.setLineWidth(0.4);
  drawRoundedRect(doc, MARGIN_LEFT, y, earBoxWidth, 38, 3, 'S');

  // Right ear icon bar
  doc.setFillColor(59, 130, 246);
  drawRoundedRect(doc, MARGIN_LEFT + 4, y + 4, 6, 6, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5);
  doc.setTextColor(...COLORS.white);
  doc.text('R', MARGIN_LEFT + 5.8, y + 8.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.dark);
  doc.text('Right Ear', MARGIN_LEFT + 14, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...rightLevel.color);
  doc.text(rightLevel.label, MARGIN_LEFT + 4, y + 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.text);
  doc.text(`Average threshold: ${avgRight} dB HL`, MARGIN_LEFT + 4, y + 25);

  // Individual frequency values
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(...COLORS.lightText);
  const rightFreqs = (audiogram.right_ear_data || []).map(p =>
    `${p.frequency >= 1000 ? `${p.frequency / 1000}k` : p.frequency}Hz:${p.decibel}dB`
  ).join('  ');
  if (rightFreqs) {
    const rightFreqLines = doc.splitTextToSize(rightFreqs, earBoxWidth - 8);
    doc.text(rightFreqLines, MARGIN_LEFT + 4, y + 31);
  }

  // Left Ear Assessment Box
  const leftBoxX = MARGIN_LEFT + earBoxWidth + 4;
  doc.setFillColor(...leftLevel.bgColor);
  drawRoundedRect(doc, leftBoxX, y, earBoxWidth, 38, 3, 'F');
  doc.setDrawColor(...leftLevel.color);
  doc.setLineWidth(0.4);
  drawRoundedRect(doc, leftBoxX, y, earBoxWidth, 38, 3, 'S');

  // Left ear icon bar
  doc.setFillColor(147, 51, 234);
  drawRoundedRect(doc, leftBoxX + 4, y + 4, 6, 6, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5);
  doc.setTextColor(...COLORS.white);
  doc.text('L', leftBoxX + 6, y + 8.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.dark);
  doc.text('Left Ear', leftBoxX + 14, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...leftLevel.color);
  doc.text(leftLevel.label, leftBoxX + 4, y + 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.text);
  doc.text(`Average threshold: ${avgLeft} dB HL`, leftBoxX + 4, y + 25);

  // Individual frequency values
  doc.setFontSize(5.5);
  doc.setTextColor(...COLORS.lightText);
  const leftFreqs = (audiogram.left_ear_data || []).map(p =>
    `${p.frequency >= 1000 ? `${p.frequency / 1000}k` : p.frequency}Hz:${p.decibel}dB`
  ).join('  ');
  if (leftFreqs) {
    const leftFreqLines = doc.splitTextToSize(leftFreqs, earBoxWidth - 8);
    doc.text(leftFreqLines, leftBoxX + 4, y + 31);
  }

  y += 44;

  // ========================================
  // CLINICAL INTERPRETATION
  // ========================================
  y = checkPageBreak(doc, y, 40);

  doc.setFillColor(79, 70, 229);
  doc.rect(MARGIN_LEFT, y, 3, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(79, 70, 229);
  doc.text('CLINICAL INTERPRETATION', MARGIN_LEFT + 6, y + 4.5);
  y += 10;

  doc.setFillColor(245, 243, 255); // Violet-50
  const rightDesc = `Right Ear: ${getDbDescription(avgRight)}`;
  const leftDesc = `Left Ear: ${getDbDescription(avgLeft)}`;
  const interpretation = `${rightDesc}\n\n${leftDesc}`;
  const interpLines = doc.splitTextToSize(interpretation, CONTENT_WIDTH - 12);
  const interpHeight = Math.max(interpLines.length * 4 + 8, 16);

  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, interpHeight, 2, 'F');
  doc.setDrawColor(221, 214, 254);
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, interpHeight, 2, 'S');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.text);
  doc.text(interpLines, MARGIN_LEFT + 6, y + 6);

  y += interpHeight + 6;

  // ========================================
  // REVIEW STATUS & NOTES
  // ========================================
  if (audiogram.status !== 'pending' || audiogram.review_notes) {
    y = checkPageBreak(doc, y, 40);

    const reviewColor = audiogram.status === 'approved' ? COLORS.green : audiogram.status === 'rejected' ? COLORS.red : COLORS.amber;
    doc.setFillColor(...reviewColor);
    doc.rect(MARGIN_LEFT, y, 3, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...reviewColor);
    doc.text('REVIEW STATUS', MARGIN_LEFT + 6, y + 4.5);
    y += 10;

    const reviewBg: Record<string, [number, number, number]> = {
      approved: [240, 253, 244],
      rejected: [254, 242, 242],
      pending: [254, 252, 232],
    };

    doc.setFillColor(...(reviewBg[audiogram.status] || COLORS.bg));
    const reviewContent: string[] = [];
    reviewContent.push(`Status: ${audiogram.status.charAt(0).toUpperCase() + audiogram.status.slice(1)}`);
    if (reviewerName) reviewContent.push(`Reviewed by: ${reviewerName}`);
    if (audiogram.approved_at) reviewContent.push(`Approved on: ${new Date(audiogram.approved_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`);
    if (audiogram.rejected_at) reviewContent.push(`Rejected on: ${new Date(audiogram.rejected_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`);
    if (audiogram.review_notes) reviewContent.push(`\nReviewer Notes: ${audiogram.review_notes}`);

    const reviewText = reviewContent.join('\n');
    const reviewLines = doc.splitTextToSize(reviewText, CONTENT_WIDTH - 12);
    const reviewHeight = Math.max(reviewLines.length * 4.5 + 8, 16);

    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, reviewHeight, 2, 'F');
    const reviewBorderColor: Record<string, [number, number, number]> = {
      approved: [134, 239, 172],
      rejected: [252, 165, 165],
      pending: [253, 230, 138],
    };
    doc.setDrawColor(...(reviewBorderColor[audiogram.status] || COLORS.border));
    doc.setLineWidth(0.3);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, reviewHeight, 2, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.text);
    doc.text(reviewLines, MARGIN_LEFT + 6, y + 6);

    y += reviewHeight + 6;
  }

  // ========================================
  // TEST NOTES (if any)
  // ========================================
  if (audiogram.notes) {
    y = checkPageBreak(doc, y, 30);

    doc.setFillColor(...COLORS.text);
    doc.rect(MARGIN_LEFT, y, 3, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.text);
    doc.text('TEST NOTES', MARGIN_LEFT + 6, y + 4.5);
    y += 10;

    doc.setFillColor(...COLORS.bg);
    const noteLines = doc.splitTextToSize(audiogram.notes, CONTENT_WIDTH - 12);
    const noteHeight = Math.max(noteLines.length * 4.5 + 8, 14);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, noteHeight, 2, 'F');
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, noteHeight, 2, 'S');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.text);
    doc.text(noteLines, MARGIN_LEFT + 6, y + 6);

    y += noteHeight + 6;
  }

  // ========================================
  // HEARING THRESHOLD TABLE
  // ========================================
  y = checkPageBreak(doc, y, 35);

  doc.setFillColor(30, 64, 175);
  doc.rect(MARGIN_LEFT, y, 3, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 64, 175);
  doc.text('DETAILED THRESHOLD DATA', MARGIN_LEFT + 6, y + 4.5);
  y += 10;

  // Table header
  const tableColWidth = CONTENT_WIDTH / 7;
  doc.setFillColor(79, 70, 229);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 7, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...COLORS.white);
  doc.text('Frequency', MARGIN_LEFT + 3, y + 5);
  FREQ_LABELS.forEach((label, i) => {
    doc.text(`${label} Hz`, MARGIN_LEFT + tableColWidth + i * tableColWidth + tableColWidth / 2, y + 5, { align: 'center' });
  });

  y += 8;

  // Right ear row
  doc.setFillColor(239, 246, 255);
  doc.rect(MARGIN_LEFT, y, CONTENT_WIDTH, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(59, 130, 246);
  doc.text('Right (O)', MARGIN_LEFT + 3, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.dark);
  FREQUENCIES.forEach((freq, i) => {
    const point = (audiogram.right_ear_data || []).find(p => p.frequency === freq);
    doc.text(
      point ? `${point.decibel} dB` : '-',
      MARGIN_LEFT + tableColWidth + i * tableColWidth + tableColWidth / 2,
      y + 5,
      { align: 'center' }
    );
  });

  y += 7;

  // Left ear row
  doc.setFillColor(245, 243, 255);
  doc.rect(MARGIN_LEFT, y, CONTENT_WIDTH, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(147, 51, 234);
  doc.text('Left (X)', MARGIN_LEFT + 3, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.dark);
  FREQUENCIES.forEach((freq, i) => {
    const point = (audiogram.left_ear_data || []).find(p => p.frequency === freq);
    doc.text(
      point ? `${point.decibel} dB` : '-',
      MARGIN_LEFT + tableColWidth + i * tableColWidth + tableColWidth / 2,
      y + 5,
      { align: 'center' }
    );
  });

  y += 8;

  // Table border
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, MARGIN_LEFT, y - 30, CONTENT_WIDTH, 30, 1.5, 'S');

  // ========================================
  // FOOTER
  // ========================================
  const footerY = PAGE_HEIGHT - 22;

  // Footer line
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_LEFT, footerY - 5, PAGE_WIDTH - MARGIN_RIGHT, footerY - 5);

  // Disclaimer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6);
  doc.setTextColor(...COLORS.lightText);
  doc.text(
    'This audiogram report is generated by the ZAHDIP Hearing Health Management System. It is intended for clinical use only.',
    PAGE_WIDTH / 2, footerY, { align: 'center' }
  );
  doc.text(
    'Results should be interpreted by a qualified hearing healthcare professional. This report does not constitute a medical diagnosis.',
    PAGE_WIDTH / 2, footerY + 4, { align: 'center' }
  );

  // Footer details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.text(
    `Generated: ${new Date().toLocaleString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })}  |  ${clinicName}  |  ${clinicPhone}`,
    PAGE_WIDTH / 2, footerY + 9, { align: 'center' }
  );

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.lightText);
    doc.text(`Page ${i} of ${totalPages}`, PAGE_WIDTH - MARGIN_RIGHT, PAGE_HEIGHT - 8, { align: 'right' });

    // Confidential watermark on every page
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(200, 210, 225);
    doc.text('CONFIDENTIAL - PATIENT RECORD', MARGIN_LEFT, PAGE_HEIGHT - 8);
  }

  // ========================================
  // SAVE THE PDF
  // ========================================
  const clientName = (audiogram.clients?.full_name || 'Unknown')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .substring(0, 30);
  const dateStr = new Date(audiogram.created_at).toISOString().split('T')[0];
  const testType = audiogram.test_type === 'staff_assisted' ? 'StaffAssisted' : 'SelfTest';
  const fileName = `Audiogram_${clientName}_${testType}_${dateStr}.pdf`;

  doc.save(fileName);
}
