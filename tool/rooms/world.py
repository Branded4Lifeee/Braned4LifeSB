"""What the pages of "Time and place" say. References are checked by build_rooms.py."""

# Kings scoreboard -----------------------------------------------------------
# The kings, years and verdicts come from the charts; here is who spoke to them.
# (name in the charts, kingdom) -> prophets of his reign
PROPHETS = {
    ('Saul', 'one'): 'Samuel', ('David', 'one'): 'Samuel, Nathan and Gad', ('Solomon', 'one'): 'Nathan, Ahijah',
    ('Rehoboam', 'judah'): 'Shemaiah', ('Abijam', 'judah'): 'Iddo', ('Asa', 'judah'): 'Azariah and Hanani', ('Jehoshaphat', 'judah'): 'Micaiah, Jehu son of Hanani, Jahaziel',
    ('Jehoram', 'judah'): 'Elijah, by letter', ('Joash', 'judah'): 'Zechariah son of Jehoiada', ('Amaziah', 'judah'): 'A prophet with no name', ('Azariah (Uzziah)', 'judah'): 'Isaiah, Amos and Hosea',
    ('Jotham', 'judah'): 'Isaiah, Micah', ('Ahaz', 'judah'): 'Isaiah, Micah', ('Hezekiah', 'judah'): 'Isaiah, Micah', ('Manasseh', 'judah'): 'Prophets with no names',
    ('Josiah', 'judah'): 'Huldah, Jeremiah, Zephaniah', ('Jehoahaz', 'judah'): 'Jeremiah', ('Jehoiakim', 'judah'): 'Jeremiah, Uriah', ('Jehoiachin', 'judah'): 'Jeremiah', ('Zedekiah', 'judah'): 'Jeremiah, Ezekiel',
    ('Jeroboam I', 'israel'): 'Ahijah, and a man of God from Judah', ('Baasha', 'israel'): 'Jehu son of Hanani', ('Ahab', 'israel'): 'Elijah, Micaiah', ('Ahaziah', 'israel'): 'Elijah',
    ('Joram (Jehoram)', 'israel'): 'Elisha', ('Jehu', 'israel'): 'Elisha', ('Jehoahaz', 'israel'): 'Elisha', ('Jehoash (Joash)', 'israel'): 'Elisha', ('Jeroboam II', 'israel'): 'Jonah, Amos, Hosea',
    ('Pekah', 'israel'): 'Oded', ('Hoshea', 'israel'): 'Hosea',
}

# Follow the ark ---------------------------------------------------------------
# place, lat, lon, reference, note
ARK = [
    ('Mount Sinai', 28.54, 33.97, 'EXO 25:10', 'Bezalel makes a chest of acacia wood and gold, about the size of a large trunk. The two tablets go inside.'),
    ('Kadesh-barnea', 30.65, 34.42, 'NUM 14:44', 'The people attack without the ark, and lose. It stayed in the camp.'),
    ('The Jordan', 31.84, 35.55, 'JOS 3:15', 'The priests carrying it step into a flooded river, and the water stops.'),
    ('Jericho', 31.87, 35.444, 'JOS 6:11', 'Carried around the city once a day for six days, and seven times on the seventh.'),
    ('Mount Ebal', 32.234, 35.273, 'JOS 8:33', 'Israel stands on both sides of it to hear the blessings and the curses.'),
    ('Bethel', 31.93, 35.22, 'JDG 20:27', 'For a time it is at Bethel, where Israel comes to ask God what to do.'),
    ('Shiloh', 32.055, 35.29, '1SA 3:3', 'Young Samuel sleeps near it on the night God calls his name.'),
    ('Ebenezer', 32.1, 34.95, '1SA 4:4', 'Brought to the battlefield as a lucky charm. Thirty thousand men fall, and the ark is taken.'),
    ('Ashdod', 31.76, 34.66, '1SA 5:2', 'Set beside the idol Dagon, who is found on his face in the morning.'),
    ('Gath', 31.7, 34.85, '1SA 5:8', 'Ashdod sends it on. Gath wishes it had not come.'),
    ('Ekron', 31.78, 34.85, '1SA 5:10', 'The third city cries out as soon as it arrives. After seven months the Philistines give it back.'),
    ('Beth-shemesh', 31.75, 34.976, '1SA 6:12', 'Two cows with no driver walk straight home with it, lowing as they go.'),
    ('Kiriath-jearim', 31.81, 35.1, '1SA 7:1', 'It rests in the house of Abinadab for twenty years and more.'),
    ('House of Obed-edom', 31.79, 35.2, '2SA 6:11', 'Uzzah dies for reaching out to steady it. For three months it waits here, and the house is blessed.'),
    ('Jerusalem, the city of David', 31.773, 35.236, '2SA 6:17', 'It comes up with shouting, music and a dancing king, to a tent.'),
    ('Jerusalem, the temple', 31.778, 35.2355, '1KI 8:6', 'Solomon puts it under the wings of the cherubim. Nothing is in it but the two tablets.'),
    ('After that, no one knows', 31.778, 35.2355, '2CH 35:3', 'Josiah’s order is the last clear mention of it. When Babylon lists what it took from the temple, the ark is not on the list. Jeremiah had already said no one would miss it.'),
]

# The road of a letter -----------------------------------------------------------
ROAD = [
    ('Corinth', 37.906, 22.88, 'ROM 16:23', 'Paul stays with Gaius for the winter, about the year 57, and dictates the longest letter he ever wrote. Tertius holds the pen.', ['Gaius: the host', 'Tertius: who wrote it down, and says hello himself', 'Erastus: who ran the city’s money']),
    ('Cenchreae', 37.885, 22.99, 'ROM 16:1', 'Corinth’s eastern harbor. Phoebe serves the church here, and Paul puts the letter in her hands.', ['Phoebe: a deacon, and a helper of many']),
    ('Across the isthmus to Lechaeum', 37.932, 22.88, 'ACT 18:18', 'To sail west she crosses the narrow neck of land to the other harbor. Small ships were dragged over it on a paved road.', []),
    ('Up the gulf to Patras', 38.25, 21.73, 'ROM 15:19', 'Out through the gulf of Corinth. Paul had preached all the way up this coast, as far as Illyricum.', []),
    ('Brundisium', 40.64, 17.95, 'ACT 27:9', 'The short crossing to Italy, only safe in the sailing months. Here the Appian Way begins.', []),
    ('The Appian Way', 41.13, 14.78, 'ACT 28:15', 'About 360 miles of fitted stone to Rome, two weeks or more on foot. Paul will walk the end of it in chains three years later.', []),
    ('The Three Taverns', 41.55, 12.99, 'ACT 28:15', 'A stop a day or so from the city. This is where believers from Rome will come out to meet Paul.', []),
    ('Rome, the house of Priscilla and Aquila', 41.88, 12.49, 'ROM 16:3', 'No church building, only homes. Phoebe reads it out, or stands by to explain it, and then the greetings begin: twenty-six people by name.', ['Priscilla and Aquila: tentmakers who risked their necks for Paul', 'Epenetus: the first believer in Asia', 'Andronicus and Junia: Paul’s relatives, in prison with him', 'Rufus, and his mother: “a mother to me as well”', 'Tryphena, Tryphosa and Persis: women who worked hard']),
]

# Holy Week ------------------------------------------------------------------------
# day (0 is Palm Sunday), hour, reference, title, text. Hours the Gospels do not give are guesses, marked ~.
WEEK = [
    (0, '10:00', 1, 'LUK 19:38', 'The King comes in', 'Down the Mount of Olives on a borrowed donkey, over coats and branches.'),
    (0, '11:00', 1, 'LUK 19:41', 'He weeps over the city', 'Everyone else is cheering.'),
    (0, '17:00', 0, 'MRK 11:11', 'He looks around the temple', 'It is already late. He goes back to Bethany with the twelve.'),
    (1, '08:00', 0, 'MRK 11:13', 'The fig tree', 'In the morning He is hungry, and finds only leaves.'),
    (1, '10:00', 1, 'MRK 11:15', 'Tables turned over', 'He clears the traders out of the one court where the nations could pray.'),
    (2, '09:00', 1, 'MRK 11:28', '“By what authority?”', 'The leaders come with questions all day long, and stop daring to ask.'),
    (2, '11:00', 1, 'MRK 12:17', 'Whose picture is on the coin?', 'Give to Caesar what is Caesar’s, and to God what is God’s.'),
    (2, '13:00', 1, 'MRK 12:43', 'Two small coins', 'A widow gives more than everyone else.'),
    (2, '16:00', 1, 'MAT 24:3', 'On the Mount of Olives', 'He tells them what is coming. “Keep watch.”'),
    (3, '12:00', 1, 'MAT 26:7', 'Perfume worth a year’s wages', 'At Bethany a woman pours it out. He says she has prepared Him for burial.'),
    (3, '15:00', 1, 'MAT 26:15', 'Thirty pieces of silver', 'Judas asks the priests what they will give him.'),
    (4, '12:00', 1, 'LUK 22:10', 'Follow the man with the jar', 'Peter and John get the upper room ready.'),
    (4, '18:00', 0, 'JHN 13:5', 'He washes their feet', 'Including the feet of the man who will betray Him.'),
    (4, '19:00', 1, 'LUK 22:19', 'Bread and wine', '“This is My body, given for you.”'),
    (4, '22:00', 1, 'LUK 22:42', 'Gethsemane', '“Not My will, but Yours be done.” His friends are asleep.'),
    (4, '23:30', 1, 'LUK 22:48', 'A kiss', 'Torches, swords and clubs, for a man who taught in public every day.'),
    (5, '01:00', 1, 'JHN 18:13', 'Before Annas and Caiaphas', 'A trial at night, with witnesses who do not agree.'),
    (5, '04:30', 1, 'LUK 22:60', 'The rooster crows', 'The Lord turns and looks at Peter.'),
    (5, '06:00', 0, 'JHN 18:28', 'Before Pilate', '“Are You the King of the Jews?”'),
    (5, '07:30', 1, 'LUK 23:11', 'Sent to Herod', 'He asks many questions and gets no answer.'),
    (5, '08:30', 1, 'MAT 27:26', 'Barabbas goes free', 'Pilate washes his hands. Jesus is flogged.'),
    (5, '09:00', 0, 'MRK 15:25', 'They crucify Him', 'It was the third hour. “Father, forgive them.”'),
    (5, '12:00', 0, 'LUK 23:44', 'Darkness at noon', 'For three hours, over all the land.'),
    (5, '15:00', 0, 'LUK 23:46', '“It is finished”', 'The curtain in the temple tears from top to bottom.'),
    (5, '17:00', 1, 'JHN 19:38', 'A borrowed tomb', 'Joseph and Nicodemus wrap Him in linen before the Sabbath begins.'),
    (6, '09:00', 1, 'MAT 27:66', 'A sealed stone', 'Guards are set. His friends rest, because it is the Sabbath, and think it is over.'),
    (7, '05:30', 1, 'JHN 20:1', 'While it was still dark', 'Mary Magdalene comes to the tomb, and the stone is moved.'),
    (7, '06:30', 1, 'JHN 20:16', '“Mary”', 'She thought He was the gardener.'),
    (7, '16:00', 1, 'LUK 24:15', 'The road to Emmaus', 'He walks with them for miles, and they do not know Him.'),
    (7, '19:30', 1, 'JHN 20:19', '“Peace be with you”', 'Behind locked doors, He stands among them.'),
]

