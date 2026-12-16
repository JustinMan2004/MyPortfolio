/**
 * FICTIEVE demonstratiegegevens. Alle bedrijven, namen, websites (.example) en nummers zijn verzonnen.
 * Websites gebruiken het gereserveerde domein .example (RFC 2606); telefoonnummers zijn fictief.
 */
export interface DemoLead {
  externalId: string;
  bedrijfsnaam: string; branche: string; land: string; typeKlant: string; omvang: string; website: string; opmerking: string; bron: string;
  contactpersoon?: string; functie?: string; email?: string; telefoon?: string; notities?: string;
  scenario?: string;
}

export const DEMO_LEADS: DemoLead[] = [
  { externalId: 'D-01', bedrijfsnaam: 'Noordkade Foodservice B.V.', branche: 'Foodservice-groothandel', land: 'Nederland', typeKlant: 'Groothandel', omvang: '6 vestigingen, ongeveer 2.400 horecaklanten', website: 'noordkade-foodservice.example', opmerking: 'Levert vlees, kip en diepvries aan horeca; eigen distributie.', bron: 'Fictieve beurslijst', functie: 'Inkoper vers', scenario: 'Interessante lead' },
  { externalId: 'D-02', bedrijfsnaam: 'Gevogelte Import Rijnmond', branche: 'Import en distributie van gevogelte', land: 'Nederland', typeKlant: 'Vleeshandel', omvang: '2 koelhuizen, 350 klanten', website: 'gevogelte-rijnmond.example', opmerking: 'Importeur van gevogelte en diepvrieskip.', bron: 'Fictieve beurslijst' },
  { externalId: 'D-03', bedrijfsnaam: 'Brasserie De Oude Haven', branche: 'Restaurant', land: 'Nederland', typeKlant: 'Horeca', omvang: '1 restaurant', website: 'oudehaven-brasserie.example', opmerking: 'Klein restaurant met lunchkaart.', bron: 'Fictieve website', scenario: 'Minder interessante lead' },
  { externalId: 'D-04', bedrijfsnaam: 'Fietsenhuis Kortrijk', branche: 'Fietsen en onderdelen', land: 'België', typeKlant: 'Retail', omvang: '3 winkels', website: 'fietsenhuis-kortrijk.example', opmerking: 'Verkoopt fietsen en accessoires.', bron: 'Fictieve website', scenario: 'Knock-out (geen voeding)' },
  { externalId: 'D-05', bedrijfsnaam: 'Delimarkt Zuid', branche: '', land: 'Duitsland', typeKlant: '', omvang: '', website: '', opmerking: '', bron: 'Fictief visitekaartje', scenario: 'Onvoldoende informatie' },
  { externalId: 'D-06', bedrijfsnaam: 'Hotelgroep Alpenblick', branche: 'Hotels en catering', land: 'Zwitserland', typeKlant: 'Horeca', omvang: '', website: 'alpenblick-hotels.example', opmerking: 'Hotelketen met eigen restaurants.', bron: 'Fictieve beurslijst', scenario: 'Ontbrekende gegevens (omvang)' },
  { externalId: 'D-07', bedrijfsnaam: 'Mercado Sol Distribución S.L.', branche: 'Cash & carry', land: 'Spanje', typeKlant: 'Groothandel', omvang: '14 vestigingen', website: 'mercadosol.example', opmerking: 'Breed foodassortiment inclusief vers vlees.', bron: 'Fictieve beurslijst' },
  { externalId: 'D-08', bedrijfsnaam: 'Kwartier Supermarkten', branche: 'Supermarktketen', land: 'België', typeKlant: 'Retail', omvang: '42 winkels', website: 'kwartier-super.example', opmerking: 'Regionale supermarktketen met vleesafdeling.', bron: 'Fictieve website' },
  { externalId: 'D-09', bedrijfsnaam: 'Burgerij Snackketen', branche: 'Fastfood', land: 'Polen', typeKlant: 'Horeca', omvang: '25 restaurants', website: 'burgerij-snack.example', opmerking: 'Fastfoodketen met kipburgers en wraps.', bron: 'Fictieve beurslijst' },
  { externalId: 'D-10', bedrijfsnaam: 'Lakeside Catering Ltd', branche: 'Catering', land: 'Verenigd Koninkrijk', typeKlant: 'Horeca', omvang: '1 centrale keuken, 120 klanten', website: 'lakeside-catering.example', opmerking: 'Bedrijfscatering voor kantoren.', bron: 'Fictieve website' },
  { externalId: 'D-11', bedrijfsnaam: 'Drogisterij Lindeboom', branche: 'Drogisterij', land: 'Nederland', typeKlant: 'Retail', omvang: '9 winkels', website: 'lindeboom-drogist.example', opmerking: 'Verzorging en een klein schap snacks.', bron: 'Fictieve website' },
  { externalId: 'D-12', bedrijfsnaam: 'Maaltijdfabriek Oost', branche: 'Producent kant-en-klaarmaaltijden', land: 'Nederland', typeKlant: 'Industrie', omvang: '1 productielocatie, 60 klanten', website: 'maaltijdfabriek-oost.example', opmerking: 'Produceert maaltijden met kip voor retail.', bron: 'Fictieve beurslijst' },
  { externalId: 'D-13', bedrijfsnaam: 'Adriatic Foods d.o.o.', branche: 'Foodservice-distributeur', land: 'Kroatië', typeKlant: 'Groothandel', omvang: '3 depots, 900 klanten', website: 'adriatic-foods.example', opmerking: 'Distributeur voor hotels aan de kust.', bron: 'Fictieve beurslijst' },
  { externalId: 'D-14', bedrijfsnaam: 'Slagerij en Traiteur Vermeulen', branche: 'Slagerij', land: 'België', typeKlant: 'Retail', omvang: '1 winkel', website: 'traiteur-vermeulen.example', opmerking: 'Ambachtelijke slagerij met traiteur.', bron: 'Fictieve website' },
  { externalId: 'D-15', bedrijfsnaam: 'Nordic Grill Restaurants', branche: 'Restaurantketen', land: 'Zweden', typeKlant: 'Horeca', omvang: '8 restaurants', website: 'nordic-grill.example', opmerking: 'Grillrestaurants met kip op de kaart.', bron: 'Fictieve beurslijst' },
  { externalId: 'D-16', bedrijfsnaam: 'Sportpunt Alkmaar', branche: 'Sportartikelen', land: 'Nederland', typeKlant: 'Retail', omvang: '2 winkels', website: 'sportpunt-alkmaar.example', opmerking: '', bron: 'Fictieve website' },
  { externalId: 'D-17', bedrijfsnaam: 'Eurofrost Logistik GmbH', branche: 'Diepvriesgroothandel', land: 'Duitsland', typeKlant: 'Groothandel', omvang: '4 vestigingen, 1.500 klanten', website: 'eurofrost-logistik.example', opmerking: 'Levert diepvries aan horeca en instellingen. Contactpersoon: Pieter Voorbeeld, tel. 06-12345678, pieter@eurofrost-logistik.example', bron: 'Fictieve beurslijst', scenario: 'Fictieve contactgegevens in vrije tekst (moeten gefilterd worden)' },
  { externalId: 'D-18', bedrijfsnaam: 'Tapas Bar La Plaza', branche: 'Tapasbar', land: 'Spanje', typeKlant: 'Horeca', omvang: '2 locaties', website: 'laplaza-tapas.example', opmerking: '', bron: 'Fictieve website' },
  { externalId: 'D-19', bedrijfsnaam: 'Marché Frais Distribution', branche: 'Groothandel vers', land: 'Frankrijk', typeKlant: 'Groothandel', omvang: '11 vestigingen', website: 'marchefrais.example', opmerking: 'Vers vlees, gevogelte en zuivel voor restaurants.', bron: 'Fictieve beurslijst', scenario: 'Menselijke correctie' },
  { externalId: 'D-20', bedrijfsnaam: 'Stadskantine Utrecht', branche: 'Bedrijfsrestaurant', land: 'Nederland', typeKlant: 'Horeca', omvang: '1 locatie', website: 'stadskantine.example', opmerking: 'Lunch voor medewerkers van één kantoorgebouw.', bron: 'Fictieve website' },
  { externalId: 'D-21', bedrijfsnaam: 'Balkan Meat Trade', branche: 'Vleesgroothandel', land: 'Servië', typeKlant: 'Vleeshandel', omvang: '1 magazijn, 200 klanten', website: 'balkan-meat.example', opmerking: 'Handel in vlees en gevogelte.', bron: 'Fictieve beurslijst', scenario: 'Gesprek voorbereid' },
  { externalId: 'D-22', bedrijfsnaam: 'Noordkade Foodservice BV', branche: 'Foodservice-groothandel', land: 'Nederland', typeKlant: 'Groothandel', omvang: '6 vestigingen', website: 'https://www.noordkade-foodservice.example/', opmerking: 'Dubbele invoer van D-01.', bron: 'Fictieve beurslijst', scenario: 'Dubbele lead' },
];

export const DEMO_BANNER = 'Demonstratiemodus - uitsluitend fictieve gegevens.';
