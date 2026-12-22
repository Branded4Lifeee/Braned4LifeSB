"""What the games are made of, by hand. build_games.py looks up every verse
named here and stops on a mistake. The words are English, like the study notes.
"""

# Two truths and a myth. A myth: what people say, what is so, where to look.
MYTHS = [
    ('Eve bit into an apple.', 'The text only says “fruit”. The apple came later, from painters and poets.', 'GEN 3:6'),
    ('Three wise men came to the stable.', 'Matthew gives three gifts but no number of men, and they come to a house.', 'MAT 2:11'),
    ('“God helps those who help themselves” is a proverb of Solomon.', 'It is not in the Bible. It is an old Greek idea that Benjamin Franklin made famous.', 'ROM 5:6'),
    ('“Cleanliness is next to godliness” comes from Leviticus.', 'It is not in the Bible. John Wesley used it in a sermon.', 'LEV 11:44'),
    ('The Bible says money is the root of all evil.', 'It says the love of money is a root of all kinds of evil.', '1TI 6:10'),
    ('Jonah was swallowed by a whale, says the book of Jonah.', 'The Hebrew says “a great fish”. It does not say which.', 'JON 1:17'),
    ('Mary Magdalene is called a prostitute in Luke.', 'Luke says seven demons had gone out of her. The rest was added centuries later.', 'LUK 8:2'),
    ('Isaiah says the lion will lie down with the lamb.', 'It is the wolf that lives with the lamb. The lion comes along beside the calf.', 'ISA 11:6'),
    ('“This too shall pass” is in Ecclesiastes.', 'It is not in the Bible. It is an old Persian saying.', 'ECC 3:1'),
    ('Delilah cut Samson’s hair herself.', 'She called a man to shave off his seven braids.', 'JDG 16:19'),
    ('Paul was knocked off his horse near Damascus.', 'He falls to the ground, but no horse is mentioned.', 'ACT 9:4'),
    ('Noah took only two of every animal.', 'He took seven pairs of the clean animals, and pairs of the others.', 'GEN 7:2'),
    ('“God works in mysterious ways” is a psalm.', 'It comes from a hymn by William Cowper, written in the 1770s.', 'ROM 11:33'),
    ('The Bible names Satan as the serpent in Genesis 3.', 'Genesis only says “the serpent”. Revelation is where the two are joined.', 'GEN 3:1'),
    ('Angels in the Bible sit on clouds and play harps.', 'It is the four living creatures and the elders who hold harps, in Revelation.', 'REV 5:8'),
    ('“To thine own self be true” is from Proverbs.', 'It is Polonius, in Shakespeare’s Hamlet.', 'PRO 3:5'),
    ('Joseph’s coat is certainly “of many colors”.', 'Nobody is sure what the Hebrew means. It may be a long robe, or one with sleeves.', 'GEN 37:3'),
    ('“God won’t give you more than you can handle” is a promise.', 'The promise is about temptation, and a way out of it.', '1CO 10:13'),
    ('The Bible says Jesus was born on December 25.', 'No date is given. The day was settled in the 300s.', 'LUK 2:7'),
    ('Moses parted the sea in a moment.', 'A strong east wind drove the sea back all that night.', 'EXO 14:21'),
    ('“Pride comes before a fall” is word for word from Proverbs.', 'It is close: pride goes before destruction, and a haughty spirit before a fall.', 'PRO 16:18'),
    ('The innkeeper turned Mary and Joseph away.', 'No innkeeper is mentioned, only that there was no room.', 'LUK 2:7'),
]
# Strange, and really there.
TRUTHS = [
    ('A donkey argues with its owner.', 'NUM 22:28'), ('A king slept in a bed of iron nine cubits long.', 'DEU 3:11'),
    ('Two bears come out of the woods after a crowd of youths.', '2KI 2:24'), ('An iron axe head floats.', '2KI 6:6'),
    ('A young man runs away naked the night Jesus is arrested.', 'MRK 14:52'), ('A man falls out of a window during a long sermon.', 'ACT 20:9'),
    ('A dead man comes to life when he touches Elisha’s bones.', '2KI 13:21'), ('A judge kills six hundred men with an ox goad.', 'JDG 3:31'),
    ('Seven hundred left-handed men could sling a stone at a hair.', 'JDG 20:16'), ('A giant had six fingers on each hand.', '2SA 21:20'),
    ('Solomon’s ships brought back apes and peacocks.', '1KI 10:22'), ('Absalom’s hair weighed two hundred shekels when he cut it.', '2SA 14:26'),
    ('Goliath was not the only giant David’s men fought.', '2SA 21:18'), ('Peter pays a tax with a coin from a fish.', 'MAT 17:27'),
    ('Jeremiah buries a linen belt and digs it up ruined.', 'JER 13:7'), ('Isaiah walks about stripped and barefoot for three years.', 'ISA 20:3'),
    ('Ezekiel is told to lie on his left side for 390 days.', 'EZK 4:5'), ('Methuselah lived 969 years.', 'GEN 5:27'),
    ('A king lost his mind and ate grass like an ox.', 'DAN 4:33'), ('The sun’s shadow went back ten steps.', '2KI 20:11'),
    ('Samson tied torches to the tails of foxes.', 'JDG 15:4'), ('Benaiah killed a lion in a pit on a snowy day.', '2SA 23:20'),
    ('Jael ended a war with a tent peg.', 'JDG 4:21'), ('Paul’s nephew foiled a plot to kill him.', 'ACT 23:16'),
    ('Jesus once wrote on the ground with His finger.', 'JHN 8:6'), ('Gideon chose his army by the way they drank.', 'JDG 7:5'),
    ('Aaron’s staff budded, blossomed and bore almonds overnight.', 'NUM 17:8'), ('Hailstones killed more men than the swords did.', 'JOS 10:11'),
    ('King Eglon was so fat that the sword stayed in him.', 'JDG 3:22'), ('Handkerchiefs that had touched Paul healed the sick.', 'ACT 19:12'),
    ('Herod was struck down and eaten by worms.', 'ACT 12:23'), ('A rich young bride had her hand asked for with a hundred foreskins.', '1SA 18:25'),
    ('A cake of barley bread rolls through a dream and flattens a tent.', 'JDG 7:13'), ('Locusts are on the list of food you may eat.', 'LEV 11:22'),
]