# Found in the ground ------------------------------------------------------------------
# title, found (year, place), sure | likely | debated, reference, what, why, where it is now
FOUND = [
    ('The Tel Dan stone', '1993, Tel Dan', 'sure', '2SA 7:16', 'An Aramean king boasts of beating the king of Israel and the “House of David”.', 'The first mention of David outside the Bible, carved about a century and a half after him.', 'Israel Museum, Jerusalem'),
    ('The Dead Sea Scrolls', '1947 onward, Qumran', 'sure', 'ISA 40:8', 'Some 900 scrolls in eleven caves, with parts of every Old Testament book but Esther.', 'A thousand years older than the copies we had, and the wording is very close.', 'Israel Museum, Jerusalem'),
    ('Hezekiah’s tunnel', '1838 and 1880, Jerusalem', 'sure', '2KI 20:20', 'A water tunnel of 533 meters cut through rock, with a note on the wall about the two teams meeting in the middle.', 'You can still walk through it, up to your knees in water.', 'Jerusalem; the writing is in Istanbul'),
    ('Sennacherib’s prism', '1830, Nineveh', 'sure', '2KI 18:13', 'The Assyrian king says he shut Hezekiah up in Jerusalem “like a bird in a cage”.', 'He lists the towns he took. He never says he took Jerusalem.', 'British Museum and Chicago'),
    ('The Lachish reliefs', '1847, Nineveh', 'sure', '2KI 18:14', 'Wall carvings of Assyria storming a city of Judah, with ramps, archers and families led away.', 'The siege ramp itself is still there at Lachish.', 'British Museum, London'),
    ('The Cyrus cylinder', '1879, Babylon', 'sure', 'EZR 1:2', 'Cyrus says he sent captured peoples and their gods back home.', 'It does not name the Jews, but it is just the policy Ezra describes.', 'British Museum, London'),
    ('The Mesha stone', '1868, Dibon in Jordan', 'sure', '2KI 3:4', 'King Mesha of Moab tells his side of the war with Israel, and names Omri and the Lord.', 'The same king and the same war as in Kings.', 'The Louvre, Paris'),
    ('The black obelisk', '1846, Nimrud', 'likely', '2KI 10:34', 'A king bows to the ground before Shalmaneser: “Jehu, son of Omri”.', 'If it is Jehu or his envoy, it is the only picture we have of a king of Israel.', 'British Museum, London'),
    ('Shishak’s list at Karnak', 'Known since 1825, Egypt', 'sure', '1KI 14:25', 'Pharaoh Shoshenq lists the towns he struck in Israel and Judah.', 'Jerusalem is not among the names that can still be read.', 'Karnak, Egypt'),
    ('Merneptah’s stone', '1896, Thebes', 'sure', 'JDG 2:7', '“Israel is laid waste.” Written about 1208 BC.', 'The oldest certain mention of Israel anywhere.', 'Cairo'),
    ('The silver scrolls', '1979, Ketef Hinnom', 'sure', 'NUM 6:24', 'Two tiny rolls of silver with “The Lord bless you and keep you”.', 'From about 600 BC, the oldest Bible words ever found.', 'Israel Museum, Jerusalem'),
    ('The Pilate stone', '1961, Caesarea', 'sure', 'LUK 3:1', 'A building stone with the name of Pontius Pilate, prefect of Judea.', 'Found face down, used again as a step in the theater.', 'Israel Museum, Jerusalem'),
    ('The Caiaphas bone box', '1990, Jerusalem', 'likely', 'MAT 26:57', 'A richly carved bone box marked “Joseph son of Caiaphas”.', 'Josephus gives the high priest just that name. Some scholars read it another way.', 'Israel Museum, Jerusalem'),
    ('The pool of Bethesda', '1888 onward, Jerusalem', 'sure', 'JHN 5:2', 'A double pool with columns on four sides and one across the middle: five porches.', 'Before it was dug up, some said John had made it up.', 'Saint Anne’s church, Jerusalem'),
    ('The pool of Siloam', '2004, Jerusalem', 'sure', 'JHN 9:7', 'Broad stone steps found by workmen mending a pipe.', 'From the days of Jesus.', 'Jerusalem'),
    ('The Gallio stone', '1905, Delphi', 'sure', 'ACT 18:12', 'A letter of the emperor Claudius that names Gallio as governor.', 'It lets us date Paul’s stay in Corinth to within a year or two.', 'Delphi, Greece'),
    ('The Erastus pavement', '1929, Corinth', 'debated', 'ROM 16:23', '“Erastus laid this pavement at his own expense.”', 'Perhaps the city official who greets Rome in Paul’s letter, perhaps another man, and perhaps later.', 'Corinth, Greece'),
    ('The Galilee boat', '1986, Sea of Galilee', 'sure', 'MRK 4:36', 'A fishing boat of the first century, 27 feet long, found in the mud in a drought.', 'Not His boat, but one just like it. It would have held about fifteen.', 'Kibbutz Ginosar, Israel'),
    ('The warning stone', '1871, Jerusalem', 'sure', 'ACT 21:28', '“No foreigner may enter.” Whoever is caught has himself to blame for his death.', 'This is the wall Paul was accused of bringing a Greek past.', 'Istanbul'),
    ('Peter’s house', '1968, Capernaum', 'likely', 'MRK 1:29', 'One house among many whose walls were plastered in the first century and scratched with prayers to Jesus.', 'Christians were meeting there very early and believed it was his.', 'Capernaum, Israel'),
    ('The seal of Baruch', '1975', 'debated', 'JER 36:4', 'A clay seal reading “Berekhyahu son of Neriyahu the scribe”.', 'It came from a dealer, not a dig, and most experts now think it is a fake.', 'Private collection'),
    ('The James bone box', '2002', 'debated', 'GAL 1:19', '“James, son of Joseph, brother of Jesus.”', 'The box is old. Whether the last words are is still argued over, after a seven-year trial.', 'Private collection'),
    ('Hezekiah’s own seal', '2009, Jerusalem', 'sure', '2KI 18:1', '“Belonging to Hezekiah, son of Ahaz, king of Judah.”', 'Dug up in a rubbish heap beside the palace, with the print of the cloth it closed.', 'Jerusalem'),
    ('Jericho’s fallen walls', '1930 and 1952', 'debated', 'JOS 6:20', 'Garstang dated the burned city to Joshua’s time. Kenyon dated it 150 years earlier.', 'Everyone agrees that it burned, with its grain still in the jars. The date is still argued.', 'Tell es-Sultan'),
]

# Meanwhile, elsewhere --------------------------------------------------------------------
# year, Bible title, reference, then others by region
MEANWHILE = [
    (-2000, 'Abraham leaves Ur', 'GEN 12:1', {'Egypt': 'The pyramids are already five hundred years old.', 'China': 'Farmers settle along the Yellow River. The Xia, the first dynasty of legend, begins about now.', 'Greece': 'The first palaces go up on Crete.', 'Britain': 'The great stones of Stonehenge have stood for about five centuries.', 'The Americas': 'Pottery and villages spread along the coast of Peru.'}),
    (-1700, 'Joseph in Egypt', 'GEN 41:41', {'Egypt': 'Rulers from Canaan, the Hyksos, are taking power in the delta.', 'Babylon': 'Hammurabi’s laws have just been carved in stone.', 'Greece': 'Crete has flushing drains and painted walls.', 'India': 'The great cities of the Indus are emptying.', 'China': 'The Shang kings are about to begin.'}),
    (-1446, 'The exodus', 'EXO 14:21', {'Egypt': 'The empire is at its height, from Sudan to Syria.', 'Greece': 'Warriors of Mycenae are buried in gold masks.', 'China': 'Shang priests heat bones and read the cracks.', 'Turkey': 'The Hittites are learning to smelt iron.', 'The Americas': 'The Olmecs are about to build the first cities of Mexico.'}),
    (-1200, 'The judges', 'JDG 4:4', {'Greece': 'The palaces burn. Later poets will sing of a war at Troy.', 'Egypt': 'Raiders from the sea attack, and some settle on the coast: the Philistines.', 'China': 'The first Chinese writing we can read is cut on bones and shells.', 'Turkey': 'The Hittite empire vanishes.', 'The Americas': 'The Olmecs carve giant stone heads.'}),
    (-1000, 'David is king', '2SA 5:4', {'China': 'The Zhou have taken the throne, and say heaven gave it to them.', 'Egypt': 'Split in two and weak, which leaves room for a kingdom in Israel.', 'Greece': 'A dark age. They have forgotten how to write.', 'Lebanon': 'Sailors of Tyre are spreading an alphabet that yours comes from.', 'India': 'The hymns of the Vedas are passed on by heart.'}),
    (-860, 'Elijah on Carmel', '1KI 18:21', {'Iraq': 'Assyria builds a palace guarded by winged bulls.', 'Tunisia': 'Settlers from Tyre are about to found Carthage.', 'Greece': 'Pots with circles and lines, and the first stirrings of a new age.', 'China': 'Poems are being made that schoolchildren still learn.', 'Peru': 'Pilgrims climb to the stone temple of Chavín.'}),
    (-740, 'Isaiah sees the Lord', 'ISA 6:1', {'Greece': 'The first Olympic games have been run, and Homer’s poems are taking shape.', 'Italy': 'Rome is said to have been founded, a few huts on a hill.', 'Iraq': 'Assyria invents the standing army.', 'China': 'The Zhou king has fled east, and the lords do as they like.', 'Sudan': 'Kings of Kush are marching north to rule Egypt.'}),
    (-586, 'Jerusalem burns', '2KI 25:9', {'Greece': 'Thales predicts an eclipse, and Solon reforms Athens.', 'India': 'The Buddha is born in this century.', 'China': 'Confucius will be born in thirty-five years.', 'Iraq': 'Babylon is the largest city in the world.', 'Africa': 'It is said that sailors from Tyre have just gone all the way around it.'}),
    (-445, 'Nehemiah’s wall', 'NEH 6:15', {'Greece': 'The Parthenon is going up. Socrates is a young man.', 'Italy': 'Rome has just written down its first laws.', 'Persia': 'One king rules from Egypt to India, with a postal service.', 'China': 'The age of the warring states is near.', 'Mexico': 'The first pyramids rise at Monte Albán.'}),
    (-164, 'The temple is cleaned', '1MA 4:52', {'China': 'The Han dynasty. Paper is on its way.', 'Italy': 'Rome has beaten Hannibal and will soon burn Carthage.', 'Turkey': 'The altar of Pergamum is being carved.', 'India': 'A Greek king in India is having long talks with a Buddhist monk.', 'Mexico': 'Teotihuacan is a small town that will become a giant.'}),
    (-5, 'Jesus is born', 'LUK 2:7', {'Italy': 'Augustus says he found Rome brick and left it marble.', 'China': 'Astronomers write down a new star that shone for seventy days.', 'India': 'Roman ships ride the monsoon to buy pepper.', 'Britain': 'Not Roman yet. Fifty years to go.', 'Peru': 'The Nazca are drawing giant birds in the desert.'}),
    (33, 'The cross and the empty tomb', 'JHN 20:16', {'Italy': 'Tiberius rules from Capri, and trusts no one.', 'China': 'The Han are back on the throne after a rebellion.', 'Mexico': 'The pyramid of the sun is being planned at Teotihuacan.', 'India': 'Kings strike coins in Greek letters.', 'Ethiopia': 'Axum is growing rich on trade. One of its neighbors’ officials is about to read Isaiah.'}),
    (70, 'The temple falls', 'LUK 21:6', {'Italy': 'The Colosseum is begun, paid for with treasure from Jerusalem.', 'China': 'The first Buddhist temple in China is two years old.', 'Britain': 'Boudica’s revolt has just been crushed.', 'Peru': 'The Moche are building pyramids of mud brick.', 'India': 'The Kushan kings open the silk road.'}),
]

