"""What the smarter page shows beside the text (notes/SMARTER_PAGE.md): written
by hand, checked and gathered by build_reading.py. Verses are named and read
from the app's own Bible, so nothing here copies a translation."""

# D7. Words no single English word covers. Strong's number, how it is said,
# the English words it becomes, what it carries, and where to meet it.
UNTRANSLATABLE = [
    ('H2617', 'love, kindness, mercy, loyalty, favor', 'KHEH-sed', 'Love that has given its word and keeps it, whatever it costs. Kindness, mercy, loyalty and covenant all at once. It is what you hope for from family, and what God promises to people who have let Him down.', ['PSA 136:1', 'HOS 6:6', 'RUT 1:8', 'LAM 3:22']),
    ('H7965', 'peace, welfare, safety, health, wholeness', 'shah-LOHM', 'More than quiet, and more than no war. Everything whole, nothing missing, people right with each other and with God. It is also simply how you say hello.', ['NUM 6:26', 'ISA 53:5', 'JER 29:7', 'JDG 6:24']),
    ('H7307', 'spirit, wind, breath, mind', 'ROO-akh', 'Wind, breath and spirit are one word in Hebrew. When it hovers over the water, or fills dry bones, the reader hears all three.', ['GEN 1:2', 'EZK 37:9', 'PSA 51:10', 'EXO 14:21']),
    ('G3056', 'word, message, account, reason, matter', 'LOG-oss', 'A word, but also a reason, an account, a message, the sense that holds a thing together. Greek thinkers used it for the order behind the world. John uses it for someone.', ['JHN 1:1', 'JHN 1:14', '1PE 3:15', '1CO 1:18']),
    ('H5315', 'soul, life, self, person, appetite', 'NEH-fesh', 'Often “soul”, but a nephesh can be hungry, thirsty or tired. It is the whole living self, first of all the throat that breathes. A person does not have one so much as is one.', ['GEN 2:7', 'PSA 42:1', 'PSA 103:1', 'PRO 25:25']),
    ('H3519', 'glory, honor, splendor, weight', 'kah-VOHD', 'Glory, from a word for weight. What makes a person or a place matter, so heavy that priests cannot stand up in it.', ['EXO 33:18', '1KI 8:11', 'PSA 19:1', 'ISA 6:3']),
    ('H6666', 'righteousness, justice, right, what is due', 'tseh-dah-KAH', 'Being right, and putting things right for others. Later Hebrew uses the same word for giving to the poor.', ['GEN 15:6', 'AMO 5:24', 'PRO 14:34', 'ISA 32:17']),
    ('H4941', 'justice, judgment, custom, right, case', 'mish-PAHT', 'Justice, a verdict, a right, a custom. Above all, seeing that the widow, the orphan and the stranger get what is theirs.', ['MIC 6:8', 'DEU 10:18', 'ISA 1:17', 'AMO 5:24']),
    ('H1350', 'redeem, buy back, avenge, reclaim', 'gah-AHL', 'What the nearest relative does when you have lost everything: buy back the land, pay the debt, marry the widow. “Redeemer” was a family word first.', ['LEV 25:25', 'RUT 3:13', 'JOB 19:25', 'ISA 43:1']),
    ('H539', 'believe, trust, be faithful, stand firm', 'ah-MAHN', 'To be firm, and to lean your weight on what is firm. Believing, in Hebrew, is less a thought than a leaning. Amen comes from it.', ['GEN 15:6', 'ISA 7:9', 'EXO 14:31', 'HAB 1:5']),
    ('H8085', 'hear, listen, obey, understand', 'shah-MAH', 'To hear, and to do what you heard. Hebrew has no other everyday word for “obey”.', ['DEU 6:4', '1SA 3:10', '1SA 15:22', 'EXO 24:7']),
    ('H7725', 'return, turn back, restore, repent', 'SHOOV', 'To turn round and go home. The prophets use this plain travel word where English says “repent”.', ['JOL 2:13', 'HOS 14:1', 'ZEC 1:3', 'RUT 1:16']),
    ('H3820', 'heart, mind, will, sense', 'LEV', 'Heart, but it thinks. In Hebrew the heart is where you plan, remember and decide. Feelings sit lower down, in the kidneys and the belly.', ['PRO 4:23', 'PSA 51:10', '1KI 3:9', 'EZK 36:26']),
    ('G26', 'love, a love feast, charity', 'ah-GAH-pay', 'Love that acts for the other person’s good whether or not they have earned it. Hardly used before the Bible was put into Greek, and then everywhere.', ['1CO 13:4', '1JN 4:8', 'ROM 5:8', 'JHN 15:13']),
    ('G5485', 'grace, favor, thanks, credit', 'KHAR-iss', 'A gift, the kindness behind it, and the thanks it stirs up. Greek uses one word for all three, so grace runs in a circle.', ['EPH 2:8', '2CO 12:9', 'JHN 1:16', '1CO 15:57']),
    ('G3341', 'repentance, a change of mind', 'met-AH-noy-ah', 'A change of mind so deep that the feet turn too. Not mainly feeling sorry, though that may come with it.', ['MRK 1:4', 'ROM 2:4', '2CO 7:10', 'LUK 15:7']),
    ('G5281', 'endurance, perseverance, patience', 'hoop-om-on-AY', 'Staying under a load when you could run. Patience sounds too quiet for it, and endurance too grim, because it is full of hope.', ['ROM 5:3', 'JAS 1:3', 'HEB 12:1', 'REV 2:2']),
    ('G1577', 'church, assembly, congregation', 'ek-klay-SEE-ah', 'A crowd called out to a meeting: in a Greek city, the citizens with a vote. Never a building in the New Testament.', ['MAT 16:18', 'ACT 19:39', '1CO 1:2', 'EPH 5:25']),
    ('G4982', 'save, rescue, heal, make well', 'SODE-zo', 'To save, to rescue, to heal. When Jesus tells a woman that her faith has healed her, this is the word.', ['MRK 5:34', 'EPH 2:8', 'MAT 14:30', 'LUK 19:10']),
    ('G4102', 'faith, trust, faithfulness, pledge', 'PIS-tis', 'Faith, trust, and also being someone others can trust. Sometimes a verse means both, and translators have to choose.', ['HEB 11:1', 'ROM 1:17', 'GAL 5:22', 'ROM 3:3']),
]