# Prophet or king. (name, 'p' or 'k', where)
NAMES = [
    ('Elijah', 'p', '1KI 18:36'), ('Elisha', 'p', '2KI 6:12'), ('Isaiah', 'p', '2KI 19:2'), ('Jeremiah', 'p', 'JER 1:1'), ('Ezekiel', 'p', 'EZK 1:3'),
    ('Hosea', 'p', 'HOS 1:1'), ('Joel', 'p', 'JOL 1:1'), ('Amos', 'p', 'AMO 1:1'), ('Obadiah', 'p', 'OBA 1:1'), ('Jonah', 'p', '2KI 14:25'),
    ('Micah', 'p', 'MIC 1:1'), ('Nahum', 'p', 'NAM 1:1'), ('Habakkuk', 'p', 'HAB 1:1'), ('Zephaniah', 'p', 'ZEP 1:1'), ('Haggai', 'p', 'HAG 1:1'),
    ('Malachi', 'p', 'MAL 1:1'), ('Nathan', 'p', '2SA 7:2'), ('Gad', 'p', '1SA 22:5'), ('Ahijah', 'p', '1KI 11:29'), ('Huldah', 'p', '2KI 22:14'),
    ('Deborah', 'p', 'JDG 4:4'), ('Miriam', 'p', 'EXO 15:20'), ('Agabus', 'p', 'ACT 21:10'), ('Anna', 'p', 'LUK 2:36'), ('Micaiah', 'p', '1KI 22:8'), ('Shemaiah', 'p', '2CH 12:5'),
    ('Ahab', 'k', '1KI 16:29'), ('Omri', 'k', '1KI 16:16'), ('Jeroboam', 'k', '1KI 12:20'), ('Rehoboam', 'k', '1KI 14:21'), ('Asa', 'k', '1KI 15:9'),
    ('Jehoshaphat', 'k', '1KI 22:41'), ('Hezekiah', 'k', '2KI 18:1'), ('Josiah', 'k', '2KI 22:1'), ('Manasseh', 'k', '2KI 21:1'), ('Uzziah', 'k', '2CH 26:3'),
    ('Jotham', 'k', '2KI 15:32'), ('Ahaz', 'k', '2KI 16:1'), ('Zedekiah', 'k', '2KI 24:18'), ('Jehu', 'k', '2KI 9:13'), ('Baasha', 'k', '1KI 15:33'),
    ('Pekah', 'k', '2KI 15:27'), ('Menahem', 'k', '2KI 15:17'), ('Nebuchadnezzar', 'k', '2KI 24:1'), ('Cyrus', 'k', 'EZR 1:1'), ('Sennacherib', 'k', '2KI 18:13'),
    ('Agag', 'k', '1SA 15:8'), ('Hiram', 'k', '1KI 5:1'), ('Belshazzar', 'k', 'DAN 5:1'), ('Melchizedek', 'k', 'GEN 14:18'), ('Zimri', 'k', '1KI 16:15'), ('Amaziah', 'k', '2KI 14:1'),
]

# Events in the order they happened, as the Bible tells it.
EVENTS = [
    ('God makes light', 'GEN 1:3'), ('Cain kills Abel', 'GEN 4:8'), ('Noah enters the ark', 'GEN 7:7'), ('A tower rises at Babel', 'GEN 11:4'),
    ('Abram leaves Haran', 'GEN 12:4'), ('Ishmael is born', 'GEN 16:15'), ('Fire falls on Sodom', 'GEN 19:24'), ('Isaac is born', 'GEN 21:3'), ('Rebekah gives water to the camels', 'GEN 24:20'),
    ('Jacob takes the blessing', 'GEN 27:27'), ('Jacob wrestles until daybreak', 'GEN 32:24'), ('Joseph is sold', 'GEN 37:28'), ('Joseph rules in Egypt', 'GEN 41:41'),
    ('A baby floats in a basket', 'EXO 2:3'), ('A bush burns', 'EXO 3:2'), ('Water turns to blood', 'EXO 7:20'), ('Israel walks through the sea', 'EXO 14:22'), ('Manna falls', 'EXO 16:15'),
    ('Moses is given the stone tablets', 'EXO 31:18'), ('A golden calf is made', 'EXO 32:4'), ('Twelve spies go out', 'NUM 13:17'), ('Balaam’s donkey speaks', 'NUM 22:28'), ('Moses dies on Nebo', 'DEU 34:5'),
    ('The walls of Jericho fall', 'JOS 6:20'), ('Deborah judges Israel', 'JDG 4:4'), ('Gideon’s three hundred blow their horns', 'JDG 7:22'), ('Samson pulls down the pillars', 'JDG 16:30'),
    ('Hannah’s son is born', '1SA 1:20'), ('Saul is made king', '1SA 11:15'), ('David fells Goliath', '1SA 17:50'), ('David is king over all Israel', '2SA 5:3'), ('Absalom rebels', '2SA 15:10'),
    ('Solomon finishes the temple', '1KI 6:14'), ('The kingdom splits in two', '1KI 12:16'), ('Fire falls on Carmel', '1KI 18:38'), ('Elijah is taken up', '2KI 2:11'), ('Naaman washes in the Jordan', '2KI 5:14'),
    ('Assyria takes Samaria', '2KI 17:6'), ('Hezekiah is given fifteen more years', '2KI 20:6'), ('Josiah hears the lost book', '2KI 22:11'), ('Babylon burns the temple', '2KI 25:9'),
    ('Three men walk in the furnace', 'DAN 3:25'), ('A hand writes on the wall', 'DAN 5:5'), ('Cyrus sends the exiles home', 'EZR 1:2'), ('The second temple is finished', 'EZR 6:15'), ('Esther goes in to the king', 'EST 5:1'), ('Nehemiah rebuilds the wall', 'NEH 6:15'),
    ('Gabriel comes to Mary', 'LUK 1:26'), ('Jesus is born', 'LUK 2:7'), ('The magi bring gifts', 'MAT 2:11'), ('Jesus is baptized', 'MAT 3:16'), ('Water becomes wine', 'JHN 2:9'), ('Five thousand are fed', 'MAT 14:20'),
    ('Moses and Elijah stand with Jesus', 'MAT 17:3'), ('Lazarus comes out', 'JHN 11:44'), ('Jesus rides into Jerusalem', 'JHN 12:14'), ('Jesus washes feet', 'JHN 13:5'), ('A rooster crows', 'LUK 22:60'), ('Jesus dies on the cross', 'LUK 23:46'), ('The tomb is empty', 'LUK 24:3'), ('Jesus is taken up', 'ACT 1:9'),
    ('Tongues of fire at Pentecost', 'ACT 2:3'), ('Stephen is stoned', 'ACT 7:59'), ('Saul sees the light', 'ACT 9:3'), ('Peter visits Cornelius', 'ACT 10:25'), ('An angel frees Peter', 'ACT 12:7'), ('Paul sings in prison', 'ACT 16:25'), ('Paul is shipwrecked', 'ACT 27:41'), ('John sees a new heaven', 'REV 21:1'),
]