# Bible kitchen -----------------------------------------------------------------------------
KITCHEN = [
    ('Lentil stew', 'GEN 25:34', 'What Esau sold his birthright for. Red lentils cook fast, which matters if you are that hungry.', 'Serves 4, 40 minutes', ['1½ cups red lentils, rinsed', '1 onion, chopped', '2 cloves garlic', '2 carrots, sliced', '1 teaspoon ground cumin', '1 teaspoon ground coriander', '5 cups water', 'Olive oil, salt'], ['Soften the onion and carrots in a good pour of olive oil, about 8 minutes.', 'Add the garlic, cumin and coriander and stir for a minute.', 'Add the lentils and water, bring to a boil, then simmer for 25 minutes until they fall apart.', 'Salt it at the end. Eat it with flatbread, and keep your birthright.']),
    ('Unleavened bread', 'EXO 12:39', 'There was no time to let it rise. Three ingredients, and you can be out of the door in half an hour.', 'Makes 8, 25 minutes', ['2 cups flour, part barley if you can find it', '¾ cup warm water', '½ teaspoon salt', 'A little olive oil'], ['Mix, and knead for 3 minutes until smooth.', 'Divide into 8 and roll each as thin as you can.', 'Prick all over with a fork.', 'Cook in a dry, very hot pan, a minute or two on each side, until spotted brown.']),
    ('Ezekiel’s bread', 'EZK 4:9', 'Not health food: siege food. It was scrapings from the bottom of six jars.', '1 loaf, 3 hours', ['2 cups wheat flour', '½ cup barley flour', '¼ cup spelt flour', '¼ cup millet flour', '¼ cup cooked lentils, mashed', '¼ cup cooked beans, mashed', '2 teaspoons yeast', '1¼ cups warm water', '1 tablespoon honey', '1½ teaspoons salt'], ['Stir the yeast and honey into the water and wait until it foams.', 'Mix in everything else and knead for 10 minutes. It will be sticky.', 'Let it rise for 1½ hours, shape it into a loaf, and let it rise for 40 minutes more.', 'Bake at 375°F (190°C) for 40 minutes.']),
    ('Abigail’s fig cakes', '1SA 25:18', 'Two hundred of these helped stop a massacre. They keep for weeks, which is why travelers and armies carried them.', 'Makes 10, 15 minutes', ['2 cups dried figs, stems cut off', '½ cup walnuts or almonds', '1 tablespoon honey', 'A pinch of cinnamon'], ['Chop the figs and nuts together until they stick.', 'Work in the honey and cinnamon with wet hands.', 'Press into flat cakes and leave them to dry overnight.']),
    ('Breakfast on the beach', 'JHN 21:9', 'Fish on a charcoal fire, cooked by the risen Jesus for seven tired men.', 'Serves 4, 25 minutes', ['4 whole small fish, such as tilapia, cleaned', 'Olive oil and salt', '1 lemon', 'Flatbread'], ['Heat a grill or a heavy pan until very hot.', 'Oil and salt the fish, inside and out.', 'Cook for 5 to 6 minutes on each side, until the skin is crisp and the flesh flakes.', 'Squeeze the lemon over it and tear the bread.']),
    ('Roasted grain', 'RUT 2:14', 'Boaz passed it to Ruth at lunch, and she had enough left to take home. The snack food of the harvest.', 'Serves 4, 15 minutes', ['1 cup wheat berries or barley, soaked overnight and dried', 'Salt', 'Olive oil or vinegar for dipping bread'], ['Heat a heavy dry pan.', 'Add the grain in one layer and shake until it browns and pops, about 8 minutes.', 'Salt it. Eat it warm, with bread dipped in vinegar the way Boaz did.']),
    ('Passover bitter herbs', 'EXO 12:8', 'Bitter on purpose, so that every child would ask why.', 'Serves 6, 10 minutes', ['1 head romaine lettuce', 'A handful of endive or chicory', 'A bunch of parsley', 'A bowl of salt water'], ['Tear the leaves and lay them out.', 'Dip the parsley in the salt water, for tears, and eat it first.', 'Eat the rest with unleavened bread, and tell the story.']),
    ('Honey cakes like manna', 'EXO 16:31', 'Manna tasted like wafers made with honey. This is as close as a kitchen gets.', 'Makes 16, 25 minutes', ['1½ cups flour', '⅓ cup olive oil', '⅓ cup honey', '1 teaspoon coriander seed, crushed', 'A pinch of salt', '3 tablespoons water'], ['Mix everything to a soft dough.', 'Roll thin and cut into rounds.', 'Bake at 350°F (175°C) for 10 to 12 minutes, until just gold at the edges.']),
    ('Daniel’s vegetables', 'DAN 1:12', 'Ten days of this, and four students looked better than everyone at the king’s table.', 'Serves 4, 45 minutes', ['1 cup dried split peas or a can of chickpeas', '2 onions', '1 cucumber', '1 bunch greens', '2 leeks', 'Olive oil, salt, cumin'], ['Cook the peas until soft, or drain the can.', 'Fry the onions and leeks slowly in oil until sweet.', 'Fold in the greens until they wilt, then the peas, salt and cumin.', 'Serve with raw cucumber.']),
    ('The fatted calf, more or less', 'LUK 15:23', 'Meat was for feasts. This is what a whole village smelled when the son came home.', 'Serves 6, 3 hours', ['3 pounds beef or lamb shoulder', '2 onions', '4 cloves garlic', '1 tablespoon cumin', '1 teaspoon coriander', 'Hyssop, or thyme and oregano', '1 cup water', 'Olive oil, salt'], ['Rub the meat with oil, salt and spices.', 'Brown it on all sides in a heavy pot.', 'Add the onions, garlic, herbs and water, and cover.', 'Cook at 300°F (150°C) for 3 hours, until it falls apart. Invite someone who has been away.']),
]

# Weather and seasons ------------------------------------------------------------------------------
# Hebrew month, our months, weather, what the farmer is doing, feast, (story, reference, why the season matters)
SEASONS = [
    ('Nisan', 'March and April', 'The last rains, and flowers everywhere', 'Barley is ripe', 'Passover, Unleavened Bread, Firstfruits', [('Israel crosses the Jordan', 'JOS 3:15', 'The river is at its widest, fed by snow melting on Hermon. It could not have been a worse day to cross.'), ('The fig tree with leaves', 'MRK 11:13', 'Leaves in early spring should mean small early figs. This tree was all show.')]),
    ('Iyyar', 'April and May', 'The hot east wind blows', 'Barley harvest', '', [('Ruth starts gleaning', 'RUT 1:22', 'She arrives just as barley harvest begins, the best week of the year to have nothing.')]),
    ('Sivan', 'May and June', 'Dry, with no rain until autumn', 'Wheat harvest', 'Weeks, or Pentecost', [('Samuel calls down thunder', '1SA 12:17', 'Rain in wheat harvest never happens. That is what made it a sign.'), ('Pentecost', 'ACT 2:1', 'A harvest feast, with visitors from everywhere. Three thousand are gathered in that day.')]),
    ('Tammuz', 'June and July', 'Heavy dew and long heat', 'The first grapes', '', [('Gideon’s fleece', 'JDG 6:38', 'Summer dew is so heavy that you can wring out a bowl of water.')]),
    ('Av', 'July and August', 'The hottest weeks', 'Grapes, figs and olives swell', '', [('The temple burns', 'JER 52:12', 'Both temples were lost in this month, more than six centuries apart.')]),
    ('Elul', 'August and September', 'Still, with morning mist', 'Dates and summer figs', '', [('The vineyard song', 'ISA 5:2', 'Isaiah sings it when every family is out in the vineyards, looking for good grapes.')]),
    ('Tishri', 'September and October', 'The first rains, if they come', 'Plowing starts', 'Trumpets, Atonement, Shelters', [('“If anyone is thirsty”', 'JHN 7:37', 'At Shelters the priests poured out water and prayed for rain. That is when Jesus stood up and shouted.')]),
    ('Heshvan', 'October and November', 'Rain in earnest', 'Sowing wheat and barley', '', [('The sower', 'MAT 13:4', 'Seed was thrown by hand and then plowed in, so some always fell on the path.')]),
    ('Kislev', 'November and December', 'Cold and wet', 'Grain comes up green', 'Dedication, or Hanukkah', [('Jesus in Solomon’s porch', 'JHN 10:22', 'John adds “it was winter”. Everyone had moved under the roof.')]),
    ('Tebeth', 'December and January', 'The coldest rain, and sometimes snow', 'Little can be done', '', [('A king by the fire', 'JER 36:22', 'Jehoiakim has a brazier lit for the cold, and feeds it with Jeremiah’s scroll.')]),
    ('Shebat', 'January and February', 'Rain easing', 'Almond trees flower', '', [('Jeremiah’s almond branch', 'JER 1:11', 'The first tree to wake. In Hebrew its name sounds like “watching”.')]),
    ('Adar', 'February and March', 'Showers and sun, the latter rain', 'Flax is pulled', 'Purim', [('Elijah prays for rain', '1KI 18:44', 'A cloud as small as a hand. After three years, everyone knew what it meant.'), ('Rahab’s roof', 'JOS 2:6', 'Flax was drying on it, pulled just before the barley. It hid two spies.')]),
]