# D11. Plays on words. Where, the two words with their Strong's numbers when
# both stand in the original of that verse or the next, and what is going on.
PUNS = [
    ('GEN 2:7', 'adam', 'adamah', ['H120', 'H127'], 'God shapes the adam (the human) out of the adamah (the ground). In English you might say an earthling from the earth.'),
    ('GEN 2:23', 'ish', 'ishah', ['H376', 'H802'], 'Woman (ishah) sounds like man (ish) with a little added. For once the English pair almost works too.'),
    ('GEN 2:25', 'arummim', 'arum', ['H6174'], 'They are naked (arummim). The next line says the serpent is crafty (arum). The two words sound alike, and the trouble starts there.'),
    ('GEN 3:20', 'Chavvah', 'chay', ['H2332', 'H2416'], 'Eve is Chavvah in Hebrew, close to chay, “living”. Her name means life, given just after the talk of death.'),
    ('GEN 4:1', 'Qayin', 'qaniti', ['H7014', 'H7069'], 'Cain is Qayin, and Eve says qaniti, “I have gained”. She names him after her own joy.'),
    ('GEN 5:29', 'Noach', 'yenachamenu', ['H5146', 'H5162'], 'Noah (Noach) is named for comfort (nacham). A few lines on, the same verb says that God was sorry He had made people.'),
    ('GEN 11:9', 'Babel', 'balal', ['H894', 'H1101'], 'The people of Babylon said their city’s name meant “gate of god”. Genesis hears balal instead: mixed up.'),
    ('GEN 17:17', 'yitschaq', 'Yitschaq', ['H6711'], 'Abraham laughs, yitschaq. Two verses later God tells him to call the boy Isaac, Yitschaq: “he laughs”.'),
    ('GEN 25:26', 'Yaaqov', 'aqev', ['H3290', 'H6119'], 'Jacob (Yaaqov) comes out holding a heel (aqev). To grab a heel is to trip someone up, and he will.'),
    ('GEN 25:30', 'Edom', 'adom', ['H123', 'H122'], 'Esau wants the red stuff, the adom. So he is called Edom, “Red”.'),
    ('GEN 27:36', 'bekorah', 'berakah', ['H1062', 'H1293'], 'My birthright (bekorah) and now my blessing (berakah). Swap two letters and you have what Jacob stole, twice.'),
    ('GEN 32:28', 'Yisrael', 'sarah', ['H3478', 'H8280'], 'Israel is taken from sarah, to struggle, and El, God. The whole nation is named after a wrestling match.'),
    ('EXO 2:10', 'Mosheh', 'mashah', ['H4872', 'H4871'], 'Moses is Mosheh, from mashah, to draw out. The boy drawn out of water will draw a people out through it. In Egyptian the same sound means “son”.'),
    ('NUM 21:9', 'nachash', 'nechoshet', ['H5175', 'H5178'], 'A snake is nachash and bronze is nechoshet. Moses makes a nechash nechoshet.'),
    ('JDG 15:16', 'chamor', 'chamorim', ['H2543', 'H2565'], 'Samson’s victory song rhymes a donkey (chamor) with a heap (chamor). It is a boast you have to hear out loud.'),
    ('1SA 25:25', 'Nabal', 'nebalah', ['H5037', 'H5039'], 'His name is Nabal, and nabal means fool. His own wife makes the joke.'),
    ('2SA 7:11', 'bayit', 'bayit', ['H1004'], 'David wants to build God a house. God answers that He will build David a house: a family of kings. Hebrew uses one word, bayit, for both.'),
    ('ECC 7:1', 'shem', 'shemen', ['H8034', 'H8081'], 'A good name (shem) is better than good oil (shemen). In Hebrew the line runs tov shem mishemen tov, the same forwards and back.'),
    ('ISA 5:7', 'mishpat', 'mispach', ['H4941', 'H4939'], 'God looked for mishpat, justice, and found mispach, bloodshed. He looked for tsedaqah, right, and heard tseaqah, a scream. One letter apart, and everything wrong.'),
    ('ISA 7:9', 'taaminu', 'teamenu', ['H539'], 'If you do not stand firm in faith, you will not stand at all. Both halves are one verb, aman, the root of amen.'),
    ('JER 1:11', 'shaqed', 'shoqed', ['H8247'], 'Jeremiah sees a shaqed, an almond branch. God says: I am shoqed, watching. The almond is the first tree awake in spring.'),
    ('AMO 8:2', 'qayits', 'qets', ['H7019', 'H7093'], 'What do you see? A basket of qayits, summer fruit. God answers: the qets, the end, has come. The fruit is ripe and so is the judgment.'),
    ('MIC 1:10', 'Aphrah', 'aphar', ['H1036', 'H6083'], 'In Beth-aphrah, House of Dust, roll in the dust. Micah does this with town after town for the rest of the chapter, a grim joke for each.'),
    ('MAT 16:18', 'Petros', 'petra', ['G4074', 'G4073'], 'You are Petros, and on this petra, this rock, I will build. In Aramaic both would have been kepha.'),
    ('MAT 23:24', 'galma', 'gamla', [], 'Strain out a gnat, swallow a camel. In the Aramaic Jesus spoke, that is probably galma and gamla.'),
    ('JHN 3:3', 'anothen', 'anothen', ['G509'], 'Anothen means “again” and also “from above”. Jesus means above. Nicodemus hears again, and asks about climbing back into his mother.'),
    ('JHN 3:8', 'pneuma', 'pneuma', ['G4151'], 'The wind (pneuma) blows where it wishes, and so with everyone born of the Spirit (pneuma). It is one word all through the verse.'),
    ('JHN 12:32', 'hypsoo', 'hypsoo', ['G5312'], 'Lifted up means put on a cross, and also raised to honor. John lets it mean both at once.'),
    ('PHM 1:11', 'achrestos', 'euchrestos', ['G890', 'G2173'], 'Onesimus means Useful. Paul writes that he was useless (achrestos) and is now useful (euchrestos), a joke between friends about something serious.'),
    ('GAL 5:12', 'peritome', 'apokopto', ['G609'], 'People are pushing circumcision on his friends. Paul, furious, says he wishes they would go the whole way and cut everything off.'),
]