# Place it. (what happened, place, latitude, longitude, verse)
PLACES = [
    ('Jesus is born', 'Bethlehem', 31.705, 35.202, 'LUK 2:4'), ('Jesus grows up', 'Nazareth', 32.70, 35.30, 'LUK 2:39'), ('David rules from here', 'Jerusalem', 31.777, 35.235, '2SA 5:5'),
    ('The walls fall down', 'Jericho', 31.871, 35.444, 'JOS 6:20'), ('Fire falls on Elijah’s altar', 'Mount Carmel', 32.67, 35.09, '1KI 18:19'), ('Saul is blinded on the way here', 'Damascus', 33.51, 36.31, 'ACT 9:3'),
    ('Paul shakes off a viper', 'Malta', 35.89, 14.45, 'ACT 28:1'), ('John sees his visions', 'Patmos', 37.31, 26.55, 'REV 1:9'), ('Paul speaks about an unknown God', 'Athens', 37.98, 23.73, 'ACT 17:22'),
    ('A riot shouts for Artemis', 'Ephesus', 37.94, 27.34, 'ACT 19:35'), ('Paul lives under guard for two years', 'Rome', 41.89, 12.49, 'ACT 28:16'), ('Jonah finally preaches', 'Nineveh', 36.36, 43.15, 'JON 3:3'),
    ('The exiles weep by the rivers', 'Babylon', 32.54, 44.42, 'PSA 137:1'), ('Abraham sets out from here', 'Ur', 30.96, 46.10, 'GEN 11:31'), ('Terah settles and dies', 'Haran', 36.86, 39.03, 'GEN 11:32'),
    ('Esther becomes queen', 'Susa', 32.19, 48.25, 'EST 2:8'), ('Believers are first called Christians', 'Antioch', 36.20, 36.16, 'ACT 11:26'), ('Paul and Silas sing in jail', 'Philippi', 41.01, 24.28, 'ACT 16:12'),
    ('Paul makes tents with Aquila', 'Corinth', 37.91, 22.88, 'ACT 18:1'), ('Hiram sends cedar from here', 'Tyre', 33.27, 35.20, '1KI 5:1'), ('Peter sees a sheet let down from heaven', 'Joppa', 32.05, 34.75, 'ACT 10:5'),
    ('Moses sees the land and dies', 'Mount Nebo', 31.768, 35.725, 'DEU 34:1'), ('Peter’s mother-in-law is healed', 'Capernaum', 32.88, 35.575, 'MRK 1:21'), ('Jacob dreams of a ladder', 'Bethel', 31.93, 35.22, 'GEN 28:19'),
    ('Abraham buys a cave to bury Sarah', 'Hebron', 31.53, 35.10, 'GEN 23:19'), ('Paul is born', 'Tarsus', 36.92, 34.89, 'ACT 22:3'), ('Samson carries off the city gates', 'Gaza', 31.50, 34.46, 'JDG 16:1'),
    ('Paul stands before Festus', 'Caesarea', 32.50, 34.89, 'ACT 25:6'), ('The Bereans check the Scriptures', 'Berea', 40.52, 22.20, 'ACT 17:10'), ('The law is given, by tradition', 'Mount Sinai', 28.54, 33.975, 'EXO 19:20'),
    ('Paul left Titus on this island', 'Crete', 35.24, 24.81, 'TIT 1:5'), ('Barnabas came from this island', 'Cyprus', 35.13, 33.43, 'ACT 4:36'), ('The tabernacle stands here for years', 'Shiloh', 32.055, 35.29, 'JOS 18:1'),
    ('Saul’s body is hung on the wall', 'Beth-shan', 32.50, 35.50, '1SA 31:10'), ('Paul hears a call from Macedonia', 'Troas', 39.75, 26.16, 'ACT 16:8'), ('Lydia came from this city', 'Thyatira', 38.92, 27.84, 'ACT 16:14'),
]