# A day in the life ------------------------------------------------------------------------------------
# key, title, when, scenes (hour, title, text, reference, question, [(choice, what happens)])
LIVES = [
    ('shepherd', 'A shepherd near Bethlehem', 'About 1000 BC', [
        (4, 'The last watch', 'You are lying across the gap in the stone wall. There is no gate. You are the gate.', 'JHN 10:7', 'Something moves in the dark.', [('Throw a stone with your sling', 'It lands with a crack beside a jackal, and he is gone. Shepherds could hit a target the width of a hair.'), ('Wait and count the sheep', 'All forty. It was only the wind in the thorns. You do not sleep again.')]),
        (6, 'Counting out', 'They pass under your staff one by one. You know each by name, and they know your voice.', 'JHN 10:3', 'One is limping.', [('Check her hoof', 'A thorn. You pull it, and rub in olive oil.'), ('Carry her', 'She rides on your shoulders all morning. She weighs as much as a child of ten.')]),
        (9, 'Finding grass', 'The hills are brown by now. Green pasture is a few tufts at a time, and you have to know where.', 'PSA 23:2', '', []),
        (12, 'Still water', 'Sheep are afraid of moving water. You block the stream with stones to make a quiet pool.', 'PSA 23:2', '', []),
        (15, 'The dark valley', 'The short way home is a dry gorge with cliffs on both sides. Bears like it too.', 'PSA 23:4', 'Which way?', [('Through the gorge', 'You walk in front with the rod. They follow, because you are there.'), ('The long way round', 'Two more hours, and you get back by moonlight.')]),
        (18, 'Oil and thorns', 'At the fold you check every head for cuts and ticks, and pour on oil.', 'PSA 23:5', '', []),
        (21, 'Stars', 'Bread, cheese, a flute, and more stars than anyone in a city will ever see again.', 'PSA 8:3', '', []),
    ]),
    ('priest', 'A priest in the temple', 'About AD 20', [
        (4, 'Knocking', 'The man in charge knocks. Whoever wants to serve must already have bathed in cold water.', 'EXO 30:20', '', []),
        (5, 'Drawing lots', 'There are far more priests than jobs, so they draw lots for each one. Most men never once get to burn the incense.', 'LUK 1:9', 'What do you hope for?', [('The incense', 'Not today. You have hoped for it for twenty years.'), ('Clearing the ashes', 'You get it. The first job of the day, alone in the dark by the great altar.')]),
        (6, 'The gates open', 'A priest looks east. “Is it light as far as Hebron?” The great doors open with a groan people say you can hear in Jericho.', 'PSA 118:19', '', []),
        (9, 'The morning lamb', 'One lamb, every morning, for the whole nation, while the Levites sing the psalm of the day.', 'EXO 29:39', '', []),
        (12, 'People, all day', 'A poor couple with two doves. A man with a bull. You are a butcher, a cook, a health inspector and a comforter.', 'LEV 5:7', 'A mother has only a handful of flour.', [('Accept it', 'The law says flour is enough. You burn a pinch of it, and she goes home clean.'), ('Send her to buy doves', 'An older priest stops you, and quotes the law. You feel yourself turn red.')]),
        (15, 'The evening lamb', 'The ninth hour, the hour of prayer. Everyone in the courts stops, and incense goes up.', 'ACT 3:1', '', []),
        (18, 'The blessing', 'You raise your hands with the others: “The Lord bless you and keep you.” Then your week is over, and you walk home to your village.', 'NUM 6:24', '', []),
    ]),
    ('fisherman', 'A fisherman on Galilee', 'About AD 30', [
        (18, 'Setting out', 'Fish see the net by day, so you work at night. Five men, one boat, a linen net and a torch.', 'LUK 5:5', '', []),
        (21, 'The first throw', 'You circle and drop the long net, then row back in and pull. Six hundred pounds of wet rope.', 'MAT 13:47', 'Nothing in it.', [('Go deeper', 'Nothing there either. It is that kind of night.'), ('Go back to the river mouth', 'A dozen small ones. Enough for breakfast.')]),
        (0, 'Wind', 'The lake is a bowl, with cold air falling from the hills. A storm can come in ten minutes.', 'MRK 4:37', 'The waves are coming over the side.', [('Row for the shore', 'Three hours of rowing for three miles.'), ('Bail and pray', 'Both, as hard as you can. By two it is flat again, as if nothing had happened.')]),
        (4, 'Sorting', 'Catfish have no scales, so they go back in. Tilapia and sardines go in the baskets.', 'MAT 13:48', '', []),
        (6, 'Washing nets', 'Every night’s weed is picked out by hand, and every hole mended before you can sleep.', 'MRK 1:19', '', []),
        (8, 'The tax booth', 'At the harbor a man takes his share of the catch for Herod, and some for himself. His name is Levi.', 'MRK 2:14', 'He holds out his hand.', [('Pay and say nothing', 'Nobody ever says anything to him, except one man, who will say “Follow Me”.'), ('Tell him what you think', 'He has heard it before. It goes on the bill.')]),
        (10, 'A crowd on the beach', 'A teacher asks to borrow your boat and sits in it to speak. Then He says to put out into deep water.', 'LUK 5:4', '', []),
    ]),
    ('soldier', 'A Roman soldier in Judea', 'About AD 33', [
        (5, 'Trumpet', 'Eight men to a tent, one mill, one mule. Your grain ration is wheat, and you grind it yourself.', 'LUK 3:14', '', []),
        (7, 'Kit', 'Belt, mail, sandals with nails, shield, helmet, sword. About seventy pounds with the pack.', 'EPH 6:14', '', []),
        (9, 'One mile', 'The law lets you make any local carry your pack for one mile. You point at a man on his way to work.', 'MAT 5:41', 'At the milestone he keeps walking.', [('Ask him why', '“A teacher told us to go two.” You do not know what to say.'), ('Take the pack back', 'He nods, and wishes you peace. Nobody has done that since you got here.')]),
        (12, 'Crowd control', 'Passover. Four times as many people as the city can hold, and every one remembers being set free.', 'ACT 21:31', '', []),
        (15, 'Execution duty', 'Four men to a cross, and you share out the clothes. You have done this before. It has never gone dark before.', 'MAT 27:54', 'The centurion says something under his breath.', [('Listen', '“Truly this was the Son of God.”'), ('Keep looking at the ground', 'It is shaking.')]),
        (18, 'Pay', 'A denarius a day, less your food, boots and tent. Twenty-five years, and then a piece of land, if you live.', 'LUK 3:14', '', []),
        (22, 'Night watch', 'Fall asleep on watch and you can be beaten to death. Four watches, until the rooster.', 'MRK 13:35', '', []),
    ]),
]

# Night sky ------------------------------------------------------------------------------------------------
# name: [ra hours, dec degrees, magnitude]
STARS = {
    'Betelgeuse': (5.92, 7.41, 0.5), 'Rigel': (5.24, -8.2, 0.1), 'Bellatrix': (5.42, 6.35, 1.6), 'Saiph': (5.8, -9.67, 2.1), 'Alnitak': (5.68, -1.94, 1.8), 'Alnilam': (5.6, -1.2, 1.7), 'Mintaka': (5.53, -0.3, 2.2), 'Meissa': (5.59, 9.93, 3.4),
    'Alcyone': (3.79, 24.1, 2.9), 'Atlas': (3.82, 24.05, 3.6), 'Electra': (3.75, 24.11, 3.7), 'Maia': (3.76, 24.37, 3.9), 'Merope': (3.77, 23.95, 4.2), 'Taygeta': (3.75, 24.47, 4.3), 'Pleione': (3.82, 24.14, 5.0),
    'Aldebaran': (4.6, 16.51, 0.9), 'Elnath': (5.44, 28.61, 1.7), 'Ain': (4.48, 19.18, 3.5), 'Theta Tau': (4.48, 15.87, 3.4), 'Gamma Tau': (4.33, 15.63, 3.6),
    'Dubhe': (11.06, 61.75, 1.8), 'Merak': (11.03, 56.38, 2.4), 'Phecda': (11.9, 53.69, 2.4), 'Megrez': (12.26, 57.03, 3.3), 'Alioth': (12.9, 55.96, 1.8), 'Mizar': (13.4, 54.93, 2.2), 'Alkaid': (13.79, 49.31, 1.9),
    'Polaris': (2.53, 89.26, 2.0), 'Kochab': (14.85, 74.16, 2.1), 'Pherkad': (15.35, 71.83, 3.0),
    'Arcturus': (14.26, 19.18, 0.0), 'Izar': (14.75, 27.07, 2.4), 'Muphrid': (13.91, 18.4, 2.7), 'Seginus': (14.53, 38.31, 3.0), 'Nekkar': (15.03, 40.39, 3.5), 'Delta Boo': (15.26, 33.31, 3.5),
    'Sirius': (6.75, -16.72, -1.5), 'Procyon': (7.66, 5.22, 0.3), 'Castor': (7.58, 31.89, 1.6), 'Pollux': (7.76, 28.03, 1.1), 'Alhena': (6.63, 16.4, 1.9), 'Capella': (5.28, 46.0, 0.1),
    'Regulus': (10.14, 11.97, 1.4), 'Denebola': (11.82, 14.57, 2.1), 'Algieba': (10.33, 19.84, 2.0), 'Zosma': (11.24, 20.52, 2.6), 'Epsilon Leo': (9.76, 23.77, 3.0), 'Eta Leo': (10.12, 16.76, 3.5),
    'Spica': (13.42, -11.16, 1.0), 'Porrima': (12.69, -1.45, 2.7), 'Vindemiatrix': (13.04, 10.96, 2.8),
    'Antares': (16.49, -26.43, 1.1), 'Shaula': (17.56, -37.1, 1.6), 'Dschubba': (16.01, -22.62, 2.3), 'Sargas': (17.62, -43.0, 1.9), 'Epsilon Sco': (16.84, -34.29, 2.3), 'Graffias': (16.09, -19.81, 2.6),
    'Vega': (18.62, 38.78, 0.0), 'Altair': (19.85, 8.87, 0.8), 'Deneb': (20.69, 45.28, 1.3), 'Sadr': (20.37, 40.26, 2.2), 'Albireo': (19.51, 27.96, 3.1), 'Gienah': (20.77, 33.97, 2.5),
    'Fomalhaut': (22.96, -29.62, 1.2), 'Markab': (23.08, 15.21, 2.5), 'Scheat': (23.06, 28.08, 2.4), 'Algenib': (0.22, 15.18, 2.8), 'Alpheratz': (0.14, 29.09, 2.1), 'Mirach': (1.16, 35.62, 2.1), 'Almach': (2.06, 42.33, 2.1),
    'Hamal': (2.12, 23.46, 2.0), 'Sheratan': (1.91, 20.81, 2.6), 'Schedar': (0.68, 56.54, 2.2), 'Caph': (0.15, 59.15, 2.3), 'Gamma Cas': (0.95, 60.72, 2.5), 'Ruchbah': (1.43, 60.24, 2.7), 'Segin': (1.91, 63.67, 3.4),
    'Mirfak': (3.41, 49.86, 1.8), 'Algol': (3.14, 40.96, 2.1), 'Alphard': (9.46, -8.66, 2.0), 'Canopus': (6.4, -52.7, -0.7), 'Achernar': (1.63, -57.24, 0.5), 'Rigil Kentaurus': (14.66, -60.83, -0.3), 'Hadar': (14.06, -60.37, 0.6), 'Acrux': (12.44, -63.1, 0.8), 'Mimosa': (12.8, -59.69, 1.3), 'Gacrux': (12.52, -57.11, 1.6), 'Delta Cru': (12.25, -58.75, 2.8),
    'Alphecca': (15.58, 26.71, 2.2), 'Rasalhague': (17.58, 12.56, 2.1), 'Nunki': (18.92, -26.3, 2.0), 'Kaus Australis': (18.4, -34.38, 1.8), 'Diphda': (0.73, -17.99, 2.0), 'Menkar': (3.04, 4.09, 2.5), 'Adhara': (6.98, -28.97, 1.5), 'Wezen': (7.14, -26.39, 1.8), 'Mirzam': (6.38, -17.96, 2.0),
}
# key, name, Bible word, reference, about, lines
SKIES = [
    ('orion', 'Orion', 'Kesil, “the fool”', 'JOB 38:31', 'Job names him three times. In Hebrew he is the strong fool, tied up in the sky, and God asks Job whether he can loosen the belt.', [('Betelgeuse', 'Bellatrix'), ('Bellatrix', 'Mintaka'), ('Mintaka', 'Alnilam'), ('Alnilam', 'Alnitak'), ('Alnitak', 'Betelgeuse'), ('Alnitak', 'Saiph'), ('Saiph', 'Rigel'), ('Rigel', 'Mintaka'), ('Betelgeuse', 'Meissa'), ('Meissa', 'Bellatrix')]),
    ('pleiades', 'The Pleiades', 'Kimah, “the cluster”', 'AMO 5:8', 'A handful of sisters close together. God asks Job if he can tie them. They really are bound by gravity, some four hundred light years away.', [('Electra', 'Taygeta'), ('Taygeta', 'Maia'), ('Maia', 'Alcyone'), ('Alcyone', 'Merope'), ('Merope', 'Electra'), ('Alcyone', 'Atlas'), ('Atlas', 'Pleione')]),
    ('bear', 'The Bear', 'Ash, with her children', 'JOB 9:9', 'Most think this is the Great Bear, whose stars never set over Israel. “Can you lead her out with her cubs?”', [('Alkaid', 'Mizar'), ('Mizar', 'Alioth'), ('Alioth', 'Megrez'), ('Megrez', 'Dubhe'), ('Dubhe', 'Merak'), ('Merak', 'Phecda'), ('Phecda', 'Megrez')]),
    ('kingstar', 'Regulus, the little king', 'The lion of Judah', 'GEN 49:9', 'The Bible does not name it, but the lion was Judah’s sign, and people of the east called this star the king.', [('Regulus', 'Eta Leo'), ('Eta Leo', 'Algieba'), ('Algieba', 'Epsilon Leo'), ('Algieba', 'Zosma'), ('Zosma', 'Denebola'), ('Denebola', 'Regulus')]),
    ('south', 'The chambers of the south', 'Hadre teman', 'JOB 9:9', 'The far southern stars that a man in Job’s country could see only for a few weeks, low down, or not at all.', [('Acrux', 'Gacrux'), ('Mimosa', 'Delta Cru'), ('Rigil Kentaurus', 'Hadar')]),
    ('north', 'The empty north', 'Tsaphon', 'JOB 26:7', '“He stretches out the north over empty space; He hangs the earth upon nothing.” All the sky turns around this point.', [('Kochab', 'Pherkad'), ('Polaris', 'Kochab')]),
]