# D16. Families of words from one root: the root, what it holds, then the
# branches as (Strong's number, what it means, a verse that uses it).
FAMILIES = [
    ('sh-l-m', 'שׁלם', 'Whole, complete, paid in full', [('H7965', 'peace, wholeness', 'PSA 29:11'), ('H7999', 'to make good, to repay', 'EXO 22:3'), ('H8003', 'whole, undivided', '1KI 8:61'), ('H8002', 'the peace offering, a shared meal', 'LEV 3:1'), ('H8010', 'Solomon, the man of peace', '1CH 22:9'), ('H3389', 'Jerusalem', 'PSA 122:6')]),
    ('a-m-n', 'אמן', 'Firm enough to lean on', [('H539', 'to trust', 'GEN 15:6'), ('H530', 'faithfulness, steadiness', 'HAB 2:4'), ('H571', 'truth', 'PSA 25:10'), ('H543', 'amen, so be it', 'DEU 27:15'), ('H546', 'indeed, truly', 'GEN 20:12')]),
    ('m-l-k', 'מלך', 'To reign', [('H4427', 'to be king', 'PSA 93:1'), ('H4428', 'king', 'PSA 24:7'), ('H4436', 'queen', '1KI 10:1'), ('H4438', 'royal power', 'EST 4:14'), ('H4467', 'kingdom', 'EXO 19:6'), ('H4442', 'Melchizedek, king of righteousness', 'GEN 14:18')]),
    ('ts-d-q', 'צדק', 'Straight, true to the measure', [('H6662', 'a righteous person', 'GEN 6:9'), ('H6664', 'rightness, honest weights', 'LEV 19:36'), ('H6666', 'right done to others', 'GEN 15:6'), ('H6663', 'to be in the right, to justify', 'ISA 53:11'), ('H6659', 'Zadok the priest', '1KI 1:39')]),
    ('sh-ph-t', 'שׁפט', 'To judge, to put right', [('H8199', 'to judge, to rescue as the judges did', 'JDG 2:16'), ('H4941', 'justice, a verdict', 'MIC 6:8'), ('H8201', 'acts of judgment', 'EXO 6:6'), ('H3092', 'Jehoshaphat, the LORD judges', '2CH 20:3')]),
    ('q-d-sh', 'קדשׁ', 'Set apart', [('H6918', 'holy', 'ISA 6:3'), ('H6944', 'holiness, a holy place', 'EXO 3:5'), ('H6942', 'to make holy', 'GEN 2:3'), ('H4720', 'sanctuary', 'EXO 25:8')]),
    ('y-sh-‘', 'ישׁע', 'Room to breathe, rescue', [('H3467', 'to save', 'EXO 14:30'), ('H3444', 'salvation', 'EXO 15:2'), ('H3468', 'rescue, safety', 'PSA 27:1'), ('H8668', 'deliverance, victory', 'PRO 21:31'), ('H3091', 'Joshua, the LORD saves', 'JOS 1:1'), ('H3442', 'Jeshua, the short form of Joshua, in Greek Jesus', 'EZR 3:2'), ('H1954', 'Hoshea, salvation', 'NUM 13:16'), ('H3470', 'Isaiah, the LORD’s salvation', 'ISA 1:1')]),
    ('sh-w-b', 'שׁוב', 'To turn round, to come back', [('H7725', 'to return, to repent', 'JOL 2:13'), ('H7622', 'captivity brought back', 'PSA 126:4'), ('H4878', 'turning away, faithlessness', 'HOS 14:4'), ('H7729', 'returning', 'ISA 30:15')]),
    ('b-r-k', 'ברך', 'To kneel, to bless', [('H1288', 'to bless', 'GEN 12:2'), ('H1293', 'a blessing', 'GEN 12:2'), ('H1290', 'the knee', 'ISA 45:23'), ('H1295', 'a pool, where animals kneel to drink', 'ISA 7:3'), ('H1263', 'Baruch, blessed', 'JER 36:4')]),
    ('z-k-r', 'זכר', 'To remember', [('H2142', 'to remember, and act on it', 'GEN 8:1'), ('H2143', 'being remembered', 'EXO 3:15'), ('H2146', 'a reminder, a memorial', 'EXO 12:14'), ('H2145', 'male, spelled the same way', 'GEN 1:27')]),
    ('sh-m-r', 'שׁמר', 'To keep, to guard', [('H8104', 'to keep, to watch over', 'PSA 121:4'), ('H4931', 'a charge to keep', 'GEN 26:5'), ('H8107', 'a night of watching', 'EXO 12:42'), ('H821', 'a night watch', 'PSA 63:6'), ('H8111', 'Samaria, the watch hill', '1KI 16:24')]),
    ('m-sh-ch', 'משׁח', 'To smear with oil', [('H4886', 'to anoint', '1SA 16:13'), ('H4899', 'the anointed one, Messiah', 'PSA 2:2'), ('H4888', 'anointing oil', 'EXO 30:25')]),
    ('n-ch-m', 'נחם', 'To breathe deep: to be sorry, to comfort', [('H5162', 'to comfort, to change one’s mind', 'ISA 40:1'), ('H8575', 'comforts', 'PSA 94:19'), ('H5151', 'Nahum, comfort', 'NAM 1:1'), ('H5166', 'Nehemiah, the LORD comforts', 'NEH 1:1'), ('H4505', 'Menahem, comforter', '2KI 15:14')]),
    ('r-ch-m', 'רחם', 'The womb, and what a mother feels', [('H7358', 'womb', 'JER 1:5'), ('H7356', 'compassion', 'LAM 3:22'), ('H7355', 'to have compassion', 'ISA 49:15'), ('H7349', 'compassionate, said of God', 'EXO 34:6')]),
    ('y-d-h', 'ידה', 'The open hand: to praise, to confess', [('H3034', 'to give thanks, to confess', 'PSA 136:1'), ('H8426', 'thanksgiving, a thank offering', 'PSA 100:4'), ('H3063', 'Judah, praise', 'GEN 29:35')]),
    ('k-b-d', 'כבד', 'Heavy', [('H3515', 'heavy', 'EXO 4:10'), ('H3513', 'to honor, to give weight to', 'EXO 20:12'), ('H3519', 'glory', 'EXO 33:18'), ('H350', 'Ichabod, where is the glory?', '1SA 4:21')]),
    ('g-’-l', 'גאל', 'To buy back family', [('H1350', 'to redeem', 'EXO 6:6'), ('H1353', 'the right to buy back', 'LEV 25:24')]),
    ('shabbat', 'שׁבת', 'To stop', [('H7673', 'to stop, to rest', 'GEN 2:2'), ('H7676', 'the Sabbath', 'EXO 20:8'), ('H7677', 'a day of complete rest', 'EXO 31:15')]),
    ('pistis', 'πιστ-', 'Trust', [('G4102', 'faith, trust, faithfulness', 'HEB 11:1'), ('G4100', 'to believe, to trust', 'JHN 3:16'), ('G4103', 'faithful, trustworthy', '1CO 10:13'), ('G571', 'without faith', 'JHN 20:27'), ('G570', 'unbelief', 'MRK 9:24'), ('G3640', 'of little faith', 'MAT 8:26'), ('G3982', 'to persuade', 'ROM 8:38')]),
    ('dikaios', 'δικαι-', 'Right, and put right', [('G1342', 'just, righteous', 'ROM 1:17'), ('G1343', 'righteousness, justice', 'MAT 5:6'), ('G1344', 'to justify, to put right', 'ROM 5:1'), ('G1347', 'justification', 'ROM 4:25'), ('G93', 'injustice', '1JN 1:9')]),
    ('charis', 'χαρ-', 'Gift and gladness', [('G5485', 'grace, thanks', 'EPH 2:8'), ('G5479', 'joy', 'GAL 5:22'), ('G5463', 'to rejoice', 'PHP 4:4'), ('G5486', 'a gift freely given', 'ROM 6:23'), ('G5483', 'to forgive, to give freely', 'EPH 4:32'), ('G2168', 'to give thanks', '1TH 5:18'), ('G2169', 'thanksgiving, eucharist', 'PHP 4:6')]),
    ('chrio', 'χρι-', 'To anoint', [('G5548', 'to anoint', 'LUK 4:18'), ('G5547', 'Christ, the anointed one', 'MAT 16:16'), ('G5545', 'an anointing', '1JN 2:20'), ('G5546', 'Christian', 'ACT 11:26')]),
    ('angelos', 'ἀγγελ-', 'A message, and who carries it', [('G32', 'messenger, angel', 'LUK 1:26'), ('G2098', 'good news, gospel', 'MRK 1:1'), ('G2097', 'to bring good news', 'LUK 2:10'), ('G2099', 'evangelist', 'ACT 21:8'), ('G1860', 'a promise', '2CO 1:20'), ('G743', 'archangel', 'JUD 1:9')]),
    ('pneuma', 'πν-', 'Breath', [('G4151', 'spirit, breath, wind', 'JHN 3:8'), ('G4154', 'to blow', 'JHN 3:8'), ('G4152', 'spiritual', '1CO 12:1'), ('G2315', 'God-breathed', '2TI 3:16')]),
    ('agape', 'ἀγαπ-', 'Love', [('G26', 'love', '1CO 13:13'), ('G25', 'to love', 'JHN 3:16'), ('G27', 'beloved', 'MAT 3:17')]),
]

# C15. Four Gospels, one moment: Matthew, Mark, Luke, John.
GOSPELS = [
    ('The Word before everything', '', '', '', '1:1-18'),
    ('An angel comes to Mary', '', '', '1:26-38', ''),
    ('Jesus is born', '1:18-25', '', '2:1-20', ''),
    ('The boy in the temple', '', '', '2:41-52', ''),
    ('John in the wilderness', '3:1-12', '1:1-8', '3:1-18', '1:19-28'),
    ('Jesus is baptized', '3:13-17', '1:9-11', '3:21-22', '1:29-34'),
    ('Tempted in the wilderness', '4:1-11', '1:12-13', '4:1-13', ''),
    ('Water into wine', '', '', '', '2:1-11'),
    ('Born from above', '', '', '', '3:1-21'),
    ('The woman at the well', '', '', '', '4:1-42'),
    ('Turned away at Nazareth', '13:53-58', '6:1-6', '4:16-30', '4:43-45'),
    ('Calling the fishermen', '4:18-22', '1:16-20', '5:1-11', '1:35-51'),
    ('Peter’s mother-in-law', '8:14-17', '1:29-34', '4:38-41', ''),
    ('A leper made clean', '8:1-4', '1:40-45', '5:12-16', ''),
    ('Through the roof', '9:1-8', '2:1-12', '5:17-26', ''),
    ('Matthew leaves his table', '9:9-13', '2:13-17', '5:27-32', ''),
    ('Lord of the Sabbath', '12:1-8', '2:23-28', '6:1-5', ''),
    ('The withered hand', '12:9-14', '3:1-6', '6:6-11', ''),
    ('Choosing the Twelve', '10:1-4', '3:13-19', '6:12-16', ''),
    ('Blessed are you', '5:1-12', '', '6:20-26', ''),
    ('Love your enemies', '5:43-48', '', '6:27-36', ''),
    ('The Lord’s Prayer', '6:9-13', '', '11:1-4', ''),
    ('The centurion’s servant', '8:5-13', '', '7:1-10', '4:46-54'),
    ('The sower', '13:1-23', '4:1-20', '8:4-15', ''),
    ('The storm is stilled', '8:23-27', '4:35-41', '8:22-25', ''),
    ('Legion', '8:28-34', '5:1-20', '8:26-39', ''),
    ('Jairus and the woman who touched His cloak', '9:18-26', '5:21-43', '8:40-56', ''),
    ('Sending the Twelve', '10:5-15', '6:7-13', '9:1-6', ''),
    ('The death of John', '14:1-12', '6:14-29', '9:7-9', ''),
    ('Feeding five thousand', '14:13-21', '6:30-44', '9:10-17', '6:1-14'),
    ('Walking on the sea', '14:22-33', '6:45-52', '', '6:16-21'),
    ('The Canaanite mother', '15:21-28', '7:24-30', '', ''),
    ('Who do you say I am?', '16:13-20', '8:27-30', '9:18-21', '6:66-71'),
    ('Take up your cross', '16:24-28', '8:34-38', '9:23-27', '12:25-26'),
    ('The Transfiguration', '17:1-9', '9:2-10', '9:28-36', ''),
    ('Help my unbelief', '17:14-20', '9:14-29', '9:37-43', ''),
    ('Who is the greatest?', '18:1-5', '9:33-37', '9:46-48', ''),
    ('The good Samaritan', '', '', '10:25-37', ''),
    ('The lost sheep', '18:12-14', '', '15:3-7', ''),
    ('The two sons', '', '', '15:11-32', ''),
    ('Lazarus comes out', '', '', '', '11:1-44'),
    ('Let the children come', '19:13-15', '10:13-16', '18:15-17', ''),
    ('The rich young man', '19:16-26', '10:17-27', '18:18-27', ''),
    ('Blind Bartimaeus', '20:29-34', '10:46-52', '18:35-43', ''),
    ('Zacchaeus in the tree', '', '', '19:1-10', ''),
    ('Riding into Jerusalem', '21:1-11', '11:1-11', '19:28-40', '12:12-19'),
    ('Clearing the temple', '21:12-13', '11:15-17', '19:45-46', '2:13-17'),
    ('The wicked tenants', '21:33-46', '12:1-12', '20:9-19', ''),
    ('Give to Caesar', '22:15-22', '12:13-17', '20:20-26', ''),
    ('The greatest commandment', '22:34-40', '12:28-34', '10:25-28', ''),
    ('The widow’s two coins', '', '12:41-44', '21:1-4', ''),
    ('Not one stone on another', '24:1-14', '13:1-13', '21:5-19', ''),
    ('No one knows the hour', '24:36-44', '13:32-37', '21:34-36', ''),
    ('Perfume poured out', '26:6-13', '14:3-9', '7:36-50', '12:1-8'),
    ('Judas makes a deal', '26:14-16', '14:10-11', '22:1-6', ''),
    ('Washing their feet', '', '', '', '13:1-17'),
    ('The Last Supper', '26:26-29', '14:22-25', '22:14-20', '13:21-30'),
    ('You will deny Me', '26:31-35', '14:27-31', '22:31-34', '13:36-38'),
    ('Gethsemane', '26:36-46', '14:32-42', '22:39-46', '18:1'),
    ('The arrest', '26:47-56', '14:43-52', '22:47-53', '18:2-12'),
    ('Peter by the fire', '26:69-75', '14:66-72', '22:54-62', '18:15-27'),
    ('Before Pilate', '27:11-14', '15:1-5', '23:1-5', '18:28-38'),
    ('Barabbas or Jesus', '27:15-26', '15:6-15', '23:13-25', '18:39-40'),
    ('The crown of thorns', '27:27-31', '15:16-20', '', '19:1-5'),
    ('The crucifixion', '27:32-44', '15:21-32', '23:26-43', '19:16-27'),
    ('Jesus dies', '27:45-54', '15:33-39', '23:44-48', '19:28-37'),
    ('The burial', '27:57-61', '15:42-47', '23:50-56', '19:38-42'),
    ('The empty tomb', '28:1-8', '16:1-8', '24:1-12', '20:1-10'),
    ('Mary hears her name', '28:9-10', '16:9-11', '', '20:11-18'),
    ('The road to Emmaus', '', '16:12-13', '24:13-35', ''),
    ('Behind locked doors', '', '16:14', '24:36-43', '20:19-29'),
    ('Breakfast on the shore', '', '', '', '21:1-19'),
    ('Go into all the world', '28:16-20', '16:15-18', '24:44-49', '20:21-23'),
    ('Taken up', '', '16:19-20', '24:50-53', ''),
]