# Choose the road. A person, a picture, a sound, then moments to choose at.
# A moment: what is going on, three roads, which was taken, what happened, where.
ROADS = [
    ('esther', 'Esther', 43, 'murmur', 'EST 4:14', [
        ('A law has been signed. In eleven months every Jew in the empire dies. You are Jewish, you are queen, and nobody in the palace knows. The king has not called for you in thirty days, and anyone who goes in uncalled can be put to death.', ['Stay silent and stay alive', 'Send someone else to beg', 'Fast three days, then go in'], 2, 'She asked every Jew in Susa to fast with her. “And if I perish, I perish.”', 'EST 4:16'),
        ('He holds out the gold scepter. You live. “What is your request? Up to half the kingdom.” Haman, who wrote the law, stands near.', ['Accuse Haman at once', 'Invite them both to dinner', 'Ask for half the kingdom'], 1, 'She invited them to a banquet, and then to a second one. That night the king could not sleep.', 'EST 5:4')]),
    ('joseph', 'Joseph', 18, 'wind', 'GEN 45:1', [
        ('Your master’s wife takes hold of your cloak. The house is empty. Nobody would ever know, and saying no may cost you everything.', ['Leave the cloak and run', 'Give in, just once', 'Call the guards'], 0, 'He left his cloak in her hand and ran outside. It cost him years in prison.', 'GEN 39:12'),
        ('Twenty years on you rule Egypt. The brothers who sold you kneel in front of you, starving. They do not know your face.', ['Throw them in prison for good', 'Send them away with nothing', 'Tell them who you are'], 2, 'After testing them he wept so loudly that the Egyptians heard. “I am Joseph! Is my father still alive?”', 'GEN 45:3')]),
    ('peter', 'Peter', 68, 'waves', 'MAT 14:25', [
        ('It is the fourth watch of the night. The wind is against you, the boat is far from land, and someone is walking toward you on the water. “Take courage! It is I.”', ['Row the other way', 'Ask to come to Him', 'Wait until He is in the boat'], 1, '“Lord, if it is You, command me to come.” He walked, saw the wind, and began to sink. A hand caught him at once.', 'MAT 14:29'),
        ('Now it is a cold night by a fire in a courtyard. They have arrested Him. A servant girl looks at you. “You also were with Jesus.”', ['Say yes', 'Say you do not know Him', 'Fight your way inside'], 1, 'Three times he said it. Then the rooster crowed, and he went out and wept bitterly.', 'MAT 26:70'),
        ('Days later, a stranger on the beach tells you where to cast the net, and it fills. John whispers, “It is the Lord!”', ['Jump into the sea', 'Hide your face', 'Count the fish'], 0, 'He threw himself into the water. By a charcoal fire he was asked three times, “Do you love Me?”', 'JHN 21:7')]),
    ('ruth', 'Ruth', 28, 'birds', 'RUT 1:4', [
        ('Your husband is dead. Your mother-in-law is going home to a country that is not yours, and tells you to turn back. Your sister-in-law kisses her goodbye.', ['Go back to your mother’s house', 'Go with her', 'Ask her to stay in Moab'], 1, '“Where you go, I will go … your people will be my people, and your God will be my God.”', 'RUT 1:16'),
        ('In Bethlehem there is nothing to eat, and it is barley harvest. You are a foreigner here.', ['Glean behind the reapers', 'Beg at the gate', 'Sell your cloak'], 0, 'She happened to come to the field of Boaz. Their great-grandson was King David.', 'RUT 2:3')]),
    ('david', 'David', 32, 'night', '1SA 24:2', [
        ('For years the king has hunted you. You are hiding deep in a cave when he walks in, alone, his back to you. Your men whisper that God has given him into your hand.', ['Strike him down', 'Cut a corner off his robe', 'Let him go and say nothing'], 1, 'He crept up and cut off a corner of the robe, and even then his heart struck him. “I will not lift my hand against my lord.”', '1SA 24:4'),
        ('Now you are king. It is spring, the army is away, and from the roof you see a woman bathing. You ask who she is: the wife of one of your own soldiers.', ['Go back inside', 'Send for her', 'Go and join the army'], 1, 'He sent for her, and then he had her husband killed. The Bible does not hide it. When Nathan came, David said, “I have sinned against the LORD.”', '2SA 11:4')]),
    ('moses', 'Moses', 19, 'fire', 'EXO 3:1', [
        ('A bush is on fire and does not burn up. A voice says your name twice and sends you to face Pharaoh.', ['“Here I am, I will go”', '“Who am I? Send someone else”', 'Run'], 1, 'He gave five reasons why not, and ended with “Please send someone else.” God sent his brother with him.', 'EXO 4:13'),
        ('The sea is in front of you. Six hundred chariots are behind. The people scream that you brought them here to die.', ['Tell them to stand firm', 'Surrender to Pharaoh', 'Swim for it'], 0, '“Do not be afraid. Stand firm and you will see the LORD’s salvation.” Then he raised his staff.', 'EXO 14:13')]),
    ('daniel', 'Daniel', 52, 'murmur', 'DAN 6:4', [
        ('A new law: for thirty days, whoever prays to anyone but the king is thrown to the lions. You pray three times a day at an open window.', ['Close the window and pray', 'Stop for thirty days', 'Pray as you always have'], 2, 'He knew, and he went home, knelt at the open window and gave thanks, just as he had done before.', 'DAN 6:10')]),
    ('mary', 'Mary', 57, 'heaven', 'LUK 1:27', [
        ('You are young, engaged, and from a town nobody talks about. An angel tells you that you will have a son, though you are a virgin. People will not believe you.', ['Ask how it can be', 'Refuse', 'Laugh'], 0, '“How can this be?” she asked. And then: “I am the Lord’s servant. May it happen to me according to your word.”', 'LUK 1:34'),
        ('Shepherds burst in at night with a story about a sky full of angels. Everyone is amazed and talking.', ['Tell the whole town', 'Keep it and think it over', 'Ask them to leave'], 1, 'Mary treasured up all these things and pondered them in her heart.', 'LUK 2:19')]),
    ('gideon', 'Gideon', 20, 'fire', 'JDG 6:11', [
        ('You are threshing wheat in a winepress, hiding from raiders. A visitor says, “The LORD is with you, O mighty man of valor.”', ['Believe it', 'Ask where God has been', 'Pretend you are someone else'], 1, '“If the LORD is with us, why has all this happened?” God’s answer was: go in the strength you have.', 'JDG 6:13'),
        ('You have 32,000 men against an army like locusts. God says that is too many.', ['Keep them all', 'Send the frightened home', 'Hire more'], 1, 'Twenty-two thousand left. God cut the rest to three hundred, armed with horns, jars and torches.', 'JDG 7:3')]),
    ('jonah', 'Jonah', 54, 'storm', 'JON 1:1', [
        ('God sends you east to Nineveh, the capital of the people you fear most.', ['Go east', 'Take a ship west', 'Stay home and pray'], 1, 'He paid the fare to Tarshish, as far the other way as ships went.', 'JON 1:3'),
        ('The ship is breaking up. The sailors draw lots and it falls on you.', ['“Throw me into the sea”', 'Blame the captain', 'Row harder'], 0, 'He told them to, and the sea grew calm. Then came the fish.', 'JON 1:12'),
        ('Three days later you are on dry land. The same word comes again. This time you preach, and the whole city repents.', ['Celebrate', 'Be angry', 'Stay and teach'], 1, 'He was furious that God was kind to them. The book ends with God’s question, and no answer.', 'JON 4:1')]),
]