# Empire tide ----------------------------------------------------------------------------------------------------
# name, color, frames of (from, to, outline as lat lon pairs)
_EGYPT = [(31.6, 25), (31.5, 30), (31.4, 32.3)]
EMPIRES = [
    ('Egypt', '#e0b45a', [
        (-2000, -1550, [(31.5, 27), (31.6, 30.5), (31.2, 32.5), (29.8, 32.6), (27, 33.8), (24, 35.4), (22, 34), (22, 31), (25, 31.8), (28, 30), (30, 28)]),
        (-1550, -1200, [(31.5, 26), (31.5, 31), (31.2, 33), (31.6, 34.4), (33.4, 35.1), (35.4, 35.8), (35.6, 37.5), (33.5, 36.8), (31.5, 36.2), (29.6, 35.1), (27.8, 34.4), (24, 35.6), (20, 37.2), (18, 33.5), (20, 30), (24, 31), (28, 29), (30, 26)]),
        (-1200, -671, [(31.5, 27), (31.6, 30.5), (31.2, 32.5), (31, 34), (29.6, 34.8), (27, 33.8), (24, 35.4), (22, 34), (22, 31), (25, 31.8), (28, 30), (30, 28)]),
        (-655, -525, [(31.5, 25), (31.6, 30.5), (31.2, 32.5), (31, 34), (29.6, 34.8), (27, 33.8), (24, 35.4), (23, 32), (25, 31.8), (28, 30), (30, 26)])]),
    ('Israel and Judah', '#7fd0a8', [
        (-1000, -931, [(31.2, 34.3), (32.3, 34.8), (33.1, 35.2), (34.8, 36.4), (35.9, 38.9), (34, 38.2), (32.5, 36.8), (30.5, 36), (29.6, 35), (30.6, 34.3)]),
        (-931, -722, [(31.2, 34.4), (32.3, 34.8), (32.9, 35), (33.3, 35.7), (32.7, 36.2), (31.6, 35.9), (30.9, 35.4), (29.7, 35), (30.6, 34.4)]),
        (-722, -586, [(31.1, 34.5), (31.7, 34.8), (31.9, 35.1), (31.9, 35.5), (31.2, 35.5), (30.8, 35.2)]),
        (-140, -63, [(31.2, 34.3), (32.8, 34.9), (33.1, 35.4), (32.9, 36), (31.5, 35.9), (31, 35.4), (30.9, 34.7)])]),
    ('Assyria', '#d9694f', [
        (-1100, -880, [(37.3, 41), (37.4, 43.6), (35.8, 44.4), (34.8, 43.6), (35.6, 41.6)]),
        (-880, -745, [(37.8, 38.5), (38, 42), (37.4, 44.2), (35.4, 45), (34.4, 43.6), (35, 40.6), (36.2, 38)]),
        (-745, -671, [(31.4, 34.3), (33.4, 35.1), (36, 35.8), (37.3, 36), (38.4, 38.8), (38.6, 42.5), (37.4, 45), (35, 46.4), (32.8, 46.4), (30.4, 48.2), (30, 46.8), (32, 43.4), (34, 40), (32.4, 36.6), (30.8, 35.4)]),
        (-671, -627, [(31.4, 30), (31.3, 32.4), (31.4, 34.3), (33.4, 35.1), (36, 35.8), (37, 34.6), (38.4, 38.8), (38.8, 42.5), (37.8, 45.4), (35, 47.4), (32, 48.6), (30.2, 48.4), (30, 46.8), (32, 43.4), (33.4, 40), (31.6, 36.4), (29.8, 35), (29.8, 32.4), (26, 33), (26, 32), (29.6, 30)]),
        (-627, -609, [(37.3, 38.6), (37.4, 43.6), (35.8, 44.4), (35, 43.4), (36, 40)])]),
    ('Babylon', '#b48ae0', [
        (-1790, -1595, [(35.8, 40.6), (36.6, 43), (34.4, 45), (32, 47), (30.4, 47.6), (30.6, 45.6), (32.4, 43.4), (34.4, 40.8)]),
        (-626, -605, [(34.6, 42.6), (34.4, 45), (32, 47), (30.2, 48.2), (30, 46.6), (32, 43.4)]),
        (-605, -539, [(31.2, 34.2), (33.4, 35.1), (36, 35.8), (37, 34.8), (37.4, 38.4), (37, 42), (35.4, 44.4), (33, 46.6), (30.2, 48.6), (29.4, 47.6), (30.4, 43), (28.6, 38.4), (29.6, 35)])]),
    ('Persia', '#5fb0e6', [
        (-550, -539, [(40, 28), (41, 36), (40.4, 44), (38, 49), (37, 56), (32, 60), (27, 58), (27.4, 52), (30, 49.6), (33.6, 46.6), (36.4, 44.4), (37.4, 40), (37, 36), (36.4, 31), (37, 27.6)]),
        (-539, -331, [(41.6, 24), (41.2, 30), (41.4, 38), (41, 46), (38, 50), (39, 56), (41, 63), (36, 64.8), (26, 64.8), (25.6, 59), (27.4, 52), (29.6, 48.6), (30, 44), (29, 37), (27, 34.4), (24, 35.4), (23, 32), (28, 29), (31, 25), (31.5, 31), (31.6, 34.3), (35.6, 35.6), (36.4, 31), (37, 27.4), (39.6, 26)])]),
    ('Greece', '#6fd6d6', [
        (-338, -331, [(41.6, 20.4), (42, 25), (41, 28), (39, 27), (36.6, 28), (36.6, 23), (37.4, 21.4), (39.6, 20)]),
        (-331, -301, [(42, 20), (42.4, 27), (41, 30), (40.4, 38), (39.6, 46), (38, 50), (39, 57), (41, 64.8), (26, 64.8), (25.6, 60), (27.4, 52), (30, 47), (32, 41), (29.6, 35), (27, 34), (24, 35.2), (24, 32), (28, 29.6), (31, 25), (31.6, 31), (32, 34.8), (36, 35.6), (36.4, 30.6), (36.6, 22), (38.6, 20.6)]),
        (-301, -200, [(37.6, 27.4), (39, 31), (38, 38), (37.4, 44), (36.6, 50), (38, 57), (34, 62), (27.6, 58), (27.6, 52), (30, 47.6), (33, 41), (34.4, 36.6), (36.2, 35.6), (36.6, 30.4)]),
        (-200, -140, [(36.6, 33), (37.6, 38), (37, 44), (35, 48), (32, 50), (30, 47.6), (32.8, 41), (31.4, 36.2), (31, 34), (33.4, 35), (36.2, 35.6)]),
        (-140, -64, [(33.4, 35.1), (36.2, 35.6), (37.4, 37.4), (35.6, 39), (33.6, 37)])]),
    ('Egypt of the Ptolemies', '#e6cf6a', [
        (-301, -200, [(32.8, 22), (31.6, 30.5), (31.2, 32.5), (31.6, 34.3), (34, 35.6), (33.4, 36.4), (31, 36), (29.6, 35), (27, 33.8), (24, 35.4), (23, 32), (28, 29.6), (30, 24)]),
        (-200, -30, [(32.8, 22), (31.6, 30.5), (31.2, 32.5), (31, 34), (29.6, 34.8), (27, 33.8), (24, 35.4), (23, 32), (28, 29.6), (30, 24)])]),
    ('Rome', '#e77f7f', [
        (-260, -146, [(44.4, 8.4), (44.6, 12.4), (42, 14.8), (40.6, 18.4), (38, 16.4), (36.8, 15), (37.8, 12.6), (40.6, 14.4), (42.4, 11)]),
        (-146, -63, [(43.4, -5.8), (43.6, 4), (45.4, 8), (45.4, 13.6), (42.6, 18), (42, 26), (39, 29.4), (36.6, 29), (36.4, 22.8), (38.4, 20.4), (37, 15.4), (36, 11), (33.4, 10.6), (36.8, 8), (37, 0), (36.4, -5)]),
        (-63, 14, [(45.9, -5.8), (45.9, 14), (43.4, 26.4), (41.4, 30), (41.4, 37), (38, 38.4), (35.4, 39), (33, 36.8), (31, 35.8), (31, 34), (31.2, 32.4), (27, 33.8), (24, 35), (24, 32.4), (28, 29.6), (30.6, 24), (30.4, 19), (32.6, 13), (34, 8), (35.4, 0), (35.6, -5.8)]),
        (14, 500, [(45.9, -5.8), (45.9, 26), (44.6, 29), (41.4, 31), (41, 40), (38.6, 40.4), (35.6, 40.4), (33, 37.4), (29.4, 36), (27.8, 34.6), (24, 35.2), (23.4, 32.6), (28, 29), (30, 24), (29.8, 19), (32, 12.6), (33.4, 6), (34.4, -1), (33.6, -6.8)])]),
]
# What the tide does at each stop: year, title, reference, text
TIDES = [
    (-1800, 'Before Israel', 'GEN 15:13', 'City states in Canaan, Egypt on the Nile, and Babylon’s first empire.'),
    (-1446, 'Egypt at its height', 'EXO 1:11', 'Canaan’s kings write to Pharaoh for help. Israel is making bricks.'),
    (-1100, 'A gap in the tide', 'JDG 21:25', 'Egypt has shrunk, the Hittites are gone, and Assyria is still small.'),
    (-960, 'Solomon’s kingdom', '1KI 4:21', 'For two generations the road between the empires belongs to Israel. How far it reached is debated.'),
    (-722, 'Assyria takes the north', '2KI 17:6', 'Samaria falls, and ten tribes are scattered.'),
    (-660, 'Assyria in Egypt', 'NAM 3:8', 'The widest it ever gets. Within fifty years it is gone.'),
    (-586, 'Babylon takes Judah', '2KI 25:9', 'The temple burns, and the people walk to Babylon.'),
    (-538, 'Persia lets them go', 'EZR 1:2', 'The largest empire yet, and its king sends the exiles home.'),
    (-330, 'Alexander', 'DAN 8:5', 'Eleven years from Greece to India. Everyone will soon speak Greek.'),
    (-250, 'Judea in between', 'DAN 11:5', 'His generals split the world, and the holy land lies on the border between two of them.'),
    (-150, 'The Maccabees', '1MA 14:4', 'For about eighty years, a free Jewish state.'),
    (-5, 'Rome', 'LUK 2:1', 'One sea, one law, good roads, and a census.'),
    (60, 'Roads for the gospel', 'ACT 28:31', 'Paul can go from Jerusalem to Rome without crossing a border.'),
]