# D5. A claim, what the later book says (book code, chapter, verse label, words
# that must stand there) and what the four say.
CLAIMS = [
    ('Did Jesus make birds out of clay?', 'INT', 'sparrows', ['LUK 2:40', 'JHN 2:11'], 'Written about the year 150 or later, to fill the silence about His childhood. The four tell one story of the boy, in the temple. John calls the wine at Cana the first of His signs.'),
    ('Did the boy Jesus strike people dead?', 'INT', 'fell down', ['LUK 2:52', 'LUK 9:55'], 'This is the best known reason the church never took the book in. The child in it does not sound like the man in the four.'),
    ('Was Jesus born in a cave?', 'PRO', 'cave', ['LUK 2:7', 'MAT 2:11'], 'Luke has a manger and no cave. Matthew has a house. The cave is an early tradition, known by about 150, and it may well be right about the kind of place. It is not in the four.'),
    ('Was Joseph an old widower?', 'PRO', 'old man', ['MAT 1:19', 'MRK 6:3'], 'The four never give his age. This book does, partly to explain who the brothers of Jesus were. Christians still differ about that.'),
    ('Were Mary’s parents Joachim and Anna?', 'PRO', 'Joachim', ['LUK 1:27', 'JHN 19:25'], 'The names come from here and from nowhere earlier. The four say nothing of her parents. Many churches keep a feast for them all the same.'),
    ('Did a talking cross come out of the tomb?', 'GPE', 'a cross following', ['MRK 16:5', 'JHN 20:6'], 'In the four nobody sees Jesus rise. They find it already done. This later book fills in the scene, with giants and a cross that speaks.'),
    ('Is the kingdom inside you?', 'THO', 'is within you', ['LUK 17:21', 'MAT 6:10'], 'Close to Luke, whose Greek can mean “within you” or “among you”. Thomas makes it about knowing yourself, and leaves out the cross and the rising.'),
    ('Must a woman become a man to be saved?', 'THO', 'manly', ['LUK 10:42', 'JHN 20:17'], 'The last saying in Thomas, and a hard one. In the four women sit and learn, and are the first sent to tell that He has risen.'),
    ('Did Jesus tell Judas to betray Him?', 'JDS', 'sacrifice the human', ['MAT 26:24', 'JHN 13:27'], 'Here Judas alone understands. The book was attacked by Irenaeus around 180 and was found again in the 1970s. All four know that Jesus saw it coming. None praises it.'),
    ('Did Jesus teach Mary in secret?', 'MGD', 'hidden', ['JHN 18:20', 'JHN 20:18'], 'Peter asks her for words the others never heard. In John, Jesus says He has said nothing in secret. Both agree that she was a trusted witness.'),
    ('Was Mary Magdalene the wife of Jesus?', 'PHI', 'companion', ['LUK 8:2', 'JHN 20:16'], 'No ancient book says so. Philip calls her His companion, and the famous line about a kiss has holes in the page. The four name her at the cross and the tomb.'),
]

