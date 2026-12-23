"""The lost books vault, the descent through Enoch, and street mode."""

# Where the books beyond the 66 were found and who kept them. By book code, or by section.
# found, kept by
VAULT_SECTIONS = {
    'Apocrypha': ('Never lost. Copied in Greek and Latin Bibles all along.', 'Catholic and Orthodox churches read most of these as Scripture.'),
    'Apostolic Fathers': ('Copied by monks, and in some early Bibles set after Revelation.', 'Loved by the early church as letters from the next generation, but not counted as Scripture.'),
    'Sayings & Gnostic': ('Most came out of the sand of Egypt in the last 150 years.', 'Kept by groups the wider church argued with. Buried or thrown away around the fourth century.'),
    'Infancy & Mary': ('Copied in hundreds of manuscripts through the Middle Ages.', 'Never Scripture anywhere, but much church art comes from them.'),
    'Passion & Pilate': ('Copied in Greek and Latin, and turned into plays.', 'Popular reading in the Middle Ages, never Scripture.'),
    'Acts': ('Kept in monasteries, often in pieces.', 'Read as adventure stories about the apostles. Church leaders warned about some of them.'),
    'Letters': ('Copied in Latin and Syriac, sometimes inside Bibles.', 'A few churches read one or two of these for a time.'),
    'Apocalypses': ('Kept in Greek, Slavonic, Syriac or Ethiopic copies.', 'Read by some early Christians. Dante knew the kind.'),
    'Fragment Gospels': ('Lost. We only have the lines that early writers quoted.', 'Used by groups of Jewish Christians.'),
    'Psalms & Odes': ('Lost for centuries, and found again in Syriac and Greek copies.', 'Sung by early Jews and Christians.'),
    'Sibylline Oracles': ('Copied by Christians in Greek.', 'Jews and Christians wrote them in the voice of a pagan prophetess.'),
    'Twelve Patriarchs': ('Copied in Greek. Pieces of older versions turned up at Qumran.', 'Read by early Christians as the last words of Jacob’s sons.'),
    'Other writings': ('Kept by one church when everyone else had lost them.', 'The Ethiopian church counts 1 Enoch and Jubilees as Scripture.'),
    'Josephus': ('Never lost. Copied by Christians, because he mentions Jesus, John and James.', 'History, not Scripture. Many families kept him on the shelf beside the Bible.'),
}
VAULT = {
    '1EN': ('Lost to Europe for a thousand years. James Bruce brought three copies from Ethiopia in 1773, and eleven scrolls of it came out of the caves at Qumran.', 'The Ethiopian church, which never lost it. Jude quotes it.'),
    'JUB': ('Whole only in Ethiopic. About fifteen scrolls of it in Hebrew were found at Qumran.', 'The Ethiopian church, and before that the people of the Dead Sea Scrolls.'),
    'SIR': ('Two thirds of the lost Hebrew was found in a storeroom in Cairo in 1896, and more at Masada.', 'Catholic and Orthodox churches. The rabbis quoted it too.'),
    'TOB': ('Pieces in Aramaic and Hebrew were found in cave 4 at Qumran.', 'Catholic and Orthodox churches.'),
    'GOSPEL OF THOMAS': ('Found in a sealed jar near Nag Hammadi, Egypt, in 1945. Scraps in Greek had come from a rubbish heap in 1897.', 'A group in Egypt, who seem to have buried it to save it.'),
    'GOSPEL OF JUDAS': ('Sold in Egypt around 1978, kept in a bank vault on Long Island until it crumbled, and published in 2006.', 'A gnostic group. Irenaeus warned against it by name in AD 180.'),
    'GOSPEL OF MARY': ('Bought in Cairo in 1896. Pages 1 to 6 and 11 to 14 are still missing.', 'Christians in Egypt, who copied it for at least two hundred years.'),
    'GOSPEL OF PETER': ('Found in a monk’s grave at Akhmim, Egypt, in 1886.', 'A church in Syria read it until their bishop looked closely and stopped them.'),
    'GOSPEL OF PHILIP': ('Found at Nag Hammadi, Egypt, in 1945.', 'Followers of the teacher Valentinus.'),
    'GOSPEL OF TRUTH': ('Found at Nag Hammadi, Egypt, in 1945. This codex was once a birthday present for the psychologist Carl Jung.', 'Followers of the teacher Valentinus.'),
    'EGERTON GOSPEL': ('A few scraps bought from a dealer in 1934, among the oldest Christian papyri we have.', 'No one knows.'),
    'DIDACHE': ('Known only by name until 1873, when a bishop found it in a library in Istanbul.', 'An early church handbook. Some early lists put it near the New Testament.'),
    'EPISTLE OF BARNABAS': ('In the Codex Sinaiticus, one of the oldest whole Bibles, right after Revelation.', 'Read in Egypt as almost Scripture.'),
    'SHEPHERD OF HERMAS': ('In the Codex Sinaiticus, and in more early scraps than most New Testament books.', 'One of the best loved books of the second century church.'),
    'EPISTLE TO DIOGNETUS': ('One copy, found in 1436 in a fish shop in Istanbul, used as wrapping paper. It burned in 1870.', 'Almost no one. It was nearly lost altogether.'),
    '1 CLEMENT': ('In the Codex Alexandrinus, after Revelation.', 'Read aloud in Corinth for generations.'),
    'ODES OF SOLOMON': ('Found by a scholar on his own office shelf in 1909, in a pile he had owned for two years.', 'Early Syriac Christians, who sang them.'),
    'SECRET GOSPEL OF MARK': ('Known from a letter said to have been found in 1958 at the Mar Saba monastery. The page has since gone missing.', 'Perhaps no one. Some think it is a modern fake.'),
    'ACTS OF PAUL AND THECLA': ('Copied in many languages. It never went missing.', 'Hugely popular. Tertullian says that the man who wrote it lost his job.'),
    'ASCENSION OF ISAIAH': ('Whole only in Ethiopic.', 'Ethiopian Christians. Hebrews 11:37 may know its story.'),
    'APOCALYPSE OF PETER': ('Found in the same grave as the Gospel of Peter, and in Ethiopic.', 'Some early churches read it as Scripture. Others would not.'),
    'PISTIS SOPHIA': ('Bought from a London bookshop by the British Museum in 1785.', 'Late gnostics in Egypt.'),
}