# Collectible cards. (kind, name, chapter that earns it, engraving, one line)
CARDS = [
    ('person', 'Noah', 'GEN 6', 4, 'Built a boat on dry land.'), ('person', 'Abraham', 'GEN 12', 11, 'Left home at seventy-five for a land he had never seen.'), ('person', 'Hagar', 'GEN 16', 10, 'Gave God a name: “the God who sees me”.'),
    ('person', 'Jacob', 'GEN 28', 15, 'Ran away, wrestled all night, and came home limping.'), ('person', 'Joseph', 'GEN 41', 17, 'From a pit to a palace.'), ('person', 'Moses', 'EXO 3', 19, 'Drawn out of the water, and drew a nation through it.'),
    ('person', 'Deborah', 'JDG 4', 22, 'Judge, prophet and general under a palm tree.'), ('person', 'Gideon', 'JDG 7', 20, 'Won with three hundred men, jars and torches.'), ('person', 'Samson', 'JDG 16', 27, 'Strongest at the very end.'),
    ('person', 'Ruth', 'RUT 1', 29, 'Stayed when she could have gone home.'), ('person', 'Hannah', '1SA 1', 30, 'Prayed so hard the priest thought she was drunk.'), ('person', 'David', '1SA 17', 31, 'Shepherd, singer, soldier, king.'),
    ('person', 'Solomon', '1KI 3', 37, 'Asked for wisdom when he could have had anything.'), ('person', 'Elijah', '1KI 18', 41, 'One prophet against four hundred and fifty.'), ('person', 'Elisha', '2KI 2', 41, 'Asked for a double portion.'),
    ('person', 'Esther', 'EST 4', 43, 'For such a time as this.'), ('person', 'Job', 'JOB 1', 44, 'Lost it all and still talked to God.'), ('person', 'Isaiah', 'ISA 6', 44, '“Here am I. Send me!”'),
    ('person', 'Daniel', 'DAN 6', 49, 'Prayed with the window open.'), ('person', 'Jonah', 'JON 1', 54, 'The prophet who ran the wrong way.'), ('person', 'Mary', 'LUK 1', 57, 'Said yes.'),
    ('person', 'Peter', 'MAT 14', 68, 'Sank, denied, and was forgiven.'), ('person', 'Mary Magdalene', 'JHN 20', 81, 'First to see Him alive.'), ('person', 'Stephen', 'ACT 7', 94, 'Forgave them with his last breath.'), ('person', 'Paul', 'ACT 9', 95, 'Set out to arrest Christians and became one.'),
    ('place', 'Eden', 'GEN 2', 1, 'A garden with a river that became four.'), ('place', 'Babel', 'GEN 11', 6, 'Where everyone stopped understanding each other.'), ('place', 'Sinai', 'EXO 19', 19, 'Smoke, thunder and a trumpet that kept growing louder.'), ('place', 'Jericho', 'JOS 6', 20, 'Seven days of walking, then one shout.'),
    ('place', 'Bethlehem', 'MIC 5', 57, 'Too small to count, and the king came from there.'), ('place', 'Mount Carmel', '1KI 18', 40, 'Fire fell, and then the rain.'), ('place', 'Valley of dry bones', 'EZK 37', 48, 'A noise, a rattling, and an army stood up.'), ('place', 'The fiery furnace', 'DAN 3', 50, 'Three went in. Four were walking about.'),
    ('place', 'Nineveh', 'JON 3', 54, 'A city that changed its mind, king and cattle too.'), ('place', 'Sea of Galilee', 'MRK 4', 64, 'Quiet water, sudden storms.'), ('place', 'Jacob’s well', 'JHN 4', 78, 'Noon, a stranger, and living water.'), ('place', 'Bethany', 'JHN 11', 80, 'Where Jesus wept, and then called a name.'),
    ('place', 'Gethsemane', 'MAT 26', 84, 'An olive press, and the longest night.'), ('place', 'Golgotha', 'LUK 23', 88, 'The place of the skull.'), ('place', 'The empty tomb', 'MAT 28', 91, '“He is not here; He has risen.”'), ('place', 'Emmaus', 'LUK 24', 92, 'They knew Him when He broke the bread.'), ('place', 'Malta', 'ACT 28', 99, 'Rain, a fire, and a viper.'), ('place', 'New Jerusalem', 'REV 21', 93, 'Gates that are never shut.'),
    ('object', 'The rainbow', 'GEN 9', 5, 'A bow hung up, pointing away from the earth.'), ('object', 'The robe of Joseph', 'GEN 37', 16, 'Dipped in blood by his brothers.'), ('object', 'Manna', 'EXO 16', 38, 'Its name means “What is it?”'), ('object', 'The ark of the covenant', 'EXO 25', 30, 'Gold outside, stone tablets inside.'),
    ('object', 'The bronze serpent', 'NUM 21', 10, 'Look at it and live.'), ('object', 'Balaam’s donkey', 'NUM 22', 69, 'Saw the angel before the prophet did.'), ('object', 'Gideon’s fleece', 'JDG 6', 15, 'Wet when all was dry, dry when all was wet.'), ('object', 'Five smooth stones', '1SA 17', 31, 'Only one was needed.'),
    ('object', 'The jar of flour', '1KI 17', 71, 'It did not run out.'), ('object', 'The chariot of fire', '2KI 2', 41, 'It came between two friends.'), ('object', 'The writing on the wall', 'DAN 5', 51, 'Numbered, numbered, weighed, divided.'), ('object', 'The star', 'MAT 2', 58, 'It went ahead of them and stopped.'),
    ('object', 'The mustard seed', 'MRK 4', 67, 'Tiny, until birds nest in it.'), ('object', 'The widow’s coins', 'MRK 12', 71, 'The smallest gift, and the most.'), ('object', 'Five loaves', 'JHN 6', 67, 'A boy’s lunch, with twelve baskets over.'), ('object', 'The basin and towel', 'JHN 13', 82, 'The Master did the servant’s work.'),
    ('object', 'The crown of thorns', 'JHN 19', 87, 'Meant as a joke. It was not one.'), ('object', 'Paul’s cloak', '2TI 4', 97, '“Bring the cloak … and my scrolls.”'),
]