# D17. Josephus beside the Bible: where the Bible tells it, Josephus's book
# (site id), chapter and section, a word that must stand there, and a note.
JOSEPHUS = [
    ('GEN 7:17', 'The flood', 202, '3:6', 'ark', 'He says other nations tell of the flood too, and that people still showed pieces of the ark in his day.'),
    ('GEN 11:4', 'The tower of Babel', 202, '4:2', 'Nimrod', 'Josephus makes Nimrod the man behind the tower. Genesis never says who gave the order.'),
    ('GEN 19:26', 'Lot’s wife', 202, '11:4', 'pillar', 'He claims to have seen the pillar of salt himself.'),
    ('GEN 22:9', 'Abraham and Isaac', 202, '13:4', 'Isaac', 'In Genesis Isaac says almost nothing. Here he is a grown man who hears it all and goes to the altar gladly.'),
    ('GEN 39:7', 'Joseph and Potiphar’s wife', 203, '4:3', 'festival', 'The same story told as a Greek novel, with speeches and a festival day.'),
    ('EXO 2:5', 'Moses in the basket', 203, '9:5', 'Thermuthis', 'He knows a name for Pharaoh’s daughter: Thermuthis.'),
    ('EXO 14:21', 'The sea opens', 203, '16:5', 'Pamphylian', 'He tells it, then adds that the sea drew back for Alexander the Great too, and leaves you to decide.'),
    ('NUM 22:28', 'Balaam’s donkey', 205, '6:3', 'the ass', 'Josephus often trims miracles for Roman readers. He keeps this one.'),
    ('DEU 34:5', 'The death of Moses', 205, '8:48', 'cloud', 'Moses vanishes in a cloud, he says, and wrote of his own death so that nobody would claim he had gone up to be with God.'),
    ('JDG 11:39', 'Jephthah’s daughter', 206, '7:10', 'burnt-offering', 'Judges tells the vow without a comment. Josephus says plainly that it pleased neither God nor the law.'),
    ('1SA 28:7', 'The medium at Endor', 207, '14:4', 'generosity', 'Nobody expects it: he praises the woman for her kindness to a frightened king.'),
    ('1KI 10:1', 'The Queen of Sheba', 209, '6:5', 'Ethiopia', 'He makes her queen of Egypt and Ethiopia. Ethiopian Christians claim her as well.'),
    ('1KI 18:38', 'Fire on Carmel', 209, '13:5', 'fell upon the altar', 'Close to Kings, with Baal’s prophets put to shame in front of everyone.'),
    ('JON 1:17', 'Jonah and the fish', 210, '10:2', 'whale', 'He reports the fish carefully, as something “reported”, and has Jonah put ashore in the Black Sea.'),
    ('2KI 19:35', 'Sennacherib’s army falls', 211, '1:5', 'Sennacherib', 'He calls it a plague, and quotes a Babylonian historian for it.'),
    ('DAN 6:22', 'Daniel and the lions', 211, '11:6', 'very hungry', 'Daniel’s enemies say that the lions had just been fed. So the king feeds them, and throws the enemies in.'),
    ('EZR 1:1', 'Cyrus sends them home', 212, '1:2', 'Isaiah', 'Why did Cyrus let the Jews go? He read Isaiah, says Josephus, and found his own name there.'),
    ('EST 2:7', 'Esther', 212, '6:2', 'Esther', 'He uses the longer Greek Esther, prayers and all, and puts it under Artaxerxes.'),
    ('DAN 8:21', 'Alexander at Jerusalem', 212, '8:5', 'Daniel', 'Alexander the Great is shown the book of Daniel and is pleased to find himself in it.'),
    ('JHN 10:22', 'The Feast of Dedication', 213, '7:7', 'Lights', 'This is Hanukkah, which Jesus kept. Josephus calls it Lights, and is not quite sure why.'),
    ('ACT 12:23', 'Herod Agrippa struck down', 220, '8:2', 'that he was a god', 'Two writers who never met tell the same death: the shining robe, the crowd that shouted “a god”, the sudden pain.'),
    ('MAT 2:16', 'Herod the Great', 218, '6:5', 'hippodrome', 'He does not mention Bethlehem. He does describe a dying king who had his own sons killed, and ordered leading men shot so that somebody would weep.'),
    ('MAT 2:22', 'Archelaus', 218, '13:2', 'Archelaus', 'Joseph was right to be afraid of him. His own people had him banished to Gaul.'),
    ('LUK 2:2', 'The census of Quirinius', 219, '1:1', 'Cyrenius', 'Josephus puts this census in the year 6, about ten years after Herod died. How it fits with Luke is an old and open question.'),
    ('ACT 5:37', 'Judas the Galilean', 219, '1:1', 'Judas', 'The rebel Gamaliel names in Acts, with his slogan: no master but God.'),
    ('MAT 14:3', 'John the Baptist', 219, '5:2', 'Baptist', 'A good man, he says, killed because Herod feared the crowds that came to him. The Gospels add the reason at home: Herodias.'),
    ('MAT 14:6', 'The daughter who danced', 219, '5:4', 'a daughter, Salome', 'The Gospels leave her without a name. Josephus is how we know it: Salome.'),
    ('LUK 13:1', 'Pilate', 219, '3:2', 'Pilate', 'Pilate pays for an aqueduct with temple money, and has the crowd that complains beaten to death.'),
    ('MRK 15:39', 'Jesus', 219, '3:3', 'Jesus', 'The most argued-over lines he wrote. Most scholars think that he did write about Jesus here, and that a Christian copyist later made him sound like a believer.'),
    ('JHN 18:13', 'Caiaphas', 219, '2:2', 'Joseph Caiaphas', 'The high priests in a row, with Annas and then his son-in-law Caiaphas. It matches the Gospels.'),
    ('GAL 1:19', 'James, the brother of Jesus', 221, '9:1', 'James', 'The death of James in the year 62. Hardly anyone doubts these lines. It is the plainest mention of Jesus outside Christian writing.'),
    ('ACT 5:36', 'Theudas', 221, '5:1', 'Theudas', 'He promised to part the Jordan. Josephus dates him later than Acts does, so there may have been two.'),
    ('ACT 21:38', 'The Egyptian', 221, '8:6', 'Olives', 'The officer in Acts takes Paul for this man, who had led a crowd to the Mount of Olives to watch the walls fall down.'),
    ('ACT 11:28', 'The famine', 221, '2:5', 'famine', 'Queen Helena ships in grain and figs for the hungry of Jerusalem, the same years Antioch sent help by Paul.'),
    ('ACT 24:24', 'Felix and Drusilla', 221, '7:2', 'Drusilla', 'How Felix talked her into leaving her husband. No wonder that he was afraid when Paul spoke of self-control.'),
    ('MRK 13:2', 'The temple burns', 228, '4:5', 'fatal day', 'August of the year 70. Josephus was there, outside the walls with the Romans, and watched it burn.'),
    ('LUK 21:20', 'Voices before the end', 228, '5:3', 'son of Ananus', 'A farmer called Jesus son of Ananus cried “Woe to Jerusalem” for seven years, was flogged for it, and did not stop.'),
]

# B17. Letters from Paul's desk: written where, about when, who opened it,
# what had gone wrong, how to hear it, and where to start reading.
LETTERS = [
    ('ROM', 'Corinth', 'about the year 57', 'House churches in Rome, where he had never been', 'Jewish believers had been thrown out of Rome and were now back, among Gentile believers who had got used to running things. Paul also needs help for a journey to Spain.', 'Phoebe carried it, and may have been the first to explain it.', 'ROM 16:1'),
    ('1CO', 'Ephesus', 'about the year 54', 'The church in Corinth, a rich and noisy port', 'News from Chloe’s household and a letter full of questions. They are taking sides, taking each other to court, and going hungry at the Lord’s table while others get drunk.', 'Whenever you see “Now about…”, he is answering something they wrote.', '1CO 1:11'),
    ('2CO', 'Macedonia', 'about the year 55', 'The same church, after a painful visit', 'They half believe the newcomers who say that Paul is weak, dull and not a real apostle. Titus has just brought better news.', 'His most personal letter. Hear someone who has been hurt and is still on their side.', '2CO 7:6'),
    ('GAL', 'Perhaps Antioch or Ephesus', 'about the year 48 to 55', 'Churches in Galatia, in the middle of Turkey', 'After he left, others came and said that Gentile believers must be circumcised. Some have begun.', 'There is no thank-you at the start. He is too angry for that.', 'GAL 1:6'),
    ('EPH', 'Prison, by tradition in Rome', 'about the year 60 to 62', 'Ephesus and the churches near it. Some old copies leave the city out', 'No single quarrel. It sets out what God is making: one new people out of two.', 'Tychicus carried it. Many scholars think that a follower wrote it in Paul’s name; others that Paul did.', 'EPH 6:21'),
    ('PHP', 'Prison, perhaps in Rome', 'about the year 60 to 62', 'The church in Philippi, his first in Europe', 'They had sent him money by Epaphroditus, who then nearly died. Two women who worked beside Paul have fallen out.', 'A thank-you letter from a cell, with joy in every chapter.', 'PHP 4:2'),
    ('COL', 'Prison, by tradition in Rome', 'about the year 60 to 62', 'The church in Colossae, which Epaphras began', 'Someone is telling them that Christ is a good start, but that they need rules, visions and angels too.', 'Tychicus brought it, with the runaway Onesimus walking beside him.', 'COL 4:9'),
    ('1TH', 'Corinth', 'about the year 50', 'A church a few months old', 'Paul had been chased out of town after a few weeks. Then some of them died, and the others ask if the dead will miss the coming of Jesus.', 'Perhaps the oldest page of the New Testament.', '1TH 4:13'),
    ('2TH', 'Corinth', 'about the year 51', 'The same young church', 'A letter or a rumor says that the day of the Lord has already come. Some have stopped working to wait.', 'He signs it by hand at the end, so that they can tell it is his.', '2TH 2:2'),
    ('1TI', 'Macedonia, by its own account', 'about the year 62 to 65, or later', 'Timothy, left in charge in Ephesus', 'Teachers with strange ideas, and a young leader whom people look down on.', 'Many scholars date the letters to Timothy and Titus after Paul’s death.', '1TI 4:12'),
    ('2TI', 'A cell in Rome', 'about the year 64 to 67, or later', 'Timothy, his closest helper', 'Paul expects to die. Nearly everyone has left. He asks for his cloak and his books, before winter.', 'Read it as a last letter.', '2TI 4:13'),
    ('TIT', 'On the road', 'about the year 62 to 65, or later', 'Titus, on the island of Crete', 'New churches with no leaders, in a place with a bad name.', 'Short and practical: who should lead, and what grace does to ordinary life.', 'TIT 1:5'),
    ('PHM', 'Prison, by tradition in Rome', 'about the year 60 to 62', 'Philemon, and the church that met in his house', 'His slave Onesimus had run away, met Paul and believed. Paul sends him back with this in his hand.', 'It would have been read aloud, with Onesimus standing in the room.', 'PHM 1:16'),
]