# Enoch, the guided descent -------------------------------------------------------------------------------
# title, chapter, verse, words of ours, a colour for the light, New Testament echo or None, kind of echo
ENOCH = [
    ('The gate', 1, 2, 'He is the seventh from Adam. Genesis gives him four verses: he walked with God, and then he was not there, because God took him. This is what people imagined he saw.', '#e8c37a', 'GEN 5:24', 'The Bible’s own word on Enoch'),
    ('Ten thousand holy ones', 1, 9, 'This is the line that made it into the New Testament. Jude quotes it nearly word for word, and says that Enoch prophesied it.', '#ffe9b0', 'JUD 1:14', 'Quoted'),
    ('Two hundred on the mountain', 6, 2, 'The book retells the strangest verses in Genesis. Angels called Watchers look down, want what they see, and swear an oath on Mount Hermon.', '#d98a5a', 'GEN 6:2', 'The story it grows from'),
    ('What they taught', 8, 1, 'Swords, makeup, spells and the signs of the stars. The book’s question is a real one: where did all this evil come from?', '#c96a4a', None, 'Outside the Bible'),
    ('The earth cries out', 9, 2, 'The voices of the dead go up to the gates of heaven, and four angels carry the case to God.', '#b0503c', 'REV 6:10', 'An echo'),
    ('Bound in darkness', 10, 4, 'The angels who fell are tied up under the rocks until the day of judgment. Peter and Jude both know this story.', '#6a5a8c', '2PE 2:4', 'An echo'),
    ('A house of ice and fire', 14, 9, 'Enoch is lifted up. The walls are like hailstones, the ceiling is like lightning, and he falls on his face, shaking.', '#8fc8ff', 'DAN 7:9', 'Told in the same way'),
    ('Four hollow places', 22, 1, 'A mountain in the west, with rooms where the dead wait, the righteous beside a spring of bright water.', '#5f86a8', 'LUK 16:26', 'A picture that was in the air'),
    ('The tree no one may touch', 25, 4, 'A tree that smells like nothing on earth, kept for the end, when it will be given to the holy and humble.', '#86c98f', 'REV 22:2', 'An echo'),
    ('The Son of Man', 46, 1, 'With the Head of Days, whose head is like wool, stands one whose face is like a man’s. Daniel had seen him first. Jesus used this name for Himself more than any other.', '#fff2cf', 'MRK 14:62', 'The same name'),
    ('A sun with rules', 72, 2, 'Page after page about the sun’s gates and a year of 364 days. Some Jews really did keep this calendar, by the Dead Sea.', '#ffd45e', None, 'Outside the Bible'),
    ('Sheep, wolves and a white bull', 90, 9, 'All of history as a dream about animals. The rams grow horns, and one has a great horn: probably Judas Maccabeus.', '#d5d9b0', None, 'Outside the Bible'),
    ('Woe to the rich', 94, 8, 'The end of the book sounds like the prophets, and a good deal like James.', '#caa25c', 'JAS 5:1', 'An echo'),
    ('Back up to the light', 104, 2, '“You will shine as the lights of heaven.” Most churches do not count this book as Scripture. The Ethiopian church does. Either way, Jesus’ first friends had heard of it.', '#fff7e0', 'DAN 12:3', 'Told in the same way'),
]

