import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Lang, ReportBundle } from '../types';
import { getT } from '../i18n/translations';

export function generatePdfReport(bundle: ReportBundle, lang: Lang = 'fr') {
  const t = getT(lang);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { vehicle, accident, conditions, faults, warnings, history, provenance, summary } = bundle;
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  const isFr = lang === 'fr';
  const checkPage = (needed = 24) => {
    if (y + needed > 276) {
      doc.addPage();
      addHeaderFooter();
      y = 22;
    }
  };

  const addHeaderFooter = () => {
    // Top fictional data ribbon on every page
    doc.setFillColor(245, 158, 11);
    doc.rect(0, 0, pageW, 7, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(
      isFr
        ? 'DONNÉES FICTIVES DE DÉMONSTRATION — TACHKHIS (ÉQUIPE 3 · ONSR) — ASSOCIATION ≠ PREUVE CAUSALE'
        : 'FICTIONAL DEMO DATA — TACHKHIS (TEAM 3 · ONSR) — ASSOCIATION ≠ PROOF OF CAUSATION',
      pageW / 2,
      4.7,
      { align: 'center' }
    );

    const pageH = doc.internal.pageSize.getHeight();
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageH - 11, pageW - margin, pageH - 11);
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${isFr ? 'Généré le' : 'Generated'}: ${bundle.generated_at.slice(0, 10)} · ${vehicle.vehicle_id} (${vehicle.plate_number})`,
      margin,
      pageH - 6.5
    );
    doc.text(`${isFr ? 'Page' : 'Page'} ${doc.getNumberOfPages()}`, pageW - margin, pageH - 6.5, { align: 'right' });
  };

  const sectionTitle = (num: number, title: string) => {
    checkPage(18);
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(margin, y, pageW - margin * 2, 7.5, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`${num}. ${title}`, margin + 3, y + 5.1);
    y += 11;
    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
  };

  addHeaderFooter();

  // Cover title block
  doc.setFillColor(14, 116, 144);
  doc.roundedRect(margin, 12, pageW - margin * 2, 24, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('TACHKHIS', margin + 5, 21);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    isFr
      ? 'Rapport d’état technique pré-accident du véhicule (Équipe 3)'
      : 'Vehicle Pre-Accident Technical Condition Report (Team 3)',
    margin + 5,
    27
  );
  doc.setFontSize(8.5);
  const sub = accident
    ? `${isFr ? 'Réf. accident' : 'Accident ref.'}: ${accident.reference} · ${accident.date} · ${accident.location}`
    : `${isFr ? 'Inspection autonome véhicule' : 'Standalone vehicle inspection'}: ${vehicle.vehicle_id}`;
  doc.text(sub, margin + 5, 32.5);
  y = 42;

  // Quick KPI strip
  const kpis = [
    { label: isFr ? 'Critiques (Rouge)' : 'Poor (Red)', val: String(summary.poor), color: [239, 68, 68] },
    { label: isFr ? 'Modérés (Orange)' : 'Moderate (Orange)', val: String(summary.moderate), color: [245, 158, 11] },
    { label: isFr ? 'Bons (Vert)' : 'Good (Green)', val: String(summary.good), color: [34, 197, 94] },
    { label: isFr ? 'Codes OBD-II' : 'OBD-II Faults', val: String(summary.faults), color: [59, 130, 246] },
    { label: isFr ? 'Alertes pré-choc' : 'Pre-crash alerts', val: String(summary.warnings), color: [99, 102, 241] },
  ];
  const kw = (pageW - margin * 2 - 8) / 5;
  kpis.forEach((k, idx) => {
    const x = margin + idx * (kw + 2);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(k.color[0], k.color[1], k.color[2]);
    doc.roundedRect(x, y, kw, 14, 1.5, 1.5, 'FD');
    doc.setTextColor(k.color[0], k.color[1], k.color[2]);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(k.val, x + kw / 2, y + 7, { align: 'center' });
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text(k.label, x + kw / 2, y + 11.5, { align: 'center' });
  });
  y += 20;

  // 1. Vehicle Presentation
  sectionTitle(1, isFr ? 'Présentation du véhicule' : 'Vehicle presentation');
  doc.text(
    `${vehicle.make} ${vehicle.model} (${vehicle.year}) — ID: ${vehicle.vehicle_id} · ${isFr ? 'Immat.' : 'Plate'}: ${vehicle.plate_number} (${isFr ? 'fictif' : 'fictional'})`,
    margin,
    y
  );
  y += 5;
  doc.text(`VIN (${isFr ? 'donnée personnelle fictive' : 'fictional personal data'}): ${vehicle.VIN}`, margin, y);
  y += 5;
  if (accident) {
    doc.text(
      `${isFr ? 'Accident lié' : 'Linked accident'}: ${accident.reference} | ${accident.date} | ${t.severity[accident.severity]} | ${accident.location}`,
      margin,
      y
    );
    y += 5;
    const lines = doc.splitTextToSize(isFr ? accident.summary_fr : accident.summary_en, pageW - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.2 + 3;
  } else {
    doc.text(isFr ? 'Aucun dossier d’accident lié à cette inspection autonome.' : 'No accident case linked to this standalone inspection.', margin, y);
    y += 7;
  }

  // 2. Technical characteristics
  sectionTitle(2, isFr ? 'Caractéristiques techniques' : 'Technical characteristics');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    head: [[isFr ? 'Attribut' : 'Attribute', isFr ? 'Valeur' : 'Value', isFr ? 'Attribut' : 'Attribute', isFr ? 'Valeur' : 'Value']],
    body: [
      [isFr ? 'Marque / Modèle' : 'Make / Model', `${vehicle.make} ${vehicle.model}`, isFr ? 'Année' : 'Year', String(vehicle.year)],
      [isFr ? 'Carburant' : 'Fuel', vehicle.fuel, isFr ? 'Motorisation' : 'Engine type', vehicle.engine_type],
      [isFr ? 'Boîte' : 'Transmission', vehicle.transmission, isFr ? 'Kilométrage' : 'Mileage', `${vehicle.mileage.toLocaleString('fr-FR')} km`],
      [isFr ? 'Puissance' : 'Power', vehicle.power, isFr ? 'Cylindrée' : 'Displacement', vehicle.displacement],
      [isFr ? 'Type' : 'Vehicle type', vehicle.vehicle_type, isFr ? 'Masse' : 'Weight', `${vehicle.weight} kg`],
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // 3. Mechanical condition
  sectionTitle(3, isFr ? 'État mécanique et fonctionnel (17 zones)' : 'Mechanical & system condition (17 zones)');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    styles: { fontSize: 7.4, cellPadding: 2 },
    headStyles: { fillColor: [14, 116, 144], textColor: 255 },
    head: [[
      isFr ? 'Zone / Organe' : 'Part / Zone',
      isFr ? 'Système' : 'System',
      isFr ? 'Statut (icône + texte)' : 'Status',
      isFr ? 'Mesure' : 'Reading',
      isFr ? 'Date contrôle' : 'Inspection',
    ]],
    body: conditions.map((c) => {
      const symbol = c.status === 'Poor' ? '[X] ' : c.status === 'Moderate' ? '[!] ' : c.status === 'Good' ? '[OK] ' : '[?] ';
      return [
        isFr ? c.label_fr : c.label_en,
        t.systems[c.system] || c.system,
        symbol + t.status[c.status],
        c.measured_value ? `${c.measured_value} ${c.unit || ''}`.trim() : '—',
        c.inspection_date,
      ];
    }),
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 2) {
        const raw = String(data.cell.raw || '');
        if (raw.startsWith('[X]')) data.cell.styles.textColor = [220, 38, 38];
        else if (raw.startsWith('[!]')) data.cell.styles.textColor = [180, 83, 9];
        else if (raw.startsWith('[OK]')) data.cell.styles.textColor = [22, 163, 74];
        else data.cell.styles.textColor = [100, 116, 139];
      }
    },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // 4. Electronic diagnostics
  sectionTitle(4, isFr ? 'Diagnostics électroniques (codes OBD-II)' : 'Electronic diagnostics (OBD-II)');
  if (faults.length === 0) {
    doc.text(isFr ? 'Aucun code défaut OBD-II actif enregistré.' : 'No active OBD-II fault codes recorded.', margin, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255 },
      head: [['Code', isFr ? 'Système' : 'System', isFr ? 'Description' : 'Description', isFr ? 'Gravité' : 'Severity', 'Date']],
      body: faults.map((f) => [
        f.code,
        t.systems[f.system] || f.system,
        isFr ? f.description_fr : f.description_en,
        t.faultSeverity[f.severity],
        f.recorded_at,
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  // 5. Warnings before the crash
  sectionTitle(5, isFr ? 'Alertes et voyants avant l’accident' : 'Warnings before the crash');
  if (warnings.length === 0) {
    doc.text(
      isFr ? 'Aucune alerte tableau de bord pré-accident enregistrée.' : 'No pre-crash dashboard warnings recorded.',
      margin,
      y
    );
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [180, 83, 9], textColor: 255 },
      head: [[isFr ? 'Type' : 'Type', isFr ? 'Horodatage' : 'Timestamp', isFr ? 'Détail' : 'Details', 'Source']],
      body: warnings.map((w) => [
        w.warning_type,
        w.timestamp.slice(0, 16).replace('T', ' '),
        isFr ? w.details_fr : w.details_en,
        t.origins[w.source] || w.source,
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  // 6. Charts and analyses (vector bar distribution)
  sectionTitle(6, isFr ? 'Graphiques et analyses synthétiques' : 'Charts and analyses');
  checkPage(34);
  const totalParts = Math.max(conditions.length, 1);
  const bars = [
    { label: t.status.Good, count: summary.good, color: [34, 197, 94] },
    { label: t.status.Moderate, count: summary.moderate, color: [245, 158, 11] },
    { label: t.status.Poor, count: summary.poor, color: [239, 68, 68] },
    { label: t.status['No data'], count: summary.nodata, color: [148, 163, 184] },
  ];
  const barMaxW = pageW - margin * 2 - 55;
  bars.forEach((b) => {
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text(`${b.label}`, margin, y + 3.8);
    doc.setFillColor(241, 245, 249);
    doc.rect(margin + 32, y, barMaxW, 5, 'F');
    const bw = (b.count / totalParts) * barMaxW;
    doc.setFillColor(b.color[0], b.color[1], b.color[2]);
    if (bw > 0) doc.rect(margin + 32, y, bw, 5, 'F');
    doc.text(`${b.count} (${Math.round((b.count / totalParts) * 100)}%)`, margin + 35 + barMaxW, y + 3.8);
    y += 7;
  });
  y += 3;

  // 7. Anomalies identified
  sectionTitle(7, isFr ? 'Anomalies identifiées (critiques & modérées)' : 'Anomalies identified (poor & moderate)');
  const anomalies = conditions.filter((c) => c.status === 'Poor' || c.status === 'Moderate');
  if (anomalies.length === 0) {
    doc.text(isFr ? 'Aucune anomalie critique ou modérée relevée.' : 'No critical or moderate anomalies recorded.', margin, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      styles: { fontSize: 7.4, cellPadding: 2 },
      headStyles: { fillColor: [239, 68, 68], textColor: 255 },
      head: [[
        isFr ? 'Pièce' : 'Part',
        isFr ? 'Statut' : 'Status',
        isFr ? 'Constat' : 'Observation',
        isFr ? 'Effet possible (non causal)' : 'Possible effect (non-causal)',
      ]],
      body: anomalies.map((a) => [
        isFr ? a.label_fr : a.label_en,
        t.status[a.status],
        isFr ? a.notes_fr : a.notes_en,
        isFr ? a.possible_effect_fr : a.possible_effect_en,
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  // 8. Sources and provenance
  sectionTitle(8, isFr ? 'Sources et provenance des données' : 'Sources and provenance');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    styles: { fontSize: 7.8, cellPadding: 2 },
    headStyles: { fillColor: [51, 65, 85], textColor: 255 },
    head: [[isFr ? 'Origine' : 'Origin', isFr ? 'Fiabilité' : 'Reliability', isFr ? 'Nb enregistrements' : 'Records']],
    body: provenance.map((p) => [
      t.origins[p.origin] || p.origin,
      t.reliability[p.reliability],
      String(p.count),
    ]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // Also include recent history summary under sources/context if space permits
  if (history.length > 0) {
    checkPage(18);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(isFr ? 'Historique technique récent :' : 'Recent technical history:', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    history.slice(0, 4).forEach((h) => {
      checkPage(6);
      doc.text(`• ${h.date} — ${h.type.toUpperCase()} (${h.result}) : ${isFr ? h.notes_fr : h.notes_en}`, margin + 2, y);
      y += 4.5;
    });
    y += 3;
  }

  // 9. Limits of the analysis
  sectionTitle(9, isFr ? 'Limites de l’analyse et éthique' : 'Limits of the analysis and ethics');
  const limits = isFr
    ? [
        '• Les résultats présentés constituent des associations observées et ne prouvent en aucun cas un lien causal avec l’accident.',
        '• Les statuts automatiques (Bon / Modéré / Critique) sont une aide à la décision destinée à l’analyste humain.',
        '• Les identifiants véhicule (VIN, immatriculation) sont des données personnelles : une application réelle exige authentification, contrôle d’accès et journalisation.',
        '• Toutes les données de ce rapport sont entièrement fictives et générées à des fins de démonstration (Équipe 3, périmètre autonome).',
      ]
    : [
        '• Findings are observed associations, never proof that a technical anomaly caused the accident.',
        '• Automated statuses (Good / Moderate / Poor) are an aid for the analyst, who validates the final conclusion.',
        '• Vehicle identifiers (VIN, license plate) are personal data: a real deployment requires login, access control and audit logging.',
        '• All data in this report is entirely fictional and generated for demonstration purposes (Team 3, standalone scope).',
      ];
  limits.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, pageW - margin * 2);
    checkPage(wrapped.length * 4.5 + 2);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.3 + 1.5;
  });
  y += 3;

  // 10. Conclusion
  sectionTitle(10, isFr ? 'Conclusion' : 'Conclusion');
  const concl = isFr
    ? `Sur les ${conditions.length} zones techniques inspectées pour le véhicule ${vehicle.make} ${vehicle.model} (${vehicle.year}), ${summary.poor} zone(s) critique(s) (rouge), ${summary.moderate} zone(s) modérée(s) (orange) et ${summary.faults} code(s) défaut OBD-II ont été relevés avant l’événement. Ces éléments orientent les vérifications techniques prioritaires sans établir de causalité définitive. Validation requise par un expert humain.`
    : `Across the ${conditions.length} technical zones inspected for the ${vehicle.make} ${vehicle.model} (${vehicle.year}), ${summary.poor} critical (red) zone(s), ${summary.moderate} moderate (orange) zone(s) and ${summary.faults} OBD-II fault code(s) were recorded prior to the event. These findings guide priority technical verification without establishing definitive causation. Final validation by a human expert is required.`;
  const cLines = doc.splitTextToSize(concl, pageW - margin * 2);
  checkPage(cLines.length * 4.8 + 8);
  doc.text(cLines, margin, y);

  const fileName = accident
    ? `Tachkhis_${accident.reference}_${vehicle.vehicle_id}.pdf`
    : `Tachkhis_${vehicle.vehicle_id}.pdf`;
  doc.save(fileName);
}
