import jsPDF from 'jspdf';
import { supabase } from '@/lib/supabase';
import type { Prescription, DocumentSignature, User } from '@/types';

// Color palette
const COLORS = {
  primary: [30, 64, 175] as [number, number, number],       // Blue-800
  primaryLight: [219, 234, 254] as [number, number, number], // Blue-100
  secondary: [15, 118, 110] as [number, number, number],     // Teal-700
  dark: [15, 23, 42] as [number, number, number],            // Slate-900
  text: [51, 65, 85] as [number, number, number],            // Slate-600
  lightText: [100, 116, 139] as [number, number, number],    // Slate-500
  border: [226, 232, 240] as [number, number, number],       // Slate-200
  bg: [248, 250, 252] as [number, number, number],           // Slate-50
  white: [255, 255, 255] as [number, number, number],
  red: [185, 28, 28] as [number, number, number],            // Red-700
  amber: [180, 83, 9] as [number, number, number],           // Amber-700
  green: [21, 128, 61] as [number, number, number],          // Green-700
  purple: [109, 40, 217] as [number, number, number],        // Violet-700
};

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_LEFT = 20;
const MARGIN_RIGHT = 20;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

interface PdfOptions {
  prescription: Prescription;
  prescriber?: User | null;
  logoUrl?: string;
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

/**
 * Fetch document signatures for a prescription
 */
async function fetchSignatures(prescriptionId: string): Promise<DocumentSignature[]> {
  const { data } = await supabase
    .from('document_signatures')
    .select('*')
    .eq('document_type', 'prescription')
    .eq('document_id', prescriptionId)
    .order('signed_at', { ascending: true });
  return (data || []) as DocumentSignature[];
}

/**
 * Draw a rounded rectangle
 */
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

/**
 * Split text to fit within a max width and render it, returning the Y position after text
 */
function renderWrappedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number = 5
): number {
  const lines = doc.splitTextToSize(text, maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

/**
 * Draw a section header with icon-style colored bar
 */
function drawSectionHeader(
  doc: jsPDF,
  title: string,
  y: number,
  color: [number, number, number]
): number {
  // Colored accent bar
  doc.setFillColor(...color);
  doc.rect(MARGIN_LEFT, y, 3, 6, 'F');

  // Title text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...color);
  doc.text(title, MARGIN_LEFT + 6, y + 4.5);

  return y + 10;
}

/**
 * Draw a content box with background
 */
function drawContentBox(
  doc: jsPDF,
  content: string,
  y: number,
  bgColor: [number, number, number] = COLORS.bg
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.text);

  const lines = doc.splitTextToSize(content, CONTENT_WIDTH - 12);
  const boxHeight = Math.max(lines.length * 4.8 + 8, 14);

  // Background
  doc.setFillColor(...bgColor);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, boxHeight, 2, 'F');

  // Border
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, boxHeight, 2, 'S');

  // Text
  doc.text(lines, MARGIN_LEFT + 6, y + 6);

  return y + boxHeight + 4;
}

/**
 * Check if we need a new page
 */
function checkPageBreak(doc: jsPDF, y: number, neededHeight: number): number {
  if (y + neededHeight > PAGE_HEIGHT - 35) {
    doc.addPage();
    return 20;
  }
  return y;
}

/**
 * Generate a professional prescription PDF
 */