# Battle maps ---------------------------------------------------------------------------------------------------------
# Ground on a board of 100 by 100. Units: key, side (us, them, holy), name. Steps: text, reference, where units stand (None: gone).
BATTLES = [
    ('jericho', 'Jericho', 'About 1406 BC', 'JOS 6:2', [('river', 'M88 0 C84 25 92 50 86 100', 'Jordan'), ('hill', 14, 40, 18, 40, 'Hills'), ('wall', 46, 48, 11, 'Jericho'), ('spring', 60, 40, 'Spring')],
     [('camp', 'us', 'Israel'), ('ark', 'holy', 'The ark'), ('guard', 'us', 'Armed men'), ('town', 'them', 'Jericho')],
     [('Israel camps at Gilgal, by the river. Jericho is shut tight: no one goes out, no one comes in.', 'JOS 6:1', {'camp': (76, 62), 'ark': (74, 56), 'guard': (72, 50), 'town': (46, 48)}),
      ('Day one. Armed men, seven priests with horns, the ark, then everyone else. Once around, without a word.', 'JOS 6:9', {'camp': (46, 74), 'ark': (62, 64), 'guard': (68, 48), 'town': (46, 48)}),
      ('Days two to six. The same again, and back to camp. Think of the people on the wall.', 'JOS 6:14', {'camp': (68, 50), 'ark': (56, 26), 'guard': (38, 24), 'town': (46, 48)}),
      ('Day seven. Up at dawn, and seven times around.', 'JOS 6:15', {'camp': (24, 48), 'ark': (32, 66), 'guard': (46, 74), 'town': (46, 48)}),
      ('One long blast, one great shout, and the wall goes down flat. Every man goes straight in.', 'JOS 6:20', {'camp': (38, 56), 'ark': (62, 60), 'guard': (52, 42), 'town': None}),
      ('One house is left standing, with a red cord in the window.', 'JOS 6:25', {'camp': (70, 60), 'ark': (70, 52), 'guard': (56, 48), 'town': None})]),
    ('ai', 'The ambush at Ai', 'About 1406 BC', 'JOS 8:1', [('hill', 20, 55, 20, 26, 'Bethel ridge'), ('valley', 'M10 22 C40 30 60 18 95 26', 'Valley'), ('wall', 52, 52, 8, 'Ai'), ('hill', 86, 78, 18, 16, 'Desert')],
     [('main', 'us', 'Joshua'), ('hidden', 'us', 'Hidden men'), ('ai', 'them', 'Men of Ai')],
     [('The first attack failed. This time Joshua sends men by night to hide behind the city.', 'JOS 8:3', {'main': (70, 12), 'hidden': (32, 54), 'ai': (52, 52)}),
      ('In the morning he shows himself, with the valley between.', 'JOS 8:11', {'main': (56, 14), 'hidden': (32, 54), 'ai': (52, 52)}),
      ('The men of Ai pour out. Joshua’s men turn and run, as if beaten again.', 'JOS 8:15', {'main': (84, 62), 'hidden': (32, 54), 'ai': (70, 46)}),
      ('Joshua holds out his javelin. The hidden men run into the empty city and set it on fire.', 'JOS 8:19', {'main': (84, 62), 'hidden': (50, 52), 'ai': (72, 54)}),
      ('Ai looks back and sees smoke. Joshua turns around. There is nowhere to go.', 'JOS 8:20', {'main': (80, 60), 'hidden': (62, 54), 'ai': (71, 57)}),
      ('It is over. Joshua does not lower the javelin until it is.', 'JOS 8:26', {'main': (70, 58), 'hidden': (60, 54), 'ai': None})]),
    ('gideon', 'Gideon’s three hundred', 'About 1162 BC', 'JDG 7:1', [('hill', 24, 82, 26, 16, 'Mount Gilboa'), ('hill', 62, 14, 26, 13, 'Hill of Moreh'), ('valley', 'M0 52 C30 44 60 52 100 44', 'Jezreel valley'), ('spring', 32, 64, 'Harod')],
     [('a', 'us', '100'), ('b', 'us', '100'), ('c', 'us', '100'), ('rest', 'us', 'The rest'), ('m1', 'them', 'Midian'), ('m2', 'them', 'Amalek')],
     [('32,000 against 135,000, and God says Gideon has too many. Whoever is afraid may go home.', 'JDG 7:3', {'a': (26, 70), 'b': (30, 72), 'c': (34, 70), 'rest': (18, 78), 'm1': (54, 34), 'm2': (68, 36)}),
      ('Ten thousand stay. At the spring, those who lap from their hands are kept. Three hundred.', 'JDG 7:6', {'a': (28, 64), 'b': (32, 65), 'c': (36, 64), 'rest': (8, 92), 'm1': (54, 34), 'm2': (68, 36)}),
      ('At night Gideon creeps down and hears a soldier tell a dream about a loaf of barley bread that flattens a tent.', 'JDG 7:13', {'a': (46, 46), 'b': (32, 65), 'c': (36, 64), 'rest': None, 'm1': (54, 34), 'm2': (68, 36)}),
      ('Three companies circle the camp. Each man has a horn, a jar, and a torch hidden in the jar.', 'JDG 7:16', {'a': (42, 30), 'b': (60, 50), 'c': (82, 34), 'rest': None, 'm1': (56, 36), 'm2': (68, 36)}),
      ('Smash! Three hundred lights and three hundred horns at once. “A sword for the Lord and for Gideon!”', 'JDG 7:20', {'a': (46, 31), 'b': (60, 46), 'c': (78, 35), 'rest': None, 'm1': (59, 36), 'm2': (65, 37)}),
      ('In the dark Midian fights itself and runs for the Jordan. Gideon’s men never drew first.', 'JDG 7:22', {'a': (66, 42), 'b': (72, 54), 'c': (78, 46), 'rest': (60, 70), 'm1': (94, 62), 'm2': (98, 70)})]),
    ('michmash', 'Jonathan at Michmash', 'About 1040 BC', '1SA 13:23', [('valley', 'M0 50 C30 46 50 54 70 50 S95 46 100 52', 'The gorge'), ('cliff', 46, 42, 'Bozez'), ('cliff', 50, 60, 'Seneh'), ('town', 48, 18, 'Michmash'), ('town', 46, 82, 'Geba')],
     [('jon', 'us', 'Jonathan'), ('saul', 'us', 'Saul, 600'), ('post', 'them', 'Outpost'), ('army', 'them', 'Philistines')],
     [('The Philistines hold the pass. In all Israel only Saul and Jonathan have swords.', '1SA 13:22', {'jon': (44, 78), 'saul': (26, 86), 'post': (48, 36), 'army': (54, 16)}),
      ('Jonathan and his armor-bearer slip away without telling anyone.', '1SA 14:1', {'jon': (49, 64), 'saul': (26, 86), 'post': (48, 36), 'army': (54, 16)}),
      ('They show themselves in the gorge. “Come up to us,” the guards jeer. That was the sign.', '1SA 14:12', {'jon': (48, 51), 'saul': (26, 86), 'post': (48, 36), 'army': (54, 16)}),
      ('Hands and feet, straight up the cliff. Twenty men fall in half an acre.', '1SA 14:13', {'jon': (48, 38), 'saul': (26, 86), 'post': None, 'army': (54, 16)}),
      ('The ground shakes, and panic runs through the camp. Saul’s watchmen see it melting away.', '1SA 14:15', {'jon': (50, 28), 'saul': (34, 70), 'post': None, 'army': (44, 12)}),
      ('Everyone who had been hiding comes out and joins the chase, west toward the sea.', '1SA 14:22', {'jon': (36, 22), 'saul': (30, 34), 'post': None, 'army': (8, 10)})]),
    ('elah', 'David and Goliath', 'About 1024 BC', '1SA 17:2', [('hill', 50, 12, 48, 12, 'Israel’s hill'), ('hill', 50, 90, 48, 12, 'Philistine hill'), ('river', 'M0 54 C25 48 45 58 65 50 S90 56 100 50', 'Brook of Elah')],
     [('saul', 'us', 'Israel'), ('david', 'us', 'David'), ('goliath', 'them', 'Goliath'), ('phil', 'them', 'Philistines')],
     [('Two armies on two hills. Whoever comes down into the valley first loses the high ground.', '1SA 17:3', {'saul': (50, 16), 'david': None, 'goliath': (52, 78), 'phil': (50, 86)}),
      ('Morning and evening for forty days, Goliath comes down and shouts for one man to fight him.', '1SA 17:16', {'saul': (50, 14), 'david': None, 'goliath': (52, 60), 'phil': (50, 86)}),
      ('A boy arrives with bread and cheese for his brothers, and asks who this man thinks he is.', '1SA 17:26', {'saul': (50, 14), 'david': (40, 20), 'goliath': (52, 62), 'phil': (50, 86)}),
      ('Saul’s armor does not fit. David stops at the brook for five smooth stones.', '1SA 17:40', {'saul': (50, 14), 'david': (45, 50), 'goliath': (53, 66), 'phil': (50, 86)}),
      ('Goliath walks. David runs, straight at him. A sling stone flies as fast as a thrown baseball, and faster.', '1SA 17:48', {'saul': (50, 14), 'david': (49, 56), 'goliath': (53, 63), 'phil': (50, 86)}),
      ('One stone. The Philistines run, and Israel chases them all the way to Gath and Ekron.', '1SA 17:51', {'saul': (40, 66), 'david': (52, 62), 'goliath': None, 'phil': (10, 94)})]),
    ('rephaim', 'The sound in the trees', 'About 1003 BC', '2SA 5:22', [('wall', 78, 28, 8, 'Jerusalem'), ('valley', 'M80 40 C60 50 40 54 0 70', 'Valley of Rephaim'), ('trees', 30, 40, 'Balsam trees'), ('hill', 70, 84, 24, 13, 'Hills')],
     [('david', 'us', 'David'), ('phil', 'them', 'Philistines')],
     [('The Philistines spread out in the valley below Jerusalem. David asks God before he moves.', '2SA 5:19', {'david': (76, 34), 'phil': (46, 56)}),
      ('“Go up.” He breaks through them like a flood. Then they come back.', '2SA 5:20', {'david': (60, 48), 'phil': (22, 66)}),
      ('He asks again, and this time the answer is different: not straight on. Go around behind them.', '2SA 5:23', {'david': (52, 28), 'phil': (44, 58)}),
      ('Wait by the balsam trees until you hear marching in the tops of them.', '2SA 5:24', {'david': (30, 34), 'phil': (44, 58)}),
      ('Now move. God has gone out in front.', '2SA 5:24', {'david': (36, 50), 'phil': (40, 62)}),
      ('David strikes them down all the way from Geba to Gezer.', '2SA 5:25', {'david': (24, 62), 'phil': (2, 74)})]),
]

