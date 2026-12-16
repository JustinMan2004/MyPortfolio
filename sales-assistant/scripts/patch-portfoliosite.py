import sys, json, re, pathlib, hashlib
site = pathlib.Path(sys.argv[1]); data = json.load(open(sys.argv[2]))
old = site / 'assets/index-s619cbac61.js'
s = old.read_text(encoding='utf-8'); d = json.JSONDecoder()
def arr(marker):
    i = s.index(marker); a = s.index('[', i); obj, end = d.raw_decode(s, a); return a, end, obj
dump = lambda o: json.dumps(o, ensure_ascii=False)
sp = data['sprint']
sp['selfEvaluation'][0]['argument'] = 'Deze sprint heb ik de focus niet op LU1 gelegd.'
stories = data['stories']
ctx = ['Feedback uit sprint 6 en de Show & Grow: de AI-oplossingen werkten, maar moesten professioneler en praktischer inzetbaar worden. De leadbeoordelaar en de gespreksvoorbereider stonden nog los van elkaar.',
       'Feedback uit sprint 6: meer aandacht voor privacy en ethiek, zoals waar gegevens worden opgeslagen en wat er naar AI gaat.',
       'Een accountmanager moet de AI-uitkomsten kunnen controleren en zelf de beslissing nemen. Ik heb in deze sprint geen toegang tot Jan Zandbergen.']
appr = ['Met Claude Code een opdracht in 20 fases uitgevoerd. De eerste versie simuleerde de AI; die heb ik afgekeurd en met een correctieopdracht laten vervangen door echte koppelingen: een kopie van mijn Make-scenario (origineel ongewijzigd) en een AI-route via de ingebouwde Claude van Make.',
        'Privacy in de app ingebouwd: allowlist per AI-doel, automatisch verwijderen van e-mail/telefoon/IBAN, overzicht van wat wel en nooit naar AI gaat, versleutelde opslag, inloggen per gebruiker en verwijderen/exporteren.',
        'Menselijke beoordeling (goedkeuren, aanpassen met reden, afwijzen), zichtbare opbouw van de score, bronnen bij opgezochte gegevens en eerlijke meldingen als iets niet gevonden is.']
outc = ['Eén app "Jan Zandbergen | Sales Assistant" voor importeren, beoordelen, gesprek voorbereiden en CRM. 81 van 81 geautomatiseerde tests slagen. Een geslaagde echte run van begin tot eind is nog niet aangetoond.',
        'Alle privacytests slagen (allowlist, redactie, toegang, versleuteling). Voor echt gebruik zijn nog een verwerkersovereenkomst en DPIA-afweging nodig.',
        'Controle en aanpassen werken in de app. De praktijktest met een accountmanager is nog niet uitgevoerd; 16/20 (80%) uit sprint 6 blijft de nulmeting.']
for st, c, a, o in zip(stories, ctx, appr, outc):
    st.update(context=c, approachOrUserStory=a, outcomeOrConclusion=o, status='Afgerond' if st['id'] != 's7-us3' else st['status'])
    st.pop('status') if st['status'] not in ('Afgerond',) else None
ev = data['evidence']
# 1. sprints: vervang sprint 7-placeholder
a, e, J = arr('Jc=[{"number"')
J = [sp if o['number'] == 7 else o for o in J]
s = s[:a] + dump(J) + s[e:]
# 2. stories en 3. bewijs aanvullen
for marker, extra, key in (('Yx=[{"id"', stories, 'id'), ('Vx=[{"id"', ev, 'id')):
    a, e, A = arr(marker)
    A = [o for o in A if o.get('sprintNumber') != 7 or not str(o.get(key, '')).startswith('s7-')] + extra
    s = s[:a] + dump(A) + s[e:]
h = hashlib.sha256(s.encode()).hexdigest()[:8]
new = f'index-{h}.js'
(site / 'assets' / new).write_text(s, encoding='utf-8'); old.unlink()
idx = site / 'index.html'; idx.write_text(idx.read_text().replace('index-s619cbac61.js', new))
print('nieuw bestand', new)