# B15. Where people often stop and ask.
QUESTIONS = '''
GEN 1:5|How long were the days of creation?
GEN 1:26|Who is “Us” in “Let Us make man”?
GEN 2:17|Adam did not die that day. What did God mean?
GEN 3:15|Who is the offspring who crushes the serpent’s head?
GEN 4:5|Why did God not accept Cain’s offering?
GEN 4:17|Where did Cain’s wife come from?
GEN 5:27|Did people really live more than 900 years?
GEN 6:2|Who were the “sons of God”?
GEN 6:6|How can God regret something?
GEN 9:25|Why was Canaan cursed for what Ham did?
GEN 12:13|Why did Abram say Sarai was his sister?
GEN 14:18|Who was Melchizedek?
GEN 19:8|How could Lot offer his daughters?
GEN 22:2|Why did God ask Abraham to sacrifice Isaac?
GEN 32:24|Who was the man who wrestled with Jacob?
EXO 3:14|What does “I AM WHO I AM” mean?
EXO 4:24|Why did the LORD try to kill Moses?
EXO 7:3|If God hardened Pharaoh’s heart, was it Pharaoh’s fault?
EXO 12:29|Why did the firstborn have to die?
EXO 20:5|Does God punish children for their parents’ sins?
EXO 21:2|Why does the Law allow slavery?
EXO 33:20|Moses spoke with God face to face. Why can no one see Him?
LEV 10:2|Why did Nadab and Abihu die?
LEV 11:7|Do Christians have to keep the food laws?
LEV 16:8|What is Azazel?
LEV 18:22|How do Christians read this verse today?
NUM 5:27|What was the test of bitter water?
NUM 20:12|Why was Moses kept out of the promised land?
NUM 31:17|How should we read the war against Midian?
DEU 7:2|Why were the Canaanites to be destroyed?
DEU 21:18|Were rebellious sons really stoned?
JOS 6:21|How can a good God command this?
JOS 10:13|Did the sun really stand still?
JDG 11:39|Did Jephthah really sacrifice his daughter?
JDG 19:29|Why is this terrible story in the Bible?
1SA 16:14|How can an evil spirit come from the LORD?
1SA 28:14|Was it really Samuel?
2SA 6:7|Why did Uzzah die for steadying the ark?
2SA 12:14|Why did the child die for David’s sin?
2SA 24:1|Who stirred up David, God or Satan?
1KI 11:3|Did God approve of having many wives?
2KI 2:24|Why did bears attack those boys?
JOB 1:6|What is Satan doing among the sons of God?
JOB 42:7|What had Job’s friends got wrong?
PSA 22:1|Did David know that he was writing about Jesus?
PSA 51:5|Are we born sinful?
PSA 137:9|How can a psalm say this?
PRO 22:6|Is this a promise to parents?
PRO 26:4|Why do verses 4 and 5 say opposite things?
ECC 1:2|Is everything really meaningless?
SNG 1:2|Why is a love poem in the Bible?
ISA 7:14|Virgin or young woman?
ISA 14:12|Is this about Satan?
ISA 45:7|Does God create evil?
ISA 53:5|Who is the suffering servant?
JER 29:11|Is this promise for me?
EZK 28:14|Who is the king of Tyre really?
DAN 7:13|Who is the Son of Man?
DAN 9:24|What are the seventy weeks?
HOS 1:2|Did God really tell Hosea to marry her?
JON 1:17|Was it a real fish?
MAL 1:3|Did God hate Esau?
MAL 3:10|Do Christians have to tithe?
MAT 1:16|Why is this family tree different from Luke’s?
MAT 5:17|Do Christians still have to keep the Law?
MAT 5:32|What does Jesus say about divorce?
MAT 5:39|Does turning the other cheek mean never defending yourself?
MAT 6:13|Does God lead us into temptation?
MAT 7:1|Is it wrong to judge at all?
MAT 7:23|Can someone think they are saved and be wrong?
MAT 8:22|Why was Jesus so hard on this man?
MAT 10:34|Why does Jesus bring a sword?
MAT 12:31|What is the unforgivable sin?
MAT 15:26|Why did Jesus call her a dog?
MAT 16:18|Who or what is the rock?
MAT 16:28|Did Jesus think that He would return in their lifetime?
MAT 24:34|What did Jesus mean by “this generation”?
MAT 27:5|How did Judas die?
MAT 27:46|Did God abandon Jesus?
MAT 27:52|Who were the saints who rose?
MRK 1:4|Why was Jesus baptized if He had no sin?
MRK 10:18|Why does Jesus ask, “Why do you call Me good?”
MRK 10:25|Can rich people be saved?
MRK 11:13|Why did Jesus curse a fig tree?
MRK 13:32|How can Jesus not know the day?
MRK 16:9|Did Mark write this ending?
LUK 2:2|Is the date of the census a problem?
LUK 14:26|Must I hate my family?
LUK 16:8|Why does the master praise a cheat?
LUK 16:23|Is this what hell is like?
LUK 22:36|Why does Jesus tell them to buy a sword?
LUK 23:43|What is paradise?
JHN 1:1|How can the Word be with God and be God?
JHN 2:4|Was Jesus rude to His mother?
JHN 3:5|What does “born of water” mean?
JHN 6:53|What does eating His flesh mean?
JHN 7:53|Is this story in the oldest copies?
JHN 10:16|Who are the other sheep?
JHN 10:30|Is Jesus claiming to be God?
JHN 14:6|Is Jesus the only way?
JHN 14:12|How can we do greater works than Jesus?
JHN 14:28|How can the Father be greater?
JHN 20:23|Can people forgive sins?
ACT 2:4|Do people still speak in tongues?
ACT 2:38|Do I have to be baptized to be saved?
ACT 2:44|Did the first Christians share everything?
ACT 5:5|Why did Ananias die?
ROM 1:20|What about people who never hear?
ROM 3:28|Faith or works?
ROM 7:15|Is Paul talking about himself as a Christian?
ROM 8:28|Does everything really work out for good?
ROM 9:13|Does God choose who will believe?
ROM 13:1|Must Christians always obey the government?
1CO 6:9|Who is Paul talking about?
1CO 7:12|Is this Paul’s opinion or God’s command?
1CO 11:5|Should women cover their heads?
1CO 13:8|Have tongues and prophecy stopped?
1CO 14:34|Should women be silent in church?
1CO 15:29|What is baptism for the dead?
2CO 12:7|What was Paul’s thorn?
EPH 2:8|If it is a gift, do I have to do anything?
EPH 5:22|What does “submit” mean here?
EPH 6:5|Why does Paul not tell slaves to go free?
PHP 2:7|What did Jesus empty Himself of?
COL 1:15|Does “firstborn” mean that Jesus was created?
1TH 4:17|Is this the rapture?
2TH 2:3|Who is the man of lawlessness?
1TI 2:12|Can women teach?
1TI 2:15|Saved through childbearing?
1TI 3:2|Who can lead a church?
HEB 6:4|Can someone lose their salvation?
HEB 10:26|Is there no forgiveness if I keep sinning?
HEB 11:1|What is faith?
JAS 2:24|Does James disagree with Paul?
JAS 5:14|Does God always heal?
1PE 3:19|Who are the spirits in prison?
1PE 3:21|Does baptism save?
2PE 3:8|Why is it taking so long?
1JN 3:9|If I still sin, am I not His?
1JN 5:16|What is the sin that leads to death?
JUD 1:14|Why does Jude quote Enoch?
REV 1:1|What does “soon” mean?
REV 7:4|Who are the 144,000?
REV 13:18|What does 666 mean?
REV 20:2|What are the thousand years?
REV 20:10|Is hell forever?
REV 21:1|Where do we go in the end?
'''