# Street mode ----------------------------------------------------------------------------------------------------
# The four cards of the gospel and an invitation. The verses come from each language's own Bible
# (tool/build_translations.py); only these words are ours.
STREET_REFS = ['PSA 139:14', 'ROM 3:23', 'ROM 5:8', 'JHN 3:16', 'ROM 10:9']
STREET = {
    'en': {'name': 'English', 'cards': ['God made you, and He loves you.', 'We have all turned away from Him.', 'Jesus died for us, and He is alive.', 'Whoever trusts Him is given new life.', 'You can talk to Him now.'], 'prayer': 'Jesus, I need You. I am sorry for what I have done wrong. Thank You for dying for me and rising again. I trust You. Come and lead my life. Amen.', 'swipe': 'Swipe', 'pray': 'A prayer', 'read': 'Read the story of Jesus'},
    'spanish': {'name': 'Español', 'cards': ['Dios te creó y te ama.', 'Todos nos hemos apartado de Él.', 'Jesús murió por nosotros, y está vivo.', 'Quien confía en Él recibe una vida nueva.', 'Puedes hablar con Él ahora.'], 'prayer': 'Jesús, te necesito. Perdóname por lo malo que he hecho. Gracias por morir por mí y resucitar. Confío en ti. Ven y guía mi vida. Amén.', 'swipe': 'Desliza', 'pray': 'Una oración', 'read': 'Lee la historia de Jesús'},
    'german': {'name': 'Deutsch', 'cards': ['Gott hat dich gemacht, und er liebt dich.', 'Wir alle haben uns von ihm abgewandt.', 'Jesus ist für uns gestorben, und er lebt.', 'Wer ihm vertraut, bekommt neues Leben.', 'Du kannst jetzt mit ihm reden.'], 'prayer': 'Jesus, ich brauche dich. Vergib mir, was ich falsch gemacht habe. Danke, dass du für mich gestorben und auferstanden bist. Ich vertraue dir. Komm und führe mein Leben. Amen.', 'swipe': 'Wischen', 'pray': 'Ein Gebet', 'read': 'Lies die Geschichte von Jesus'},
    'french': {'name': 'Français', 'cards': ['Dieu t’a créé, et il t’aime.', 'Nous nous sommes tous détournés de lui.', 'Jésus est mort pour nous, et il est vivant.', 'Celui qui lui fait confiance reçoit une vie nouvelle.', 'Tu peux lui parler maintenant.'], 'prayer': 'Jésus, j’ai besoin de toi. Pardonne-moi le mal que j’ai fait. Merci d’être mort pour moi et d’être ressuscité. Je te fais confiance. Viens guider ma vie. Amen.', 'swipe': 'Glisse', 'pray': 'Une prière', 'read': 'Lis l’histoire de Jésus'},
    'italian': {'name': 'Italiano', 'cards': ['Dio ti ha creato e ti ama.', 'Tutti ci siamo allontanati da lui.', 'Gesù è morto per noi, ed è vivo.', 'Chi si fida di lui riceve una vita nuova.', 'Puoi parlargli adesso.'], 'prayer': 'Gesù, ho bisogno di te. Perdonami per il male che ho fatto. Grazie perché sei morto per me e sei risorto. Mi fido di te. Vieni e guida la mia vita. Amen.', 'swipe': 'Scorri', 'pray': 'Una preghiera', 'read': 'Leggi la storia di Gesù'},
    'vietnamese': {'name': 'Tiếng Việt', 'cards': ['Đức Chúa Trời đã tạo nên bạn, và Ngài yêu bạn.', 'Tất cả chúng ta đều đã lìa xa Ngài.', 'Chúa Giê-xu đã chết vì chúng ta, và Ngài đang sống.', 'Ai tin cậy Ngài thì được sự sống mới.', 'Bạn có thể nói chuyện với Ngài ngay bây giờ.'], 'prayer': 'Lạy Chúa Giê-xu, con cần Ngài. Xin tha thứ những điều sai trái con đã làm. Cảm ơn Ngài đã chết vì con và sống lại. Con tin cậy Ngài. Xin đến và dẫn dắt đời con. A-men.', 'swipe': 'Vuốt', 'pray': 'Lời cầu nguyện', 'read': 'Đọc câu chuyện về Chúa Giê-xu'},
}