# Temple through time ---------------------------------------------------------------------------------------------------
# key, name, when, reference, size of the house in cubits, about. Parts: name, kind, x, y, w, h in cubits (west at the top), reference, about.
TEMPLES = [
    ('tabernacle', 'The tabernacle', 'About 1445 BC', 'EXO 26:1', 'A tent that could be folded up and carried. The whole court is about the size of an Olympic swimming pool.', (50, 100), [
        ('The Most Holy Place', 'holiest', 20, 20, 10, 10, 'EXO 26:33', 'A perfect cube of ten cubits. One man, one day a year.'),
        ('The ark', 'gold', 23.7, 23.7, 2.5, 1.5, 'EXO 25:22', 'God says: there, above the cover, I will meet with you.'),
        ('The Holy Place', 'holy', 20, 30, 10, 20, 'EXO 26:35', 'Only priests came in. No window, only the light of the lampstand.'),
        ('The lampstand', 'gold', 21, 40, 1.5, 1.5, 'EXO 25:31', 'Seven lamps, hammered out of one piece of gold.'),
        ('The table', 'gold', 27.4, 40, 1.4, 2, 'EXO 25:30', 'Twelve loaves, changed every Sabbath.'),
        ('The altar of incense', 'gold', 24.5, 32, 1, 1, 'EXO 30:1', 'Morning and evening, for the prayers of the people.'),
        ('The basin', 'bronze', 23.5, 58, 3, 3, 'EXO 30:18', 'Made from the women’s bronze mirrors.'),
        ('The altar', 'bronze', 22.5, 74, 5, 5, 'EXO 27:1', 'The first thing you met. Nobody got past it empty-handed.'),
        ('The gate', 'gate', 15, 98.5, 20, 1.5, 'EXO 27:16', 'One way in, twenty cubits wide, facing the sunrise.')]),
    ('solomon', 'Solomon’s temple', '959 to 586 BC', '1KI 6:2', 'The same plan in stone, cedar and gold, twice as large. The size of its courts is not recorded, so the court here is a guess.', (100, 180), [
        ('The Most Holy Place', 'holiest', 40, 30, 20, 20, '1KI 6:20', 'Twenty cubits every way, lined with gold.'),
        ('The cherubim', 'gold', 40, 38, 20, 3, '1KI 6:27', 'Two of them, carved in olive wood, with wings that reach from wall to wall.'),
        ('The Holy Place', 'holy', 40, 50, 20, 40, '1KI 6:17', 'Cedar carved with gourds and open flowers. You could not see any stone.'),
        ('Ten lampstands', 'gold', 42, 62, 2, 16, '1KI 7:49', 'Five on each side, instead of one.'),
        ('The side rooms', 'room', 33, 30, 6, 60, '1KI 6:5', 'Three floors of store rooms wrapped around the house.'),
        ('Jachin and Boaz', 'bronze', 42, 102, 16, 3, '1KI 7:21', 'Two bronze pillars 18 cubits high, with names: “He establishes” and “In Him is strength”.'),
        ('The Sea', 'bronze', 66, 112, 10, 10, '1KI 7:23', 'A bronze basin on twelve oxen that held some 11,000 gallons.'),
        ('The altar', 'bronze', 40, 128, 20, 20, '2CH 4:1', 'As large as the whole Most Holy Place.')]),
    ('ezekiel', 'Ezekiel’s temple', 'A vision, 573 BC', 'EZK 40:5', 'Shown to an exile fourteen years after the first one burned. It was never built, and Christians still disagree about what it means.', (500, 500), [
        ('The Most Holy Place', 'holiest', 240, 150, 20, 20, 'EZK 41:4', 'He is only told about it. He does not go in.'),
        ('The Holy Place', 'holy', 240, 170, 20, 40, 'EZK 41:2', 'Palm trees and cherubim on every wall.'),
        ('The altar', 'bronze', 240, 240, 20, 20, 'EZK 43:13', 'Exactly in the middle of everything.'),
        ('The inner court', 'court', 200, 200, 100, 100, 'EZK 40:47', 'A hundred cubits square.'),
        ('The east gate', 'gate', 225, 450, 50, 50, 'EZK 43:4', 'The glory that left by this gate comes back through it.'),
        ('The river', 'water', 262, 212, 238, 6, 'EZK 47:1', 'It starts as a trickle under the door, and makes the Dead Sea fresh.')]),
    ('herod', 'Herod’s temple', '19 BC to AD 70', 'JHN 2:20', 'The second temple, made huge. The platform held some twenty-four football fields. Jesus was carried into this one as a baby.', (560, 940), [
        ('The Most Holy Place', 'holiest', 270, 330, 20, 20, 'HEB 9:3', 'Empty since Babylon. Only a stone where the ark had been.'),
        ('The curtain', 'gold', 268, 350, 24, 4, 'MAT 27:51', 'As thick as a hand, people said. It tore from the top.'),
        ('The Holy Place', 'holy', 270, 354, 20, 40, 'LUK 1:9', 'Where Zechariah met an angel by the altar of incense.'),
        ('The altar', 'bronze', 264, 420, 32, 32, 'MAT 23:19', 'Built of stones no iron had touched.'),
        ('The court of the priests', 'court', 212, 310, 136, 150, 'LUK 1:21', 'Everyone else watched from the edge.'),
        ('The court of the women', 'court', 212, 480, 136, 136, 'LUK 21:2', 'As far as a woman could go. The widow’s two coins fell into a chest here.'),
        ('The wall no foreigner could pass', 'gate', 190, 290, 180, 4, 'EPH 2:14', 'The dividing wall Paul says Christ has broken down.'),
        ('The court of the nations', 'court', 60, 660, 440, 200, 'MRK 11:17', 'The one place the rest of the world could pray, full of market stalls.'),
        ('Solomon’s porch', 'room', 60, 900, 440, 20, 'ACT 5:12', 'Where Jesus walked in winter, and the first church met.')]),
]

# Who knew whom -----------------------------------------------------------------------------------------------------------
# a | how a is to b | b
WEB = '''
Adam|husband of|Eve
Adam|father of|Cain
Adam|father of|Abel
Adam|father of|Seth
Cain|killed|Abel
Seth|ancestor of|Noah
Noah|father of|Shem
Noah|father of|Ham
Noah|father of|Japheth
Shem|ancestor of|Terah
Terah|father of|Abraham
Terah|grandfather of|Lot
Abraham|husband of|Sarah
Abraham|uncle of|Lot
Abraham|father of|Isaac
Abraham|father of|Ishmael
Hagar|mother of|Ishmael
Hagar|servant of|Sarah
Melchizedek|blessed|Abraham
Isaac|husband of|Rebekah
Laban|brother of|Rebekah
Isaac|father of|Esau
Isaac|father of|Jacob
Jacob|cheated|Esau
Laban|cheated|Jacob
Jacob|husband of|Leah
Jacob|husband of|Rachel
Leah|sister of|Rachel
Leah|mother of|Reuben
Leah|mother of|Levi
Leah|mother of|Judah
Leah|mother of|Dinah
Rachel|mother of|Joseph
Rachel|mother of|Benjamin
Judah|sold|Joseph
Reuben|tried to save|Joseph
Joseph|served|Potiphar
Judah|father of|Perez
Tamar|mother of|Perez
Joseph|father of|Ephraim
Ephraim|ancestor of|Joshua
Levi|ancestor of|Moses
Jochebed|mother of|Moses
Miriam|sister of|Moses
Aaron|brother of|Moses
Zipporah|wife of|Moses
Jethro|father-in-law of|Moses
Jethro|father of|Zipporah
Joshua|helper of|Moses
Caleb|fellow spy of|Joshua
Aaron|father of|Eleazar
Balaam|tried to curse|Moses
Rahab|hid the spies of|Joshua
Rahab|mother of|Boaz
Perez|ancestor of|Boaz
Deborah|sent out|Barak
Jael|finished the battle of|Barak
Samson|betrayed by|Delilah
Naomi|mother-in-law of|Ruth
Boaz|husband of|Ruth
Ruth|mother of|Obed
Obed|father of|Jesse
Jesse|father of|David
Hannah|mother of|Samuel
Eli|raised|Samuel
Samuel|anointed|Saul
Samuel|anointed|David
Saul|hunted|David
Saul|father of|Jonathan
Saul|father of|Michal
Jonathan|closest friend of|David
Jonathan|father of|Mephibosheth
David|looked after|Mephibosheth
Michal|wife of|David
Abigail|wife of|David
Bathsheba|wife of|David
Uriah|husband of|Bathsheba
David|had killed|Uriah
David|killed|Goliath
Joab|nephew and general of|David
Abner|general of|Saul
Joab|killed|Abner
Nathan|prophet to|David
David|father of|Absalom
Joab|killed|Absalom
Bathsheba|mother of|Solomon
David|father of|Solomon
Hiram|sent cedar to|Solomon
Queen of Sheba|visited|Solomon
Solomon|father of|Rehoboam
Jeroboam|rebelled against|Rehoboam
Ahijah|gave ten tribes to|Jeroboam
Rehoboam|ancestor of|Jehoshaphat
Ahab|ally of|Jehoshaphat
Jezebel|wife of|Ahab
Elijah|enemy of|Ahab
Jezebel|swore to kill|Elijah
Elijah|fed by|Widow of Zarephath
Elijah|teacher of|Elisha
Elisha|healed|Naaman
Gehazi|servant of|Elisha
Elisha|had anointed|Jehu
Jehu|had killed|Jezebel
Jehoshaphat|ancestor of|Hezekiah
Isaiah|adviser of|Hezekiah
Sennacherib|besieged|Hezekiah
Hezekiah|father of|Manasseh
Manasseh|grandfather of|Josiah
Huldah|prophet to|Josiah
Jeremiah|wept for|Josiah
Josiah|father of|Zedekiah
Jeremiah|warned|Zedekiah
Baruch|scribe of|Jeremiah
Nebuchadnezzar|blinded|Zedekiah
Nebuchadnezzar|promoted|Daniel
Daniel|friend of|Shadrach
Daniel|friend of|Meshach
Daniel|friend of|Abednego
Daniel|read the wall for|Belshazzar
Daniel|served|Darius
Cyrus|sent home|Zerubbabel
Josiah|ancestor of|Zerubbabel
Haggai|urged on|Zerubbabel
Zechariah the prophet|urged on|Zerubbabel
Zerubbabel|ancestor of|Joseph of Nazareth
Ezra|worked with|Nehemiah
Artaxerxes|sent|Nehemiah
Artaxerxes|sent|Ezra
Mordecai|raised|Esther
Esther|wife of|Xerxes
Haman|enemy of|Mordecai
Xerxes|father of|Artaxerxes
Zechariah the priest|husband of|Elizabeth
Elizabeth|mother of|John the Baptist
Elizabeth|relative of|Mary
Mary|mother of|Jesus
Joseph of Nazareth|raised|Jesus
Mary|wife of|Joseph of Nazareth
Herod the Great|tried to kill|Jesus
Herod the Great|father of|Herod Antipas
Simeon of Jerusalem|held|Jesus
Anna|spoke of|Jesus
John the Baptist|baptized|Jesus
Herod Antipas|beheaded|John the Baptist
Herodias|had killed|John the Baptist
John the Baptist|teacher of|Andrew
Andrew|brother of|Peter
Jesus|called|Peter
Jesus|called|Andrew
Jesus|called|John
Jesus|called|James
Jesus|called|Matthew
Jesus|called|Philip
Jesus|called|Thomas
Jesus|called|Judas Iscariot
James|brother of|John
Philip|brought|Nathanael
Peter|worked with|John
Mary Magdalene|follower of|Jesus
Martha|sister of|Lazarus
Mary of Bethany|sister of|Martha
Lazarus|friend of|Jesus
Nicodemus|came by night to|Jesus
Zacchaeus|hosted|Jesus
Bartimaeus|healed by|Jesus
Judas Iscariot|betrayed|Jesus
Caiaphas|tried|Jesus
Pontius Pilate|sentenced|Jesus
Herod Antipas|mocked|Jesus
Barabbas|freed instead of|Jesus
Simon of Cyrene|carried the cross of|Jesus
Joseph of Arimathea|buried|Jesus
Nicodemus|worked with|Joseph of Arimathea
Jesus|gave his mother to|John
James the Lord’s brother|brother of|Jesus
Jude|brother of|James the Lord’s brother
Stephen|served with|Philip the evangelist
Paul|watched the death of|Stephen
Jesus|called|Paul
Ananias|baptized|Paul
Gamaliel|teacher of|Paul
Barnabas|vouched for|Paul
Barnabas|cousin of|John Mark
John Mark|like a son to|Peter
Silas|traveled with|Paul
Timothy|like a son to|Paul
Lois|grandmother of|Timothy
Eunice|mother of|Timothy
Luke|doctor and friend of|Paul
Titus|co-worker of|Paul
Lydia|hosted|Paul
Priscilla|wife of|Aquila
Aquila|made tents with|Paul
Priscilla|taught|Apollos
Apollos|co-worker of|Paul
Phoebe|carried a letter for|Paul
Onesimus|won over by|Paul
Philemon|master of|Onesimus
Paul|corrected|Peter
Peter|baptized|Cornelius
Herod Agrippa I|killed|James
Herod Agrippa I|jailed|Peter
Herod the Great|grandfather of|Herod Agrippa I
Herod Agrippa I|father of|Herod Agrippa II
Paul|spoke before|Herod Agrippa II
Felix|held|Paul
Festus|sent to Rome|Paul
Epaphras|taught|Philemon
Demas|deserted|Paul
Peter|raised|Tabitha
'''