# C4. Talks that read well as a message thread.
CHATS = [
    ('Jesus and Nicodemus', 'JHN 3', 'At night, in private'),
    ('Jesus and the woman at the well', 'JHN 4', 'Noon, by the water'),
    ('Job and his friends', 'JOB 4', 'It turns into an argument'),
    ('Abraham bargains with God', 'GEN 18', 'Fifty? Forty-five? Ten?'),
    ('Moses at the burning bush', 'EXO 3', 'One excuse after another'),
    ('Elijah on the mountain', '1KI 19', 'What are you doing here?'),
    ('Ruth and Naomi', 'RUT 1', 'Do not urge me to leave you'),
    ('Samuel hears his name', '1SA 3', 'Here I am'),
    ('David and Goliath', '1SA 17', 'Before the stone'),
    ('Nathan and David', '2SA 12', 'You are that man'),
    ('God answers Job', 'JOB 38', 'Where were you?'),
    ('Jonah and God', 'JON 4', 'Is it right to be angry?'),
    ('Gabriel and Mary', 'LUK 1', 'How can this be?'),
    ('The man born blind', 'JHN 9', 'Everyone asks him'),
    ('Mary and Martha', 'JHN 11', 'If You had been here'),
    ('Jesus and Pilate', 'JHN 18', 'What is truth?'),
    ('Peter by the fire', 'JHN 21', 'Do you love Me?'),
    ('The road to Damascus', 'ACT 9', 'Who are You, Lord?'),
]

# B3. Witnesses to interview: the voices that say most, and who they are.
WITNESSES = ['Peter', 'Ruth', 'Moses', 'David', 'Mary', 'Mary Magdalene', 'Job', 'Abraham', 'Elijah', 'Paul', 'Thomas', 'Pilate',
             'Samaritan woman', 'Martha', 'Cured man', 'Joseph', 'Jacob', 'Jonah', 'Esther', 'Nehemiah', 'Jeremiah', 'Daniel', 'Isaiah',
             'Hannah', 'Naomi', 'Rahab', 'Gideon', 'Samson', 'Samuel', 'Saul', 'Solomon', 'Nathan', 'John the Baptist', 'Judas Iscariot',
             'Nicodemus', 'Philip the apostle', 'Cornelius', 'Stephen', 'Sarah', 'Eve']

# B11. Threads to pull: a theme and its verses, Genesis to Revelation.
THREADS = [
    ('Water', ['GEN 1:2', 'GEN 7:11', 'EXO 14:21', 'EXO 17:6', 'JOS 3:17', '2KI 5:14', 'PSA 42:1', 'ISA 55:1', 'EZK 47:9', 'MAT 3:16', 'JHN 4:14', 'JHN 7:38', 'JHN 19:34', 'REV 22:1']),
    ('The lamb', ['GEN 4:4', 'GEN 22:8', 'EXO 12:5', 'LEV 14:13', '1SA 7:9', 'ISA 53:7', 'JHN 1:29', 'ACT 8:32', '1CO 5:7', '1PE 1:19', 'REV 5:6', 'REV 7:17', 'REV 21:23']),
    ('Bread', ['GEN 3:19', 'GEN 14:18', 'EXO 16:15', 'LEV 24:5', 'DEU 8:3', 'RUT 1:6', '1KI 17:14', 'PRO 30:8', 'ISA 55:2', 'MAT 4:4', 'MAT 6:11', 'JHN 6:35', 'LUK 22:19', 'ACT 2:42', '1CO 10:17', 'REV 2:17']),
    ('The garden', ['GEN 2:8', 'GEN 3:24', 'NUM 24:6', 'SNG 4:12', 'ISA 51:3', 'EZK 36:35', 'JHN 18:1', 'JHN 19:41', 'JHN 20:15', 'REV 2:7', 'REV 22:2']),
    ('The mountain', ['GEN 8:4', 'GEN 22:14', 'EXO 3:1', 'EXO 19:20', 'DEU 34:1', '1KI 18:20', '1KI 19:11', 'PSA 121:1', 'ISA 2:2', 'MAT 5:1', 'MAT 17:1', 'MAT 28:16', 'HEB 12:22', 'REV 21:10']),
    ('God living with people', ['GEN 3:8', 'GEN 28:16', 'EXO 25:8', 'EXO 40:34', '1KI 8:27', 'EZK 10:18', 'ISA 7:14', 'JHN 1:14', 'JHN 14:23', '1CO 3:16', 'EPH 2:22', 'REV 21:3']),
    ('Light', ['GEN 1:3', 'EXO 10:23', 'EXO 13:21', 'PSA 27:1', 'PSA 119:105', 'ISA 9:2', 'ISA 60:1', 'MAT 5:14', 'JHN 1:5', 'JHN 8:12', 'ACT 9:3', '2CO 4:6', '1JN 1:5', 'REV 22:5']),
    ('The shepherd', ['GEN 48:15', 'NUM 27:17', '1SA 17:34', 'PSA 23:1', 'ISA 40:11', 'JER 23:4', 'EZK 34:11', 'ZEC 13:7', 'LUK 2:8', 'LUK 15:4', 'JHN 10:11', 'JHN 21:17', '1PE 5:4', 'REV 7:17']),
    ('The stranger', ['GEN 12:1', 'GEN 18:2', 'EXO 22:21', 'LEV 19:34', 'DEU 10:19', 'RUT 2:10', 'PSA 146:9', 'JER 7:6', 'MAT 2:14', 'MAT 25:35', 'EPH 2:19', 'HEB 13:2', '1PE 2:11']),
    ('The vine', ['GEN 9:20', 'NUM 13:23', 'PSA 80:8', 'ISA 5:1', 'JER 2:21', 'EZK 15:2', 'HOS 10:1', 'MIC 4:4', 'MAT 21:33', 'JHN 2:9', 'JHN 15:1', 'REV 14:18']),
    ('The king', ['GEN 49:10', 'NUM 24:17', 'JDG 21:25', '1SA 8:7', '2SA 7:16', 'PSA 2:6', 'ISA 9:7', 'ZEC 9:9', 'MAT 2:2', 'MRK 11:10', 'JHN 18:36', 'JHN 19:19', '1CO 15:25', 'REV 19:16']),
    ('Clothes', ['GEN 3:7', 'GEN 3:21', 'GEN 37:3', 'EXO 28:2', 'JOB 29:14', 'ISA 61:10', 'ZEC 3:4', 'LUK 15:22', 'JHN 19:23', 'ROM 13:14', 'COL 3:12', 'REV 7:14', 'REV 19:8']),
    ('The tree', ['GEN 2:9', 'GEN 3:6', 'DEU 21:23', 'PSA 1:3', 'ISA 11:1', 'EZK 17:24', 'DAN 4:10', 'LUK 19:4', 'ACT 5:30', 'GAL 3:13', '1PE 2:24', 'REV 22:2']),
    ('Forgiveness', ['GEN 50:20', 'EXO 34:7', 'LEV 16:30', 'PSA 32:1', 'PSA 103:12', 'ISA 1:18', 'JER 31:34', 'MIC 7:18', 'MAT 6:12', 'MAT 18:22', 'LUK 23:34', 'EPH 4:32', '1JN 1:9']),
    ('Fire', ['GEN 15:17', 'EXO 3:2', 'EXO 13:21', 'LEV 9:24', '1KI 18:38', 'JER 20:9', 'DAN 3:25', 'MAL 3:2', 'LUK 3:16', 'LUK 24:32', 'ACT 2:3', '1CO 3:13', 'HEB 12:29', 'REV 1:14']),
]

# D19. Verses worth following through the centuries.
TRAVEL = ['PSA 23:1', 'JHN 3:16', 'GEN 1:1', 'JHN 1:1', 'MAT 6:9', 'ROM 8:28', '1CO 13:4', 'PSA 46:10', 'ISA 40:31', 'MAT 5:3', 'EPH 2:8', 'PHP 4:13', 'LUK 2:14', 'EXO 20:3', 'REV 21:4']

