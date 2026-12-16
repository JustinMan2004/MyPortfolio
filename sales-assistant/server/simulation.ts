/**
 * SIMULATIE – geen AI. Bootst de classificatie van Claude na met eenvoudige trefwoorden,
 * zodat de hele keten (filter -> classificatie -> vaste regels -> resultaat) zonder externe dienst
 * te demonstreren en te testen is. Uitkomsten worden overal gemarkeerd als "Simulatie".
 */
import type { Classification } from '../shared/types';

const has = (t: string, re: RegExp) => re.test(t);

function firstNumber(t: string, words: string): number | null {
  const re = new RegExp(`(\\d[\\d.]*)\\s*(?:\\w+\\s)?\\w*(?:${words})`, 'i');
  const m = t.match(re);
  return m ? Number(m[1].replace(/\./g, '')) : null;
}

export function simulateClassification(p: Record<string, string>): Classification {
  const val = (k: string) => (p[k] && p[k] !== 'Onbekend' ? p[k] : '');
  const t = [val('branche'), val('type_klant'), val('opmerking')].join(' ').toLowerCase();
  const omvang = val('omvang').toLowerCase();
  const all = t + ' ' + omvang;

  const locaties = firstNumber(omvang, 'vestiging|locatie|winkel|filia|restaurant|hotel|depot|magazijn|koelhuis|outlet');
  const klanten = firstNumber(omvang, 'klant|verkooppunt|afnemer');
  const keten = has(all, /keten|filialen|vestigingen/) || (locaties ?? 0) >= 2;

  const typeVan = (x: string): string => {
    if (has(x, /drogist|parfum|tankstation/)) return 'nonfood_klein_voedingsschap';
    if (has(x, /sport|kleding|fiets|elektronica|bouwmarkt|meubel|speelgoed|textiel/)) return 'nonfood';
    if (has(x, /vlees|gevogelte|poelier|slachterij|meat/) && has(x, /handel|import|distribu|groothandel|trade/)) return 'vleeshandel';
    if (has(x, /groothandel|cash|foodservice|distribu|wholesale/)) return 'groothandel';
    if (has(x, /restaurant|hotel|catering|fastfood|horeca|lunchroom|tapas|bar\b/)) return keten ? 'horeca_keten' : 'horeca_los';
    if (has(x, /supermarkt|retail|winkel|delicatesse|slagerij/)) return keten ? 'retail_keten' : 'retail_los';
    if (has(x, /producent|fabrikant|verwerk|industrie|productie/)) return 'voedingsindustrie';
    return 'onbekend';
  };
  // Eerst branche en type klant; alleen als dat niets oplevert ook de opmerking.
  let bt = typeVan([val('branche'), val('type_klant')].join(' ').toLowerCase());
  if (bt === 'onbekend') bt = typeVan(t);

  const ko = bt === 'nonfood' || bt === 'nonfood_klein_voedingsschap';
  const vlees = has(all, /vlees|gevogelte|kip|diepvries/);
  const ink = has(all, /import|distribu|bezorg|levert .*aan (horeca|restaurants|instellingen)|eigen distributie/) && (vlees || bt === 'groothandel');

  const ingevuld = [val('branche'), val('type_klant'), val('omvang')].filter(Boolean).length;
  const ontbreekt: string[] = [];
  if (locaties === null && klanten === null) ontbreekt.push('omvang (aantal locaties of klanten)');
  if (!vlees) ontbreekt.push('assortiment (vlees/kip)');
  if (!val('website')) ontbreekt.push('website');
  ontbreekt.push('inkoopcontact');

  return {
    bedrijfstype: bt,
    knock_out: ko ? 'ja' : 'nee',
    knock_out_reden: ko ? 'Geen voeding als kernactiviteit (simulatie).' : '',
    aantal_locaties: locaties ?? 'Onbekend',
    aantal_klanten: klanten ?? 'Onbekend',
    vlees_of_kip_genoemd: vlees ? 'ja' : 'nee',
    inkoopaanwijzing: ink ? 'ja' : 'nee',
    inkoopaanwijzing_tekst: ink ? 'Trefwoord in branche/opmerking (simulatie).' : '',
    onderbouwing: `SIMULATIE: ingedeeld als "${bt}" op basis van trefwoorden in branche, type klant en omvang. Geen AI gebruikt.`,
    bronnen: [val('bron'), val('website')].filter(Boolean).join(', ') || 'Onbekend',
    zekerheid: ingevuld === 3 ? 'hoog' : ingevuld === 2 ? 'middel' : 'laag',
    ontbrekende_informatie: ontbreekt.length === 1 ? 'Geen' : ontbreekt.join(', '),
  };
}