# Prophecy lines -----------------------------------------------------------------------------------------------------------
# title, Old Testament, New Testament
PROPHECIES = '''
A virgin will have a son|ISA 7:14|MAT 1:23
A ruler from Bethlehem|MIC 5:2|MAT 2:6
Out of Egypt|HOS 11:1|MAT 2:15
Rachel weeping|JER 31:15|MAT 2:18
A voice in the wilderness|ISA 40:3|MAT 3:3
A messenger ahead of Him|MAL 3:1|MAT 11:10
Light in Galilee|ISA 9:1|MAT 4:15
He took our sicknesses|ISA 53:4|MAT 8:17
My servant, My chosen|ISA 42:1|MAT 12:18
Ever hearing, never understanding|ISA 6:9|MAT 13:14
He will speak in parables|PSA 78:2|MAT 13:35
Lips near, hearts far|ISA 29:13|MAT 15:8
A king on a donkey|ZEC 9:9|MAT 21:5
Out of the mouths of children|PSA 8:2|MAT 21:16
A house of prayer|ISA 56:7|MAT 21:13
The stone the builders rejected|PSA 118:22|MAT 21:42
The Lord said to my Lord|PSA 110:1|MAT 22:44
Strike the shepherd|ZEC 13:7|MAT 26:31
Thirty pieces of silver|ZEC 11:13|MAT 27:9
Good news to the poor|ISA 61:1|LUK 4:18
Counted with the lawless|ISA 53:12|LUK 22:37
Zeal for Your house|PSA 69:9|JHN 2:17
Bread from heaven|PSA 78:24|JHN 6:31
Who has believed our message?|ISA 53:1|JHN 12:38
He who shared my bread|PSA 41:9|JHN 13:18
Hated without a reason|PSA 69:4|JHN 15:25
They divided my garments|PSA 22:18|JHN 19:24
Thirst, and vinegar|PSA 69:21|JHN 19:28
Not one of His bones|EXO 12:46|JHN 19:36
They will look on the one they pierced|ZEC 12:10|JHN 19:37
Why have You forsaken Me?|PSA 22:1|MAT 27:46
Into Your hands|PSA 31:5|LUK 23:46
Your Holy One will not see decay|PSA 16:10|ACT 2:27
I will pour out My Spirit|JOL 2:28|ACT 2:17
A prophet like me|DEU 18:15|ACT 3:22
All families will be blessed|GEN 12:3|ACT 3:25
The nations rage|PSA 2:1|ACT 4:25
Like a sheep to the slaughter|ISA 53:7|ACT 8:32
You are My Son|PSA 2:7|ACT 13:33
A light for the nations|ISA 49:6|ACT 13:47
David’s fallen tent|AMO 9:11|ACT 15:16
Beautiful feet|ISA 52:7|ROM 10:15
Not My people, now My people|HOS 2:23|ROM 9:25
The root of Jesse|ISA 11:10|ROM 15:12
Where, O death, is your victory?|HOS 13:14|1CO 15:55
Swallowed up for ever|ISA 25:8|1CO 15:54
In the day of salvation|ISA 49:8|2CO 6:2
He led captives in His train|PSA 68:18|EPH 4:8
Your throne, O God|PSA 45:6|HEB 1:8
A priest like Melchizedek|PSA 110:4|HEB 5:6
A new covenant|JER 31:31|HEB 8:8
Here I am, to do Your will|PSA 40:7|HEB 10:7
By His stripes|ISA 53:5|1PE 2:24
A cornerstone in Zion|ISA 28:16|1PE 2:6
One like a son of man|DAN 7:13|MRK 14:62
A Lamb, as though slain|ISA 53:7|REV 5:6
Every tear wiped away|ISA 25:8|REV 21:4
A new heaven and a new earth|ISA 65:17|REV 21:1
'''

# The 400 silent years ----------------------------------------------------------------------------------------------------------
# year, title, reference to read, text
SILENT = [
    (-430, 'The last prophet', 'MAL 4:5', 'Malachi closes with a promise: Elijah is coming. Then, for four hundred years, no new book is added to the Hebrew Bible. The silence is in the page between Malachi and Matthew. History did not stop.', 39),
    (-400, 'Persia, and quiet', 'NEH 13:30', 'Judea is a small Persian province run by governors and high priests. The coins say Yehud. People speak Aramaic at home, and scribes begin to explain the Hebrew aloud. Out of this comes the synagogue.', 16),
    (-332, 'Alexander', 'DAN 8:21', 'A twenty-three-year-old Greek takes the whole coast in a year. Josephus says he met the high priest outside Jerusalem and bowed to the name of God on his forehead. Whether or not he did, he left the city alone, and Greek became everyone’s second language.', 212),
    (-250, 'The Bible goes into Greek', 'SIR 0:1', 'In Alexandria, Jews who had forgotten Hebrew needed their Scriptures in Greek. The story says seventy-two scholars worked on it. This is the Septuagint, the Bible most New Testament writers quote.', 213),
    (-198, 'A new master', 'DAN 11:16', 'Judea changes hands, from the Greek kings of Egypt to the Greek kings of Syria. At first it hardly matters.', 27),
    (-175, 'A gymnasium in Jerusalem', '1MA 1:14', 'Some priests want to be modern. They pay the king for the high priesthood, build a sports hall beside the temple, and are ashamed of being circumcised.', 47),
    (-167, 'The abomination', '1MA 1:54', 'Antiochus, who calls himself “God made visible”, bans the Sabbath, burns the scrolls and sets up an altar to Zeus on God’s own altar. Mothers are killed for circumcising their sons.', 47),
    (-167, 'Seven brothers', '2MA 7:9', 'One mother watches her seven sons die rather than deny God. Their last words are about being raised again. It is one of the clearest hopes of resurrection before Jesus.', 48),
    (-166, 'An old man says no', '1MA 2:22', 'In the village of Modein, a priest named Mattathias refuses the king’s sacrifice and runs to the hills with his five sons.', 47),
    (-165, 'The Hammer', '1MA 3:19', 'His son Judas is nicknamed Maccabee, the Hammer. He beats army after army with farmers, and tells them that it is not the size of the army that wins.', 47),
    (-164, 'Hanukkah', '1MA 4:59', 'They take back the temple, pull down the altar stones, and light the lamps again. Jesus will keep this feast, walking in Solomon’s porch in winter.', 47),
    (-140, 'Freedom, and trouble', '1MA 14:41', 'For the first time in over four hundred years they are free. But the family of the Hammer become both kings and high priests, “until a trustworthy prophet should arise”. Pharisees and Sadducees begin to argue. Some men leave for the desert by the Dead Sea, with their scrolls.', 47),
    (-63, 'Rome is invited in', 'DAN 2:40', 'Two brothers fight over the crown, and both ask a Roman general to decide. Pompey decides to keep it. He walks into the Holy of Holies and is astonished to find no statue.', 215),
    (-37, 'Herod', 'MAT 2:1', 'Rome makes a king out of a man from Idumea who builds like Solomon and murders his own sons. He starts to rebuild the temple.', 215),
    (-7, 'Everyone is waiting', 'LUK 2:25', 'Good roads, one language, no wars, a synagogue in every town, and a people longing for a king. An old man named Simeon goes to the temple every day.', 57),
    (-6, 'The silence breaks', 'LUK 1:17', 'An angel stands beside the altar of incense and says, almost word for word, what Malachi said last.', 57),
]