# Creator kit: templates. key, title, about, parts (title, passage, question)
KIT = [
    ('series', 'Sermon series', 'Four Sundays on one theme', [('The question', 'MRK 8:29', 'Who do you say that He is?'), ('The problem', 'ROM 3:23', 'Where do you feel this?'), ('The turn', 'EPH 2:4', 'What changed because of “but God”?'), ('The sending', 'JHN 20:21', 'Where are you being sent this week?')]),
    ('devotional', 'Five-day devotional', 'One page a day, Monday to Friday', [('Monday', 'PSA 143:8', 'What do you want to hear from God this week?'), ('Tuesday', 'MIC 6:8', 'Which of the three is hardest?'), ('Wednesday', 'MAT 11:28', 'What are you tired of carrying?'), ('Thursday', 'PHP 2:4', 'Whose interests will you look to today?'), ('Friday', 'PSA 103:2', 'What must you not forget?')]),
    ('group', 'Small group study', 'Six weeks through a short book', [('Joy in chains', 'PHP 1:12', 'What good came out of something bad?'), ('The mind of Christ', 'PHP 2:5', 'What did He give up?'), ('Lights in the world', 'PHP 2:15', 'Where is it dark?'), ('Pressing on', 'PHP 3:14', 'What do you need to leave behind?'), ('Do not worry', 'PHP 4:6', 'What will you ask for?'), ('Enough', 'PHP 4:11', 'What is the secret?')]),
    ('women', 'Women of the Bible', 'Five evenings, five women', [('Hagar', 'GEN 16:13', 'When have you felt seen?'), ('Deborah', 'JDG 4:4', 'Where are you a leader?'), ('Hannah', '1SA 1:15', 'What do you pour out?'), ('Mary', 'LUK 1:38', 'What have you said yes to?'), ('Phoebe', 'ROM 16:1', 'What have you been trusted to carry?')]),
    ('advent', 'Advent', 'Four Sundays before Christmas', [('Hope', 'ISA 9:2', 'What are you waiting for?'), ('Peace', 'ISA 9:6', 'Where do you need it?'), ('Joy', 'LUK 2:10', 'Who needs good news?'), ('Love', '1JN 4:9', 'How will you show it?')]),
    ('blank', 'Start from nothing', 'Your own titles and passages', [('Part one', 'PSA 119:105', '')]),
]