# Rare finds in chapters that few people read. (chapter, riddle, what it says there, verse)
SCROLLS = [
    ('OBA 1', 'The shortest book of the Old Testament, against a nation nesting in the rocks.', 'Edom’s cities were cut into cliffs, near the place we call Petra. “Though you soar like the eagle, from there I will bring you down.”', 'OBA 1:4'),
    ('1CH 4', 'Among hundreds of names, one man stops to pray.', 'Jabez, whose name sounds like “pain”, asks for a blessing in the middle of a family tree.', '1CH 4:10'),
    ('NUM 27', 'Five sisters go to court, and win.', 'The daughters of Zelophehad ask for their father’s land, and God says they are right.', 'NUM 27:7'),
    ('HAB 3', 'No figs, no grapes, no sheep, and still a song.', 'Habakkuk lists everything that is gone, and then: “yet I will exult in the LORD.”', 'HAB 3:18'),
    ('2KI 7', 'Four men with leprosy find a camp with supper still on the table.', 'They ate, hid the gold, and then said: “We are not doing what is right. Today is a day of good news.”', '2KI 7:9'),
    ('JER 35', 'A family who would not drink, not even for a prophet.', 'The Rechabites keep a promise to an ancestor for generations. God holds them up as an example.', 'JER 35:14'),
    ('ZEP 3', 'God sings.', 'One of the very few places where God is the one singing, and it is over you.', 'ZEP 3:17'),
    ('PHM 1', 'One page about one runaway.', 'Paul could give an order, but he asks “on the basis of love” instead.', 'PHM 1:9'),
    ('2SA 23', 'Three men break through enemy lines for a cup of water.', 'David would not drink it. He poured it out, because it was worth their lives.', '2SA 23:16'),
    ('NEH 3', 'A builder who brought his daughters to the wall.', 'In the long list of who built what, Shallum repairs his section with the help of his daughters.', 'NEH 3:12'),
    ('EZK 47', 'A trickle from a doorway becomes a river no one can cross.', 'Ankles, knees, waist, then too deep to walk. Everything lives where the river flows.', 'EZK 47:9'),
    ('3JN 1', 'The shortest letter, and a man who loved to be first.', 'A tiny window into a real church quarrel, and into the kindness of Gaius to strangers.', '3JN 1:5'),
    ('JOB 28', 'Miners hang from ropes in the dark, looking for something else.', 'A poem on mining. People dig up sapphires and iron, but where is wisdom found?', 'JOB 28:12'),
    ('LEV 19', 'Leave the corners of your field alone.', 'The edges of the harvest belong to the poor and the foreigner. This is how Ruth ate.', 'LEV 19:10'),
    ('1KI 7', 'Lilies on top of the pillars, where nobody could see them well.', 'Hiram of Tyre carves lilies and pomegranates high up on the temple pillars.', '1KI 7:19'),
    ('ISA 20', 'A prophet with no clothes.', 'For three years Isaiah went stripped and barefoot as a living warning.', 'ISA 20:3'),
    ('PRO 30', 'Four small things that are very wise.', 'Ants, rock badgers, locusts, and the lizard you can catch in your hand, yet it lives in kings’ palaces.', 'PRO 30:28'),
    ('JDG 5', 'The stars join a battle.', 'Deborah’s song is one of the oldest poems in the Bible. “From the heavens the stars fought.”', 'JDG 5:20'),
    ('2CH 28', 'Enemies give their prisoners shoes.', 'The men of Samaria clothe their captives, put the weak on donkeys and take them home. Some hear this behind the good Samaritan.', '2CH 28:15'),
    ('ACT 28', 'The book that ends without an ending.', 'Paul is still in Rome, still teaching, “with all boldness and without hindrance”. Acts simply stops there.', 'ACT 28:31'),
    ('EZR 2', 'Two hundred singers, and the camels are counted too.', 'The list of those who came home ends with horses, mules, 435 camels and 6,720 donkeys.', 'EZR 2:67'),
    ('NAM 1', 'A gentle line in an angry book.', 'In the middle of thunder over Nineveh: “The LORD is good, a stronghold in the day of distress.”', 'NAM 1:7'),
    ('GEN 5', 'One man in the list does not die.', 'After “and then he died”, again and again, Enoch walked with God, “and then he was no more, because God had taken him away.”', 'GEN 5:24'),
    ('ROM 16', 'The secretary says hello.', 'Tertius, who wrote the letter down for Paul, slips in his own greeting.', 'ROM 16:22'),
    ('JOS 14', 'An eighty-five-year-old asks for a mountain.', 'Caleb is as strong as he was at forty, and asks for the hill country where the giants live.', 'JOS 14:12'),
    ('HAG 2', 'Dates so exact we can put them in our calendar.', 'Haggai dates his words to the day. Many scholars make them August to December of 520 BC.', 'HAG 2:10'),
    ('MIC 7', 'Sins at the bottom of the sea.', 'Micah ends with a play on his own name: “Who is a God like You?” That is what Micah means.', 'MIC 7:19'),
    ('2JN 1', 'A letter that would rather be a visit.', '“I have many things to write to you, but I would prefer not to do so with paper and ink.”', '2JN 1:12'),
    ('SNG 8', 'Stronger than a flood.', 'A love poem that says love is as strong as death, a fire that many waters cannot put out.', 'SNG 8:6'),
    ('DEU 22', 'A law about a bird’s nest.', 'If you find a mother bird on her eggs, let her go. Even small things are seen.', 'DEU 22:7'),
]

