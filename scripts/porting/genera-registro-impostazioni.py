# Genera il registro delle Impostazioni dalla vecchia app (sets.json estratto da index.html) e le chiavi i18n it/en.
import json, re, sys, collections
SRC = sys.argv[1]  # sets.json estratto dalla vecchia app
d = json.load(open(SRC, encoding='utf-8'))

SECTIONS = [
  ('cat', 'Gestione categorie', 'Category management'),
  ('rip', 'Ripasso', 'Review'),
  ('ver', 'Versioni delle carte', 'Card versions'),
  ('es', 'Esercizi', 'Exercises'),
  ('scr', 'Scrittura', 'Writing'),
  ('asp', 'Aspetto', 'Appearance'),
  ('aud', 'Audio', 'Audio'),
  ('ges', 'Gesti e tastiera', 'Gestures and keyboard'),
  ('dati', 'Dati e sincronizzazione', 'Data and sync'),
  ('ai', 'Bozze e AI', 'Drafts and AI'),
  ('adv', 'Avanzate', 'Advanced'),
]

# Traduzioni inglesi (etichetta, spiegazione) per chiave della vecchia app.
EN = {
 'newPerDay': ('New cards per day', 'How many new cards (new words or new versions) at most each day.'),
 'revPerDay': ('Reviews per day', 'Daily review cap. If you reach it often, overdue reviews pile up.'),
 'ret': ('Desired retention', 'Chance of remembering a card when it comes back. Higher means more frequent reviews.'),
 'wrMax': ('Words to practise', 'How many weak words at most go into the Writing section message.'),
 'wrLen': ('Text length', 'How many sentences to ask the AI for.'),
 'wrMix': ('Weight of words to practise', 'Share of the text words that must be among the words to practise; the rest are glue words.'),
 'wrGram': ('Vocabulary ↔ grammar', '0 = the text is only for vocabulary, 100 = only for grammar. It changes the message instructions, not the chosen words.'),
 'wrPanel': ('Turn on the writing panel', 'Panel to draw pinyin tones, under the card on phones and beside it on tablets or in landscape. Off, the section works as before.'),
 'tnMode': ('Panel mode', 'Tone only: you draw the tone of the syllables shown. Letters + tone: type the letters, then draw the tone. You can also switch with a swipe on the panel bar.'),
 'rvDraw': ('Draw tones', 'Panel inside the card, in review and infinite review (the switch on the card turns it on too): draw the tones or write the pinyin, and on Production and Listening cards the character first. «Check» suggests a rating.'),
 'rvWrite': ('Mandatory writing', 'In review the «Draw tones» panel is open on every card (the switch on the card closes it for that card only). See the translation (or hear the audio): write the character, then the tones.'),
 'pyReq': ('Require pinyin in production exercises', 'On: where you choose below, you must also write the pinyin with tones, with letters in the tone panel. In review (Listening cards) the panel opens by itself.'),
 'pyReqT': ('Pinyin required in', 'Exercises where «Require pinyin» applies. Usually all together.'),
 'infMode': ('Infinite review: card selection', 'Personalised: first the difficult words, then the oldest and recent errors, according to the statistics. Random: cards at random among those in the filters. It never changes classic review.'),
 'flt': ('Filter bar', 'Common filter for Statistics, review, infinite review and Writing: change it from the bar, not from here.'),
 'hskAuto': ('Automatic new words from the HSK list', 'When new words run out, the app adds the next ones from the HSK 3.0 list (all of HSK 1 first, then HSK 2…), within the daily new-card limit. Words you already have are not added again.'),
 'mixEvery': ('One new card every how many reviews', 'In a session new cards alternate with reviews.'),
 'spacing': ('Distance between versions of the same word', 'How many cards at least between two versions of the same word in the same session. 0 = no limit.'),
 'skillOrder': ('Unlock order of versions', 'A version unlocks after the previous one, in this order.'),
 'skillGap': ('Minimum days between one version and the next', 'A new version never arrives on the same day as the previous one.'),
 'dayStart': ('The study day starts at', 'When the day counts restart: those who study after midnight stay in the previous day.'),
 'sessionMax': ('Maximum session length (minutes)', 'After this continuous study time the app suggests a break. 0 = no limit.'),
 'excl': ('Categories excluded from sessions', 'Words of these categories do not enter review or exercises.'),
 'skills': ('Active versions', 'Each word is studied in several versions, each with its own review. Daily limits count card-versions: the same word in Recognition and Production counts as two cards.'),
 'faces': ('Card «{{name}}»: front and back', 'What to show besides {{main}} on the front and the character on the back.'),
 'imgAuto': ('Automatic images', 'On the back, in the deepening view and in the sheet a photo from Wikimedia Commons appears. Images stay only on this device and do not go to the cloud.'),
 'imgOffline': ('Images to prepare offline', 'More images stay ready offline, but use more space and more data on the first sync.'),
 'types': ('Active exercise types', 'Choice exercises use only the ticked types.'),
 'hskZoom': ('HSK grid: tile size', 'In Statistics, HSK words. Large tiles also show the pinyin.'),
 'sounds': ('Sounds', 'A short sound for the right answer and one for the wrong one, in Speedy match and in the Quiz.'),
 'choices': ('Wrong answers in choice questions', 'How many wrong alternatives (decoys) next to the right one.'),
 'exTime': ('Time to answer (seconds)', 'In choice questions, when time runs out the answer counts as wrong. 0 = no time limit.'),
 'flashMs': ('Duration of feedback in Match (milliseconds)', 'How long the two tiles stay coloured after an attempt.'),
 'ro.max': ('Reorder: words at most', 'Longer sentences are harder.'),
 'ro.decoys': ('Reorder: decoy tiles', 'Extra words that are not part of the sentence.'),
 'ro.py': ('Reorder: pinyin on the tiles', 'Helps read the words you do not know yet.'),
 'ro.it': ('Reorder: Italian translation as a hint', 'Shows the meaning of the sentence to rebuild.'),
 'theme': ('Theme', 'Light, dark, or follow the system.'),
 'accent': ('Accent colour', 'Colour of active buttons and highlights.'),
 'zhSize': ('Chinese character size on the card', 'Enlarge if the strokes are hard to tell apart.'),
 'density': ('Density', 'Compact shows more elements on screen.'),
 'motion': ('Animations', 'Reduced removes transitions (useful if they bother you). Automatic follows the system setting.'),
 'tones': ('Tone colours in pinyin', 'Each tone has its own colour: it helps remember it.'),
 'voice': ('Chinese voice', 'The available voices depend on the device.'),
 'rate': ('Voice speed', 'Slower helps tell the tones apart.'),
 'autoplay': ('Automatic playback', 'Says the word by itself when the chosen face appears. The Listening version always speaks on the front.'),
 'gest.lb': ('Gesture: drag towards bottom left', 'Rating given by this gesture.'),
 'gest.lt': ('Gesture: drag towards top left', 'Rating given by this gesture.'),
 'gest.rb': ('Gesture: drag towards bottom right', 'Rating given by this gesture.'),
 'gest.rt': ('Gesture: drag towards top right', 'Rating given by this gesture.'),
 'swipe': ('Gesture sensitivity', 'How far to drag the card to count as a rating: fewer pixels = more sensitive.'),
 'keys.1': ('Key: Rating 1 (did not know)', 'Tap the box and press the key to use.'),
 'keys.2': ('Key: Rating 2 (knew little)', 'Tap the box and press the key to use.'),
 'keys.3': ('Key: Rating 3 (fairly well)', 'Tap the box and press the key to use.'),
 'keys.4': ('Key: Rating 4 (easy)', 'Tap the box and press the key to use.'),
 'keys.flip': ('Key: Flip the card', 'Tap the box and press the key to use.'),
 'keys.undo': ('Key: Undo the last answer', 'Tap the box and press the key to use.'),
 'vibrate': ('Vibration', 'A short vibration at each rating, on phones that support it.'),
 'prompt': ('Prompt text for the AI', 'The text before the list of drafts when you press «Copy everything for the AI». The recommended one produces the format the app can read.'),
 'aiFmt': ('Format of the copied list', 'What to copy for each draft.'),
}
EN_OPT = {
 'tnMode': {'solo': 'Tone only', 'lettere': 'Letters + tone'},
 'infMode': {'cal': 'Personalised (follows the statistics)', 'rnd': 'Random'},
 'pyReqT': {'listening': 'Review: Listening cards', 'pinyin': 'Writing: pinyin text'},
 'dayStart': {},
 'types': {'match': 'Match the words', 'py': 'Pinyin', 'tone': 'Tones', 'tr': 'Characters → translation', 'sent': 'Translation → Chinese sentence'},
 'hskZoom': {'s': 'Small', 'm': 'Medium', 'l': 'Large'},
 'theme': {'auto': 'Automatic', 'light': 'Light', 'dark': 'Dark'},
 'accent': {'rosso': 'Red', 'blu': 'Blue', 'verde': 'Green', 'viola': 'Purple', 'arancio': 'Orange', 'ardesia': 'Slate'},
 'density': {'comoda': 'Comfortable', 'compatta': 'Compact'},
 'motion': {'auto': 'Automatic', 'ridotte': 'Reduced'},
 'tones': {'std': 'Standard', 'alto': 'High contrast', 'off': 'Off'},
 'autoplay': {'off': 'No', 'front': 'On the front', 'back': 'On the back'},
 'aiFmt': {'full': 'Character ; pinyin ; translation (what there is)', 'zh': 'Characters only'},
}
EN_OPT_GEST = {1: '1 · Did not know', 2: '2 · Knew little', 3: '3 · Fairly well', 4: '4 · Easy'}