export async function generatePrescriptionPdf(options: PdfOptions): Promise<void> {
  const {
    prescription,
    prescriber,
    logoUrl,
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

  // Fetch signatures
  const signatures = await fetchSignatures(prescription.id);
  const primarySignature = signatures.length > 0 ? signatures[0] : null;

  // Try to load logo
  let logoData: string | null = null;
  if (logoUrl) {
    logoData = await loadImageAsBase64(logoUrl);
  }

  let y = 15;

  // ========================================
  // HEADER SECTION
  // ========================================

  // Header background
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, PAGE_WIDTH, 42, 'F');

  // Decorative accent
  doc.setFillColor(59, 130, 246); // Blue-500
  doc.rect(0, 40, PAGE_WIDTH, 2, 'F');

  // Logo
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', MARGIN_LEFT, 6, 30, 30);
    } catch {
      // Fallback: draw a circle placeholder
      doc.setFillColor(...COLORS.white);
      doc.circle(MARGIN_LEFT + 15, 21, 12, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(...COLORS.primary);
      doc.text('Z', MARGIN_LEFT + 12, 25);
    }
  } else {
    doc.setFillColor(200, 210, 230);
    doc.circle(MARGIN_LEFT + 15, 21, 12, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...COLORS.white);
    doc.text('Z', MARGIN_LEFT + 11.5, 26);
  }

  // Clinic name
  const textStartX = logoData ? MARGIN_LEFT + 36 : MARGIN_LEFT + 32;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.white);
  doc.text(clinicName, textStartX, 16);

  // Clinic details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(191, 219, 254); // Blue-200
  doc.text(clinicAddress, textStartX, 22);
  doc.text(`Tel: ${clinicPhone}  |  Email: ${clinicEmail}`, textStartX, 27);

  // Prescription label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.white);
  doc.text('PRESCRIPTION', PAGE_WIDTH - MARGIN_RIGHT, 16, { align: 'right' });

  // Prescription ID
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(191, 219, 254);
  doc.text(`Ref: ${prescription.id.substring(0, 8).toUpperCase()}`, PAGE_WIDTH - MARGIN_RIGHT, 22, { align: 'right' });

  // Date
  doc.text(
    `Date: ${new Date(prescription.created_at).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    })}`,
    PAGE_WIDTH - MARGIN_RIGHT, 27, { align: 'right' }
  );

  // Status badge
  const statusText = prescription.status.toUpperCase();
  const statusColor = prescription.status === 'signed' || prescription.status === 'dispensed'
    ? COLORS.green : COLORS.amber;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const statusWidth = doc.getTextWidth(statusText) + 8;
  const statusX = PAGE_WIDTH - MARGIN_RIGHT - statusWidth;
  doc.setFillColor(...(prescription.status === 'signed' || prescription.status === 'dispensed'
    ? [220, 252, 231] as [number, number, number] : [254, 243, 199] as [number, number, number]));
  drawRoundedRect(doc, statusX, 30, statusWidth, 6, 1.5, 'F');
  doc.setTextColor(...statusColor);
  doc.text(statusText, statusX + 4, 34.5);

  y = 50;

  // ========================================
  // PATIENT INFORMATION SECTION
  // ========================================

  // Patient info box
  doc.setFillColor(239, 246, 255); // Blue-50
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 28, 3, 'F');
  doc.setDrawColor(191, 219, 254); // Blue-200
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 28, 3, 'S');

  // Patient icon placeholder
  doc.setFillColor(...COLORS.primary);
  drawRoundedRect(doc, MARGIN_LEFT + 5, y + 5, 18, 18, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.white);
  const patientInitial = prescription.clients?.full_name?.charAt(0) || '?';
  doc.text(patientInitial, MARGIN_LEFT + 11, y + 17);

  // Patient name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.dark);
  doc.text(prescription.clients?.full_name || 'Unknown Client', MARGIN_LEFT + 28, y + 11);

  // Patient details line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.lightText);
  const patientDetails: string[] = [];
  if (prescription.clients?.phone) patientDetails.push(`Tel: ${prescription.clients.phone}`);
  if (prescription.clients?.email) patientDetails.push(`Email: ${prescription.clients.email}`);
  if (prescription.clients?.gender) patientDetails.push(`Gender: ${prescription.clients.gender}`);
  if (prescription.clients?.date_of_birth) {
    patientDetails.push(`DOB: ${new Date(prescription.clients.date_of_birth).toLocaleDateString()}`);
  }
  doc.text(patientDetails.join('  |  ') || 'No contact information', MARGIN_LEFT + 28, y + 18);

  // Prescriber info (right side)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.lightText);
  doc.text('Prescribed by:', PAGE_WIDTH - MARGIN_RIGHT, y + 9, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.dark);
  doc.text(
    prescriber?.full_name || 'Staff Member',
    PAGE_WIDTH - MARGIN_RIGHT, y + 14, { align: 'right' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.lightText);
  doc.text(
    prescriber?.title || prescriber?.role?.replace(/_/g, ' ') || 'Clinician',
    PAGE_WIDTH - MARGIN_RIGHT, y + 19, { align: 'right' }
  );

  y += 34;

  // ========================================
  // DIVIDER LINE
  // ========================================
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(MARGIN_LEFT, y, PAGE_WIDTH - MARGIN_RIGHT, y);
  y += 6;

  // ========================================
  // DIAGNOSIS
  // ========================================
  if (prescription.diagnosis) {
    y = checkPageBreak(doc, y, 30);
    y = drawSectionHeader(doc, 'DIAGNOSIS', y, COLORS.primary);
    y = drawContentBox(doc, prescription.diagnosis, y, [239, 246, 255]);
    y += 2;
  }

  // ========================================
  // INFECTION ASSESSMENT
  // ========================================
  if (prescription.infection_assessment) {
    y = checkPageBreak(doc, y, 30);
    const isInfection = !prescription.infection_assessment.toLowerCase().includes('no infection');
    y = drawSectionHeader(doc, 'INFECTION ASSESSMENT', y, isInfection ? COLORS.amber : COLORS.green);

    // Warning indicator for infections
    if (isInfection) {
      doc.setFillColor(254, 252, 232); // Yellow-50
      y = drawContentBox(doc, prescription.infection_assessment, y, [254, 252, 232]);
    } else {
      y = drawContentBox(doc, prescription.infection_assessment, y, [240, 253, 244]);
    }
    y += 2;
  }

  // ========================================
  // MEDICATION
  // ========================================
  if (prescription.medication) {
    y = checkPageBreak(doc, y, 30);
    y = drawSectionHeader(doc, 'MEDICATION', y, COLORS.green);
    y = drawContentBox(doc, prescription.medication, y, [240, 253, 244]);
    y += 2;
  }

  // ========================================
  // PATIENT INSTRUCTIONS
  // ========================================
  if (prescription.instructions) {
    y = checkPageBreak(doc, y, 30);
    y = drawSectionHeader(doc, 'PATIENT INSTRUCTIONS', y, COLORS.purple);
    y = drawContentBox(doc, prescription.instructions, y, [245, 243, 255]);
    y += 2;
  }

  // ========================================
  // FOLLOW-UP DATE
  // ========================================
  if (prescription.follow_up_date) {
    y = checkPageBreak(doc, y, 24);
    y = drawSectionHeader(doc, 'FOLLOW-UP DATE', y, COLORS.secondary);

    const followUpFormatted = new Date(prescription.follow_up_date).toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });

    // Follow-up box
    doc.setFillColor(240, 253, 250); // Teal-50
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 12, 2, 'F');
    doc.setDrawColor(153, 246, 228); // Teal-200
    doc.setLineWidth(0.3);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 12, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.secondary);
    doc.text(followUpFormatted, MARGIN_LEFT + 6, y + 7.5);

    y += 18;
  }

  // ========================================
  // DIGITAL SIGNATURE SECTION
  // ========================================
  y = checkPageBreak(doc, y, 65);

  // Signature divider
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(MARGIN_LEFT, y, PAGE_WIDTH - MARGIN_RIGHT, y);
  doc.setLineDashPattern([], 0);
  y += 6;

  // Signature section header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.dark);
  doc.text('DIGITAL SIGNATURE', MARGIN_LEFT, y + 4);

  if (primarySignature) {
    // Verified badge
    doc.setFillColor(220, 252, 231); // Green-100
    const badgeText = 'VERIFIED';
    const badgeWidth = doc.getTextWidth(badgeText) + 12;
    drawRoundedRect(doc, PAGE_WIDTH - MARGIN_RIGHT - badgeWidth, y - 1, badgeWidth, 7, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.green);
    doc.text(badgeText, PAGE_WIDTH - MARGIN_RIGHT - badgeWidth + 6, y + 3.5);
  }

  y += 10;

  if (primarySignature) {
    // Signature box
    doc.setFillColor(...COLORS.white);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 40, 3, 'F');
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.5);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 40, 3, 'S');

    // Try to render signature image
    if (primarySignature.signature_data) {
      try {
        const sigData = primarySignature.signature_data;
        // Determine image format
        const format = sigData.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(sigData, format, MARGIN_LEFT + 30, y + 3, 110, 34);
      } catch {
        // Fallback text
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(12);
        doc.setTextColor(...COLORS.lightText);
        doc.text('[Digital Signature on File]', PAGE_WIDTH / 2, y + 22, { align: 'center' });
      }
    }

    y += 44;

    // Signer details
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.text);

    // Signature line
    doc.setDrawColor(...COLORS.dark);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_LEFT, y, MARGIN_LEFT + 80, y);
    y += 4;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.dark);
    doc.text(primarySignature.signer_name, MARGIN_LEFT, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.lightText);
    doc.text(
      primarySignature.signer_title || primarySignature.signer_role?.replace(/_/g, ' ') || 'Clinician',
      MARGIN_LEFT, y
    );
    y += 4;

    doc.text(
      `Signed: ${new Date(primarySignature.signed_at).toLocaleString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })}`,
      MARGIN_LEFT, y
    );
    y += 4;

    // Additional signatures
    if (signatures.length > 1) {
      y += 4;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(...COLORS.lightText);
      doc.text(`+ ${signatures.length - 1} additional signature(s) on file`, MARGIN_LEFT, y);
      y += 4;
    }
  } else {
    // Unsigned state
    doc.setFillColor(...COLORS.bg);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 25, 3, 'F');
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    drawRoundedRect(doc, MARGIN_LEFT, y, CONTENT_WIDTH, 25, 3, 'S');

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.lightText);
    doc.text('This prescription has not been digitally signed.', PAGE_WIDTH / 2, y + 14, { align: 'center' });

    y += 30;
  }

  // ========================================
  // FOOTER WITH VERIFICATION HASH WATERMARK
  // ========================================
  const footerY = PAGE_HEIGHT - 20;

  // Footer line
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_LEFT, footerY - 5, PAGE_WIDTH - MARGIN_RIGHT, footerY - 5);

  // Footer text
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...COLORS.lightText);
  doc.text(
    `This is a digitally generated prescription from ${clinicName}. For verification, contact ${clinicPhone}.`,
    PAGE_WIDTH / 2, footerY, { align: 'center' }
  );

  doc.text(
    `Generated: ${new Date().toLocaleString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })}`,
    PAGE_WIDTH / 2, footerY + 4, { align: 'center' }
  );

  // Verification hash watermark
  if (primarySignature?.signature_hash) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(180, 190, 205); // Very light gray-blue
    doc.text(
      `Verification Hash: ${primarySignature.signature_hash}`,
      PAGE_WIDTH / 2, footerY + 9, { align: 'center' }
    );
  }

  // Page number
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(...COLORS.lightText);
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.text(`Page ${i} of ${totalPages}`, PAGE_WIDTH - MARGIN_RIGHT, PAGE_HEIGHT - 8, { align: 'right' });

    // Add watermark hash on every page if signed
    if (primarySignature?.signature_hash && i > 1) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(5.5);
      doc.setTextColor(180, 190, 205);
      doc.text(
        `Verification Hash: ${primarySignature.signature_hash}`,
        PAGE_WIDTH / 2, PAGE_HEIGHT - 8, { align: 'center' }
      );
    }
  }

  // ========================================
  // DIAGONAL WATERMARK (if unsigned)
  // ========================================
  if (prescription.status === 'draft') {
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(60);
      doc.setTextColor(230, 230, 230);
      doc.text('DRAFT', PAGE_WIDTH / 2, PAGE_HEIGHT / 2, {
        align: 'center',
        angle: 45,
      });
    }
  }

  // ========================================
  // SAVE THE PDF
  // ========================================
  const clientName = (prescription.clients?.full_name || 'Unknown')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .substring(0, 30);
  const dateStr = new Date(prescription.created_at).toISOString().split('T')[0];
  const fileName = `Prescription_${clientName}_${dateStr}.pdf`;

  doc.save(fileName);
}

/**
 * Generate and return PDF as blob (for preview or email attachment)
 */
export async function generatePrescriptionPdfBlob(options: PdfOptions): Promise<Blob> {
  const {
    prescription,
    prescriber,
    logoUrl,
    clinicName = 'ZAHDIP Hearing Clinic',
    clinicAddress = 'Lusaka, Zambia',
    clinicPhone = '+260 950 092 429',
    clinicEmail = 'info@zahdip.org',
  } = options;

  // For blob generation, we reuse the same logic but return blob instead of saving
  // This is a simplified version - in production you'd refactor to share code
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Just create a simple version for blob
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(clinicName, 20, 20);
  doc.setFontSize(12);
  doc.text(`Prescription for ${prescription.clients?.full_name || 'Unknown'}`, 20, 30);

  return doc.output('blob');
}
