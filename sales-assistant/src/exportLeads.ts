import { safeCell } from '../shared/importing';
import { ASSESSMENT_STATUS_LABEL, COMMERCIAL_STATUS_LABEL } from '../shared/types';
import type { LeadView } from './types';

/** Exporteert leads naar Excel. Celwaarden worden beveiligd tegen formule-injectie. */
export async function exportLeadsXlsx(leads: LeadView[], includeCrm: boolean) {
  const XLSX = await import('xlsx');
  const head = ['Bedrijfsnaam', 'Branche', 'Land', 'Type klant', 'Omvang', 'Website', 'Opmerking', 'Bron', 'Label AI (regels)', 'Score', 'Status regels', 'Label na controle', 'Beoordelingsstatus', 'Commerciële status', 'Beoordeeld met'];
  if (includeCrm) head.push('Contactpersoon', 'Functie', 'E-mail', 'Telefoon', 'Interne notities');
  const rows = leads.map((l) => {
    const r = l.assessment?.result;
    const base = [l.company.bedrijfsnaam, l.company.branche, l.company.land, l.company.typeKlant, l.company.omvang, l.company.website, l.company.opmerking, l.company.bron,
      r?.label ?? '', r?.score ?? '', r?.status ?? '', l.assessment?.review ? l.finalLabel ?? 'afgewezen' : '', ASSESSMENT_STATUS_LABEL[l.assessmentStatus], COMMERCIAL_STATUS_LABEL[l.commercialStatus],
      l.assessment ? (l.assessment.mode === 'simulatie' ? 'Oude simulatie (geen AI)' : 'Make + Claude') : ''];
    if (includeCrm) base.push(l.crm.contactpersoon, l.crm.functie, l.crm.email, l.crm.telefoon, l.crm.interneNotities);
    return base.map((v) => (typeof v === 'number' ? v : safeCell(v)));
  });
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Leads');
  XLSX.writeFile(wb, `leads-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