# Forty days. (task, verse, a kind the app can notice: read, pray, or none)
TASKS = [
    ('Read one psalm aloud, slowly.', 'PSA 23:1'), ('Drink a glass of water and say thank you for it.', 'EXO 17:6'), ('Sit in silence for three minutes.', 'PSA 46:10'), ('Message someone you have not spoken to in a year.', 'PRO 25:25'),
    ('Go outside and look up for one minute.', 'PSA 19:1'), ('Give something away today.', 'ACT 20:35'), ('Read Exodus 16. What is your manna?', 'EXO 16:4'), ('Skip one thing you usually scroll through.', 'PSA 119:37'),
    ('Pray for someone who annoys you.', 'MAT 5:44'), ('Write down one thing you are afraid of. Then read this verse.', 'ISA 41:10'), ('Eat one meal with no screen.', 'ACT 2:46'), ('Say sorry for one thing.', 'JAS 5:16'),
    ('Read Matthew 4, where Jesus is in the wilderness.', 'MAT 4:4'), ('Do a job nobody will notice.', 'MAT 6:4'), ('Learn this verse by heart.', 'PSA 119:11'), ('Name five things you are thankful for.', '1TH 5:18'),
    ('Listen to someone without giving advice.', 'JAS 1:19'), ('Read Deuteronomy 8. What do the forty years teach?', 'DEU 8:2'), ('Go to bed half an hour early.', 'PSA 127:2'), ('Halfway. Look back at one good thing from these days.', 'PSA 77:11'),
    ('Take a short walk and pray as you go.', 'MIC 6:8'), ('Tell someone what they do well.', '1TH 5:11'), ('Read 1 Kings 19, where Elijah is worn out.', '1KI 19:7'), ('Do not complain until sunset.', 'PHP 2:14'),
    ('Pray the Lord’s Prayer once, one line at a time.', 'MAT 6:9'), ('Tidy one small corner.', '1CO 14:40'), ('Forgive a small debt, or a small hurt.', 'COL 3:13'), ('Sing one song to God, even badly.', 'PSA 98:4'),
    ('Read Psalm 63, from the wilderness of Judah.', 'PSA 63:1'), ('Ask someone how you can pray for them.', 'GAL 6:2'), ('Spend nothing today that you do not need to.', 'HEB 13:5'), ('Sit with one hard question and do not answer it.', 'HAB 2:1'),
    ('Read Hosea 2, where God speaks in the wilderness.', 'HOS 2:14'), ('Hold the door, let the car in, let them go first.', 'PHP 2:4'), ('Pray for a place in the news.', '1TI 2:1'), ('Write a short note to someone who helped your faith.', 'PHM 1:7'),
    ('Read Isaiah 35, where the desert blooms.', 'ISA 35:1'), ('Remember someone who is sick, and tell them.', 'MAT 25:36'), ('Choose one of these forty to keep.', 'JOS 4:7'), ('Cross the river. Read Joshua 3.', 'JOS 3:17'),
]