# C2. The sky over a chapter, where the sound map does not say it, or says it
# wrong: spans of (first verse, sky). An empty sky clears it.
SKY = {
    'GEN 1': [(1, 'dark'), (3, 'dawn'), (6, 'sea'), (14, 'night'), (20, 'day')], 'GEN 2': [(1, 'day')], 'GEN 3': [(1, 'day'), (8, 'dusk')],
    'GEN 7': [(1, 'day'), (11, 'rain')], 'GEN 8': [(1, 'sea'), (13, 'day')], 'GEN 9': [(12, 'dawn')], 'GEN 15': [(5, 'night'), (12, 'dark')], 'GEN 19': [(1, 'dusk'), (4, 'night'), (15, 'dawn'), (24, 'fire'), (27, 'dawn')],
    'GEN 22': [(3, 'dawn')], 'GEN 28': [(11, 'night'), (18, 'dawn')], 'GEN 32': [(22, 'night'), (26, 'dawn')], 'EXO 3': [(1, 'dust'), (2, 'fire')], 'EXO 10': [(13, 'dust'), (21, 'dark')],
    'EXO 12': [(29, 'night')], 'EXO 14': [(20, 'night'), (21, 'storm'), (24, 'dawn')], 'EXO 19': [(16, 'storm')], 'EXO 16': [(13, 'dawn')], 'JOS 10': [(11, 'storm'), (12, 'day')], '1SA 3': [(2, 'night'), (15, 'dawn')], '1SA 28': [(8, 'night')],
    '1KI 18': [(1, 'dust'), (38, 'fire'), (45, 'rain')], '1KI 19': [(4, 'dust'), (9, 'night'), (11, 'storm'), (12, 'day')], '2KI 2': [(11, 'fire'), (12, 'day')], 'JOB 38': [(1, 'storm')], 'PSA 19': [(1, 'day')], 'PSA 23': [(1, 'day'), (4, 'dark'), (5, 'day')],
    'PSA 8': [(1, 'night')], 'PSA 29': [(3, 'storm')], 'PSA 121': [(1, 'dawn')], 'PSA 130': [(1, 'dark'), (6, 'dawn')], 'PSA 139': [(9, 'sea'), (11, 'night')], 'PSA 88': [(1, 'dark')], 'PSA 107': [(4, 'dust'), (23, 'storm'), (29, 'sea')],
    'ISA 9': [(1, 'dark'), (2, 'dawn')], 'ISA 60': [(1, 'dawn')], 'EZK 1': [(4, 'storm')], 'EZK 37': [(1, 'dust')], 'DAN 3': [(19, 'fire')], 'DAN 5': [(1, 'night')], 'DAN 6': [(18, 'night'), (19, 'dawn')], 'JON 1': [(3, 'sea'), (4, 'storm'), (15, 'sea')], 'JON 2': [(1, 'dark')], 'JON 4': [(5, 'day'), (8, 'dust')],
    'MAT 2': [(1, 'night')], 'MAT 8': [(23, 'storm'), (26, 'sea')], 'MAT 14': [(15, 'dusk'), (23, 'night'), (24, 'storm'), (32, 'sea')], 'MAT 17': [(2, 'glory'), (9, 'day')], 'MAT 26': [(20, 'night')], 'MAT 27': [(1, 'dawn'), (45, 'dark')], 'MAT 28': [(1, 'dawn')],
    'MRK 4': [(1, 'sea'), (35, 'dusk'), (37, 'storm'), (39, 'sea')], 'MRK 6': [(35, 'dusk'), (47, 'night')], 'MRK 14': [(17, 'night')], 'MRK 15': [(1, 'dawn'), (33, 'dark')], 'MRK 16': [(1, 'dawn')],
    'LUK 2': [(8, 'night'), (9, 'glory'), (15, 'night')], 'LUK 8': [(23, 'storm'), (24, 'sea')], 'LUK 9': [(28, 'glory'), (37, 'day')], 'LUK 22': [(14, 'night'), (66, 'dawn')], 'LUK 23': [(44, 'dark')], 'LUK 24': [(1, 'dawn'), (13, 'dusk')],
    'JHN 1': [(1, 'dark'), (4, 'dawn'), (19, 'day')], 'JHN 3': [(1, 'night')], 'JHN 4': [(6, 'day')], 'JHN 6': [(16, 'dusk'), (18, 'storm'), (21, 'sea')], 'JHN 13': [(1, 'dusk'), (30, 'night')], 'JHN 18': [(1, 'night'), (28, 'dawn')], 'JHN 19': [(17, 'dark')], 'JHN 20': [(1, 'dawn'), (19, 'dusk')], 'JHN 21': [(1, 'night'), (4, 'dawn')],
    'ACT 2': [(1, 'storm'), (3, 'fire'), (14, 'day')], 'ACT 9': [(3, 'glory'), (8, 'dark')], 'ACT 12': [(6, 'night')], 'ACT 16': [(25, 'night'), (35, 'dawn')], 'ACT 27': [(1, 'sea'), (14, 'storm'), (39, 'dawn')], 'ACT 28': [(2, 'rain'), (11, 'sea')],
    'REV 1': [(12, 'glory')], 'REV 4': [(1, 'glory')], 'REV 6': [(12, 'dark')], 'REV 8': [(5, 'fire')], 'REV 21': [(1, 'dawn'), (10, 'glory')], 'REV 22': [(1, 'dawn')],
}

# Ready-made questions for Siege. {ref}, {words}, {who} and {topic} are filled in.
SIEGE = {
    'detective': 'I half remember a Bible verse and want to find it. This is all I have: “{words}”. Work like a detective. If it could be one of several verses, ask me one short question at a time to narrow it down, such as who was speaking, or whether it felt like comfort or a warning. When you are fairly sure, quote the verse with its reference, and name the next best guess.',
    'witness': 'Let me interview {who}. Answer in the first person, but use only what the Bible records {who} saying and doing, or what is written about them. Give the reference for each thing you say. If the Bible does not tell us, say so plainly and do not make anything up. My question: {words}',
    'thread': 'Trace the theme of {topic} through the Bible, from Genesis to Revelation, in about ten steps. For each step give the reference, a few words from the verse, and one sentence on how it carries the thread on.',
    'margin': 'I am reading {ref}. {words}',
}

# D4. The same shelf in five orders. Books by code; the builder checks that each
# list holds exactly the books that lib/library's canon letters give it.
LAW = 'GEN EXO LEV NUM DEU'
MINOR = 'HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL'
GREEK_MINOR = 'HOS AMO MIC JOL OBA JON NAM HAB ZEP HAG ZEC MAL'
LETTERS_ALL = 'ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD'
NEW = [('Gospels and Acts', 'MAT MRK LUK JHN ACT'), ('Letters', LETTERS_ALL), ('Revelation', 'REV')]
CANONS = [
    ('J', 'Jewish', 'Three parts, Law, Prophets and Writings, whose first letters make the name Tanakh. The same words as the Protestant Old Testament, counted as 24 books, in another order. It ends with Chronicles and the road home.',
     [('Torah', LAW), ('Prophets', 'JOS JDG 1SA 2SA 1KI 2KI ISA JER EZK ' + MINOR), ('Writings', 'PSA PRO JOB SNG RUT LAM ECC EST DAN EZR NEH 1CH 2CH')]),
    ('P', 'Protestant', 'The books of the Hebrew Bible in the order of the Greek one, so that the Old Testament ends with Malachi looking forward. 66 books.',
     [('Law', LAW), ('History', 'JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST'), ('Poetry', 'JOB PSA PRO ECC SNG'), ('Prophets', 'ISA JER LAM EZK DAN ' + MINOR), *NEW]),
    ('C', 'Catholic', 'Seven more books than the Protestant Old Testament, and longer forms of Esther and Daniel. They stand among the others, not apart. 73 books.',
     [('Law', LAW), ('History', 'JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH TOB JDT EST ESG 1MA 2MA'), ('Wisdom', 'JOB PSA PRO ECC SNG WIS SIR'), ('Prophets', 'ISA JER LAM BAR EZK DAN DAG ' + MINOR), *NEW]),
    ('O', 'Orthodox', 'The Old Testament as the first Greek-speaking Christians had it, with 3 Maccabees, 1 Esdras and Psalm 151. The twelve short prophets come before Isaiah.',
     [('Law', LAW), ('History', 'JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH MAN 1ES EZR NEH TOB JDT EST ESG 1MA 2MA 3MA'), ('Poetry and wisdom', 'PSA PS2 JOB PRO ECC SNG WIS SIR'), ('Prophets', GREEK_MINOR + ' ISA JER BAR LAM EZK DAN DAG'), *NEW]),
    ('E', 'Ethiopian', 'The widest Bible of any church, usually counted as 81 books. Enoch and Jubilees are Scripture here, and were kept whole nowhere else. Lists differ, and a few of its books are not in this app.',
     [('Law', LAW + ' JUB'), ('History', 'JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH MAN EZR NEH 1ES 2ES TOB JDT EST ESG'), ('Wisdom', 'JOB PSA PS2 PRO ECC SNG WIS SIR'), ('Prophets', '1EN ISA JER BAR LAM EZK DAN DAG ' + MINOR), *NEW]),
]