def en_label_for(k):
    if k.startswith('faces.'):
        sk = k.split('.')[1]
        names = {'recognition': 'Recognition', 'production': 'Production', 'pinyin': 'Pinyin', 'listening': 'Listening'}
        mains = {'recognition': 'character', 'production': 'translation', 'pinyin': 'character', 'listening': 'audio only'}
        return ('Card «%s»: front and back' % names[sk], 'What to show besides %s on the front and the character on the back.' % mains[sk])
    return EN.get(k)

def key_safe(k):
    return k.replace('.', '_')

reg = []
it_keys = collections.OrderedDict()
en_keys = collections.OrderedDict()
missing = []
for x in d:
    k = x['k']
    if k == 'flt':
        pass
    if k.startswith('faces.'):
        sk = k.split('.')[1]
        t_it = (x['l'], x['h'])
        t_en = en_label_for(k)
        if not t_en:
            missing.append(k)
    else:
        t_it = (x['l'], x['h'])
        t_en = en_label_for(k)
        if not t_en:
            missing.append(k)
    sid = key_safe(k)
    it_keys['settings.reg.%s.l' % sid] = t_it[0]
    it_keys['settings.reg.%s.h' % sid] = t_it[1]
    if t_en:
        en_keys['settings.reg.%s.l' % sid] = t_en[0]
        en_keys['settings.reg.%s.h' % sid] = t_en[1]
    o = x.get('o')
    if o:
        for v, lab in o:
            vid = str(v)
            it_keys['settings.opt.%s.%s' % (sid, vid)] = lab
            if k in EN_OPT and vid in EN_OPT[k]:
                en_keys['settings.opt.%s.%s' % (sid, vid)] = EN_OPT[k][vid]
            elif k.startswith('gest.') and isinstance(v, int):
                en_keys['settings.opt.%s.%s' % (sid, vid)] = EN_OPT_GEST[v]
            elif k == 'dayStart':
                en_keys['settings.opt.%s.%s' % (sid, vid)] = lab
            else:
                en_keys['settings.opt.%s.%s' % (sid, vid)] = lab
        if x['t'] == 'multi' or x['t'] == 'sel':
            pass
    reg.append({
        'k': k,
        's': x['s'],
        't': x['t'],
        'def': x['def'],
        'min': x.get('min'),
        'max': x.get('max'),
        'step': x.get('step'),
        'o': [v for v, _ in o] if o else None,
        'f': None,
        'tn': x.get('tn', 0),
    })

# formattatori (dal sorgente della vecchia app)
FMT = {
 'ret': 'percent', 'wrLen': 'frasi', 'wrMix': 'percentSuffix', 'wrGram': 'su100', 'imgOffline': 'immagini',
 'zhSize': 'percent', 'ro.max': 'parole', 'ro.decoys': 'esche', 'rate': 'speed', 'swipe': 'px',
}
for r in reg:
    if r['k'] in FMT:
        r['f'] = FMT[r['k']]

print('voci', len(reg), 'mancanti EN', missing)
json.dump(reg, open('/tmp/claude-0/registro.json', 'w'), ensure_ascii=False, indent=1)
json.dump(it_keys, open('/tmp/claude-0/it_keys.json', 'w'), ensure_ascii=False, indent=1)
json.dump(en_keys, open('/tmp/claude-0/en_keys.json', 'w'), ensure_ascii=False, indent=1)