# Damaged scroll. (verse, the words torn away, and pieces that do not belong)
TORN = [
    ('PSA 23:4', ['valley', 'fear', 'staff'], ['river', 'sleep', 'sword']), ('ISA 40:31', ['strength', 'eagles', 'weary'], ['silver', 'doves', 'angry']), ('JHN 1:5', ['Light', 'darkness'], ['Lamb', 'temple', 'silence']),
    ('GEN 1:2', ['formless', 'darkness', 'waters'], ['golden', 'mountains', 'laughter']), ('PRO 3:5', ['heart', 'understanding'], ['sword', 'neighbor', 'silver']), ('MAT 5:14', ['light', 'city', 'hill'], ['salt', 'tent', 'river']),
    ('PSA 1:3', ['tree', 'fruit', 'leaf'], ['stone', 'gold', 'wing']), ('ISA 53:5', ['pierced', 'crushed', 'peace'], ['crowned', 'praised', 'gold']), ('MIC 6:8', ['justly', 'mercy', 'humbly'], ['swiftly', 'silver', 'war']),
    ('DEU 6:5', ['heart', 'soul', 'strength'], ['house', 'field', 'silence']), ('EZK 36:26', ['heart', 'stone', 'flesh'], ['crown', 'gold', 'bread']), ('REV 21:4', ['tear', 'death', 'pain'], ['seed', 'rain', 'song']),
    ('1CO 13:12', ['mirror', 'face', 'part'], ['river', 'gate', 'war']), ('ROM 8:38', ['death', 'angels', 'future'], ['bread', 'sheep', 'winter']), ('PSA 139:9', ['wings', 'dawn', 'sea'], ['walls', 'king', 'fire']), ('HAB 3:17', ['fig', 'olive', 'sheep'], ['cedar', 'silver', 'lions']),
]

# Build a verse: short verses, Hebrew then Greek, easiest first.
BUILD = [('GEN 1:3', 'GEN 1:3'), ('PSA 23:1', ''), ('DEU 6:4', ''), ('GEN 1:1', ''), ('PSA 46:10', ''), ('PSA 118:24', ''), ('PRO 3:5', ''), ('ISA 6:3', ''), ('JHN 11:35', ''), ('1JN 4:8', ''), ('1TH 5:17', ''), ('JHN 1:1', ''), ('MAT 5:8', ''), ('PHP 4:13', ''), ('MAT 5:14', '')]

# Say it like Jesus. (letters, in Hebrew letters, syllables with the stressed one in capitals, meaning, verse, about)
SAYINGS = [
    ('Abba', 'אבא', 'ab BA', 'Father', 'MRK 14:36', 'The word a child, or a grown son, used at home. He prayed it the night He was arrested.'),
    ('Talitha koum', 'טליתא קום', 'ta LEE tha KOOM', 'Little girl, get up', 'MRK 5:41', 'Said to a twelve-year-old who had died, with His hand holding hers.'),
    ('Ephphatha', 'אתפתח', 'ef fa THA', 'Be opened', 'MRK 7:34', 'He looked up to heaven, sighed, and said it to a man who could not hear.'),
    ('Kepha', 'כיפא', 'kay FA', 'Rock', 'JHN 1:42', 'The name He gave Simon. In Greek it became Petros: Peter.'),
    ('Raca', 'ריקא', 'ray KA', 'Empty head', 'MAT 5:22', 'An insult of the street. He warned that contempt is no small thing.'),
    ('Mammona', 'ממונא', 'ma mo NA', 'Wealth', 'MAT 6:24', 'Money, spoken of as if it were a master with a name.'),
    ('Eloi, Eloi, lema sabachthani', 'אלהי אלהי למא שבקתני', 'e lo EE e lo EE le MA sha vak TA nee', 'My God, My God, why have You forsaken Me?', 'MRK 15:34', 'The first line of Psalm 22, from the cross, in the language He grew up with.'),
]
# Aramaic words others said to Him or about Him, for the matching round.
HEARD = [('Rabboni', 'My teacher', 'JHN 20:16'), ('Golgotha', 'Place of the skull', 'MRK 15:22'), ('Maranatha', 'Our Lord, come', '1CO 16:22'), ('Hosanna', 'Save us', 'MRK 11:9')]

# Escape rooms. The puzzles are built in web/src/games/rooms.ts.
ROOMS = [
    ('den', 'The lions’ den', 'DAN 6', 'Darius’s seal is on the stone. Get through the night.'),
    ('jail', 'The jail at Philippi', 'ACT 16', 'Midnight, feet in the stocks, and nobody is asleep.'),
    ('fish', 'Inside the fish', 'JON 2', 'Three days, three nights, and weeds around your head.'),
]

# The verses on the scroll in each room; every answer is in one of them.
CLUES = {
    'den': ['DAN 6:1', 'DAN 6:10', 'DAN 6:16', 'DAN 6:17', 'DAN 6:22'],
    'jail': ['ACT 16:23', 'ACT 16:25', 'ACT 16:26', 'ACT 16:27', 'ACT 16:28', 'ACT 16:29', 'ACT 16:37'],
    'fish': ['JON 1:17', 'JON 2:2', 'JON 2:3', 'JON 2:5', 'JON 2:6', 'JON 2:9', 'JON 2:10'],
}

# Build the temple, in the order it goes up. (what, material, how much, verse)
TEMPLE = [
    ('The foundation', 'stone', 3, '1KI 5:17'), ('The floor', 'cedar', 2, '1KI 6:15'), ('The walls of the great hall', 'stone', 4, '1KI 6:7'), ('The inner sanctuary', 'stone', 3, '1KI 6:16'), ('The porch', 'stone', 3, '1KI 6:3'),
    ('The side rooms', 'cedar', 3, '1KI 6:5'), ('The roof of cedar beams', 'cedar', 4, '1KI 6:9'), ('The windows', 'cedar', 1, '1KI 6:4'), ('The pillar Jachin', 'stone', 3, '1KI 7:21'), ('The pillar Boaz', 'stone', 3, '1KI 7:21'),
    ('The doors', 'cedar', 2, '1KI 6:31'), ('The altar in the court', 'stone', 3, '2CH 4:1'), ('The bronze Sea', 'stone', 4, '1KI 7:23'), ('The ten lampstands', 'gold', 3, '1KI 7:49'), ('The cherubim', 'gold', 3, '1KI 6:23'), ('Gold over everything', 'gold', 5, '1KI 6:22'), ('The ark comes home', 'gold', 2, '1KI 8:6'), ('The cloud of glory', 'gold', 1, '1KI 8:10'),
]
