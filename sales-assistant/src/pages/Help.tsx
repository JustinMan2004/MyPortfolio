import { Card, LabelBadge, PageHeader, StatusBadge } from '../ui';
import type { AssessmentStatus } from '../../shared/types';

const STATUS_UITLEG: [AssessmentStatus, string][] = [
  ['nog_niet_beoordeeld', 'De lead is nog niet aangeboden voor beoordeling.'],
  ['klaar_voor_beoordeling', 'De gegevens zijn gecontroleerd en kunnen naar de leadbeoordelaar.'],
  ['in_behandeling', 'De lead wordt nu beoordeeld. Het scherm ververst vanzelf.'],
  ['beoordeeld', 'Er is een uitkomst. Controleer die en keur goed, pas aan of wijs af.'],
  ['controle_nodig', 'Jij moet iets bekijken: mogelijke persoonsgegevens, ontbrekende kerngegevens (AANVULLEN) of een onvolledige AI-classificatie (CONTROLEREN).'],
  ['verwerking_mislukt', 'Er ging iets mis bij Make of Claude. Je kunt alleen de mislukte leads opnieuw versturen.'],
];

export default function Help() {
  return (
    <>
      <PageHeader title="Help" subtitle="Korte uitleg. De volledige gebruikershandleiding staat in docs/10-gebruikershandleiding.md." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Zo werkt het in vier stappen">
          <ol className="list-inside list-decimal space-y-2 text-sm">
            <li><strong>Toevoegen</strong>: voeg een bedrijf toe op naam of website (de app zoekt openbare informatie op die jij controleert), of importeer een Excel- of CSV-bestand.</li>
            <li><strong>Beoordelen</strong>: selecteer leads en klik Laten beoordelen. Je ziet vooraf precies welke gegevens worden verstuurd.</li>
            <li><strong>Controleren</strong>: open een lead, bekijk AI-inschatting en vaste regels, en keur goed, pas aan of wijs af (met reden).</li>
            <li><strong>Opvolgen</strong>: bereid het gesprek voor, leg notities en contactmomenten vast en plan vervolgacties.</li>
          </ol>
        </Card>
        <Card title="Wie bepaalt de score?">
          <p className="text-sm">Claude <strong>classificeert</strong> alleen (bijvoorbeeld: soort bedrijf, aantal locaties, wordt vlees of kip genoemd). De <strong>score en het label</strong> komen uit vaste rekenregels, dezelfde als in de leadbeoordelaar van sprint 6. Jij neemt de uiteindelijke beslissing.</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-center gap-2"><LabelBadge label="WARM" /> hoge prioriteit: binnen twee weken contact opnemen.</li>
            <li className="flex items-center gap-2"><LabelBadge label="TWIJFEL" /> gemiddelde prioriteit: jij beslist, eerst navragen.</li>
            <li className="flex items-center gap-2"><LabelBadge label="KOUD" /> lage prioriteit of knock-out.</li>
          </ul>
        </Card>
        <Card title="Beoordelingsstatussen">
          <dl className="space-y-2 text-sm">{STATUS_UITLEG.map(([s, t]) => <div key={s}><dt><StatusBadge status={s} /></dt><dd className="ml-5 text-slate-700">{t}</dd></div>)}</dl>
        </Card>
        <Card title="Echte koppelingen, geen simulatie">
          <p className="text-sm">Een score komt alleen uit de echte leadbeoordelaar in Make.com (Claude classificeert, vaste regels rekenen). Is die koppeling nog niet ingesteld, dan zie je "Beoordeling nog niet uitgevoerd" en nooit een geschatte of willekeurige score. Bij "Opbouw van de leadscore" zie je per criterium de classificatie, de rekenregel en de punten.</p>
          <p className="mt-2 text-sm">Dit is een praktijkcase van een student, geen officieel product van Jan Zandbergen. Contactgegevens kunnen voorbeeldgegevens zijn: gebruik ze niet om personen te benaderen.</p>
          <p className="mt-2 text-sm">Commerciële statussen (Nieuw, Interessant, Gesprek gepland, enzovoort) staan los van het AI-label: die beheer je zelf.</p>
        </Card>
        <Card title="Privacy in het kort">
          <ul className="list-inside list-disc space-y-1 text-sm">
            <li>Contactpersoon, e-mail, telefoon en interne notities gaan nooit naar AI.</li>
            <li>Zet geen namen of contactgegevens in de bedrijfsvelden (zoals de opmerking). Gebeurt dat toch, dan blokkeert de app de verzending tot je het controleert.</li>
            <li>Bij Instellingen kun je al je gegevens exporteren of verwijderen en de bewaartermijn instellen.</li>
          </ul>
        </Card>
        <Card title="Toetsenbord">
          <ul className="list-inside list-disc space-y-1 text-sm"><li>Tab en Shift+Tab: naar het volgende of vorige element.</li><li>Enter of spatie: knop activeren of vakje aanvinken.</li><li>Escape: venster sluiten.</li><li>Eerste Tab op een pagina: "Naar de inhoud".</li></ul>
        </Card>
      </div>
    </>
  );
}
