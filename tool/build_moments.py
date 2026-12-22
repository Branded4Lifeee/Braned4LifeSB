#!/usr/bin/env python3
"""Writes assets/moments.json (and the website's copy): what the quick wins
show. See notes/QUICK_WINS.md. Verses are named by reference and read from the
app's own Bible when shown; this checks that every one of them exists, that
each breathing phrase is really in its verse, and works out the acrostics.

    python3 tool/build_moments.py
"""
import gzip
import json
import os
import re
import sqlite3
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = [os.path.join(ROOT, 'assets', 'moments.json'),
       os.path.join(ROOT, 'web', 'src', 'lib', 'moments', 'moments.json')]

# 3 a.m. mode: a psalm each night, in turn, and a prayer after it.
NIGHT = {
    'psalms': ['PSA 4', 'PSA 23', 'PSA 91', 'PSA 121', 'PSA 16', 'PSA 131', 'PSA 103', 'PSA 46'],
    'prayers': [
        'Lord, it is late and I am awake. You are awake too. Hold what I cannot fix tonight, and let me rest. Amen.',
        'Father, my mind will not be quiet. I give you each thought as it comes. Stay near me until morning. Amen.',
        'Jesus, you slept in a storm. Give me some of that peace. Watch over me and over the ones I love. Amen.',
        'God, the night feels long. Thank you that darkness is not dark to you. Keep me until the light comes. Amen.',
    ],
}

# Breathe a verse: words for breathing in, then out. Each is in its verse.
BREATHE = [
    ('PSA 46:10', 'Be still', 'and know that I am God'),
    ('PSA 23:1', 'The LORD is my shepherd', 'I shall not want'),
    ('PSA 56:3', 'When I am afraid', 'I put my trust in You'),
    ('ISA 41:10', 'Do not fear', 'for I am with you'),
    ('JHN 14:27', 'Peace I leave with you', 'My peace I give to you'),
    ('MAT 11:28', 'Come to Me', 'and I will give you rest'),
    ('2CO 12:9', 'My grace is sufficient for you', 'for My power is perfected in weakness'),
    ('1PE 5:7', 'Cast all your anxiety on Him', 'because He cares for you'),
]

# Emergency verses: one button each.
SOS = [
    ('fear', 'Fear', 'You are not alone in this.',
     ['ISA 41:10', 'PSA 56:3', 'JOS 1:9', 'PSA 27:1', '2TI 1:7', 'PSA 34:4'],
     'Lord, I am afraid. Be bigger to me than this. Help me take the next small step with you. Amen.'),
    ('anger', 'Anger', 'Stop here for a minute before you answer.',
     ['JAS 1:19', 'PRO 15:1', 'EPH 4:26', 'PRO 29:11', 'PSA 37:8', 'ROM 12:19'],
     'God, I am angry. Slow me down. Guard my mouth and my hands, and show me what is right. Amen.'),
    ('temptation', 'Temptation', 'There is a way out. Look for it now.',
     ['1CO 10:13', 'JAS 4:7', 'MAT 26:41', 'HEB 4:15', 'GAL 5:16', 'PSA 119:11'],
     'Jesus, you know this pull and you did not give in. Show me the way out and help me take it. Amen.'),
    ('grief', 'Grief', 'Take your time. Tears are welcome here.',
     ['PSA 34:18', 'JHN 11:35', 'REV 21:4', 'MAT 5:4', 'PSA 147:3', '2CO 1:3'],
     'Father, it hurts and I miss what I have lost. Sit with me. Carry me today. Amen.'),
]

# Before the hard talk: two minutes, in four steps.
TALK = [
    ('Slow down', 'JAS 1:19', 'Breathe out. You do not have to win this. What do you most want them to know?', 30),
    ('Choose a gentle start', 'PRO 15:1', 'Say your first sentence in your head. Make it softer.', 30),
    ('Keep truth and love together', 'EPH 4:15', 'What is true here? How can you say it so they can hear it?', 30),
    ('Pray', 'PSA 141:3', 'Lord, guard my words. Help me to listen before I answer. Give us both grace. Amen.', 30),
]

# Hospital mode: short readings in very large words.
REST = ['PSA 23:4', 'ISA 41:10', 'PSA 73:26', 'MAT 11:28', 'DEU 33:27', 'PSA 121:1', 'PSA 121:2', 'ROM 8:38',
        'ROM 8:39', 'JHN 14:27', 'PSA 46:1', 'ISA 40:31', 'LAM 3:22', 'LAM 3:23', 'PSA 4:8', '2CO 4:16']

# Tap any number: what each measure is. kind, metric amount in one, and a note.
# m = metres, g = grams, l = litres. Money is counted in days of work.
MEASURES = [
    ('cubit', 'cubits?', 'm', 0.457, 'Elbow to fingertip, about 18 inches.'),
    ('span', 'spans?', 'm', 0.229, 'A spread hand, half a cubit.'),
    ('handbreadth', 'handbreadths?', 'm', 0.076, 'Four fingers side by side.'),
    ('fathom', 'fathoms?', 'm', 1.83, 'Arms stretched wide, used for depth of water.'),
    ('stadion', 'stadia|stadion', 'm', 185, 'The length of a Greek running track.'),
    ('talent', 'talents?', 'g', 34200, 'The largest weight, 3,000 shekels.'),
    ('mina', 'minas?', 'g', 570, 'Fifty shekels.'),
    ('shekel', 'shekels?', 'g', 11.4, 'A weight of metal before it was a coin.'),
    ('gerah', 'gerahs?', 'g', 0.57, 'The smallest weight, a twentieth of a shekel.'),
    ('daric', 'darics?', 'g', 8.4, 'A Persian gold coin.'),
    ('ephah', 'ephahs?', 'l', 22, 'A large basket of grain.'),
    ('homer', 'homers?', 'l', 220, 'A donkey load, ten ephahs.'),
    ('cor', 'cors?', 'l', 220, 'The same as a homer.'),
    ('omer', 'omers?', 'l', 2.2, 'A day of manna for one person, a tenth of an ephah.'),
    ('seah', 'seahs?', 'l', 7.3, 'A third of an ephah.'),
    ('bath', 'baths?', 'l', 22, 'A large jar of oil or wine.'),
    ('hin', 'hins?', 'l', 3.7, 'A sixth of a bath.'),
    ('log', 'logs?', 'l', 0.31, 'About a cupful and a bit.'),
    ('denarius', 'denarii|denarius', 'day', 1, 'A day of pay for a worker (Matthew 20:2).'),
    ('drachma', 'drachmas?', 'day', 1, 'A Greek silver coin, about the same as a denarius.'),
]
# In the New Testament a talent and a mina are sums of money.
MONEY = {'talent': 6000, 'mina': 100}
LIKE = {
    'm': [(0.3, 'a school ruler'), (1, 'a guitar'), (2, 'a doorway'), (3, 'a basketball hoop'), (5, 'a giraffe'),
          (12, 'a city bus'), (24, 'a tennis court'), (50, 'an Olympic pool'), (110, 'a football field'),
          (1609, 'a mile')],
    'g': [(1, 'a paper clip'), (11, 'two US nickels'), (150, 'a baseball'), (1000, 'a bag of sugar'),
          (4500, 'a house cat'), (30000, 'a large dog'), (80000, 'a grown man'), (500000, 'a horse'),
          (1500000, 'a car'), (6000000, 'an elephant')],
    'l': [(0.3, 'a mug'), (3.8, 'a gallon of milk'), (19, 'an office water bottle'), (200, 'a bathtub')],
}
HOURS = [('third hour', '9 in the morning'), ('sixth hour', 'noon'), ('seventh hour', '1 in the afternoon'),
         ('ninth hour', '3 in the afternoon'), ('tenth hour', '4 in the afternoon'),
         ('eleventh hour', '5 in the afternoon'), ('first watch', '6 to 9 in the evening'),
         ('second watch', '9 at night to midnight'), ('third watch', 'midnight to 3 in the morning'),
         ('fourth watch', '3 to 6 in the morning')]

# What did it cost? days = days of work, where the Bible's own wage lets us say.
COST = [
    ('A day in the vineyard', 'MAT 20:2', '1 denarius', 1, 'The Bible’s own yardstick: one denarius for one day of work.'),
    ('The widow’s two coins', 'MRK 12:42', 'two small copper coins', 0.016,
     'Two lepta were 1/64 of a denarius: a few minutes of work. Jesus said she gave more than everyone.'),
    ('Bread for five thousand', 'JHN 6:7', '200 denarii', 200, 'Eight months of six-day weeks, and Philip said it still would not be enough.'),
    ('The perfume poured on Jesus', 'JHN 12:5', '300 denarii', 300, 'Close to a year of pay, poured out in a moment.'),
    ('A quart of wheat in the vision', 'REV 6:6', '1 denarius', 1, 'A whole day of work for one day of bread: famine prices.'),
    ('The small debt', 'MAT 18:28', '100 denarii', 100, 'About four months of work. Real money, and payable.'),
    ('The impossible debt', 'MAT 18:24', '10,000 talents', 60000000,
     'At 6,000 days to a talent, about 190,000 years of work. Jesus chose a number no one could pay.'),
    ('One lost coin', 'LUK 15:8', '1 silver coin', 1, 'A day of pay, and she turns the house over to find it.'),
    ('A servant’s trust', 'LUK 19:13', '1 mina', 100, 'About a hundred days of pay in each servant’s hand.'),
    ('Joseph, sold', 'GEN 37:28', '20 shekels of silver', None,
     'Micah paid his Levite ten shekels a year plus clothes and food (Judges 17:10). By that wage, a brother for two years’ cash.'),
    ('Judas and thirty pieces', 'MAT 26:15', '30 pieces of silver', 120,
     'If these were shekels of Tyre, worth four denarii each, about four months of pay. It is also the price of a slave in Exodus 21:32.'),
    ('Sarah’s burial cave', 'GEN 23:16', '400 shekels of silver', None,
     'The first land Abraham owned in the promised land was a grave, and he paid full price for it.'),
    ('David’s threshing floor', '2SA 24:24', '50 shekels of silver', None,
     'He was offered it free. “I will not offer to the LORD my God burnt offerings that cost me nothing.”'),
    ('Jeremiah’s field', 'JER 32:9', '17 shekels of silver', None,
     'He bought it while Babylon was at the walls, as a sign that people would live there again.'),
]

# Word of the day: Strong's number (as the app's lexicon has it), its sound, and why it matters.
WORDS = [
    ('H2617', 'hesed', 'Love that keeps its promise. English needs several words for it: mercy, kindness, loyalty.'),
    ('H7965', 'shalom', 'More than quiet. It means whole, well, with nothing missing.'),
    ('H7307', 'ruach', 'Wind, breath and spirit are all this one word.'),
    ('H3444', 'yeshuah', 'Salvation, rescue. The name Jesus comes from the same root.'),
    ('H8451', 'torah', 'Often “law”, but closer to teaching: a parent pointing out the way.'),
    ('H3519', 'kavod', 'Glory, from a word for weight. What truly counts is heavy.'),
    ('H1285', 'berit', 'Covenant: a bond, not just a contract.'),
    ('H5315', 'nephesh', 'Often “soul”, but it is the whole living person, throat and hunger and all.'),
    ('H3820', 'lev', 'Heart. In Hebrew it is where you think and choose, not only where you feel.'),
    ('H8085', 'shama', 'To hear, and so to obey. Hebrew hardly separates the two.'),
    ('H7355', 'racham', 'To have compassion, from the word for a mother’s womb.'),
    ('H6666', 'tsedaqah', 'Righteousness that does something, such as caring for the poor.'),
    ('H4941', 'mishpat', 'Justice: putting things right for the one who was wronged.'),
    ('H7725', 'shuv', 'To turn around and come back. The prophets’ word for repentance.'),
    ('H1350', 'gaal', 'To redeem as family does: a relative who pays to bring you home.'),
    ('H7676', 'shabbat', 'Sabbath, from a word for stopping.'),
    ('H1892', 'hevel', 'Vapor, breath. Ecclesiastes says life is like it: real, and gone before you can hold it.'),
    ('H2451', 'chokhmah', 'Wisdom, but also skill. The people who built the tabernacle had it in their hands.'),
    ('H3374', 'yirah', 'Fear of the LORD: awe that changes how you live.'),
    ('H6960', 'qavah', 'To wait and to hope are one word.'),
    ('H8034', 'shem', 'Name: who a person really is, not only what they are called.'),
    ('H2580', 'chen', 'Favor, grace. Noah found it before he built anything.'),
    ('H8416', 'tehillah', 'Praise. The Hebrew name of Psalms, Tehillim, comes from it.'),
    ('H1288', 'barakh', 'To bless.'),
    ('G0026', 'agape', 'Love that gives, whether or not it is returned.'),
    ('G3056', 'logos', 'Word, reason, message. John says the Logos became flesh.'),
    ('G4151', 'pneuma', 'Spirit, wind, breath. Jesus plays on all three with Nicodemus.'),
    ('G5485', 'charis', 'Grace: a gift, and the thanks it brings.'),
    ('G4102', 'pistis', 'Faith, trust, and also being trustworthy.'),
    ('G1680', 'elpis', 'Hope. In the New Testament it is a confident waiting, not a wish.'),
    ('G3341', 'metanoia', 'Repentance: a changed mind that changes direction.'),
    ('G2222', 'zoe', 'Life. John uses it for the life God gives now and forever.'),
    ('G1515', 'eirene', 'Peace. The Greek Bible uses it for shalom.'),
    ('G2098', 'euangelion', 'Good news. In the Roman world it could announce an emperor.'),
    ('G5479', 'chara', 'Joy, close kin to charis, grace.'),
    ('G1577', 'ekklesia', 'Church. First a gathering of people called together, never a building.'),
    ('G4991', 'soteria', 'Salvation, rescue, and healing too.'),
    ('G3875', 'parakletos', 'One called to your side: helper, advocate, comforter.'),
    ('G2842', 'koinonia', 'Fellowship: sharing one life, one table and one purse.'),
    ('G4678', 'sophia', 'Wisdom.'),
    ('G1391', 'doxa', 'Glory, splendor. The start of the word doxology.'),
    ('G5281', 'hypomone', 'Endurance: staying under the weight without giving up.'),
    ('G4236', 'praotes', 'Gentleness. Strength that has nothing to prove.'),
    ('G3107', 'makarios', 'Blessed, truly well off. Jesus says it of the poor in spirit.'),
    ('G2889', 'kosmos', 'World, from a word for order. Cosmetics comes from it too.'),
    ('G1411', 'dynamis', 'Power, ability. The root of dynamic.'),
    ('G1249', 'diakonos', 'Servant, one who waits at table. The root of deacon.'),
    ('G3439', 'monogenes', 'One and only.'),
]

# Name decoder: meaning, and how it shapes the story. Uncertain ones say so.
NAMES = [
    ('Adam', 'human, from the ground', 'Adam is made from adamah, the ground. The name is a pun you can still hear.', 'GEN 2:7'),
    ('Eve', 'life, living', 'Adam names her the mother of all the living, right after hearing about death.', 'GEN 3:20'),
    ('Cain', 'sounds like “gained”', 'Eve says she has gained a man with the LORD’s help.', 'GEN 4:1'),
    ('Seth', 'granted, appointed', 'God has granted her another child in place of Abel.', 'GEN 4:25'),
    ('Noah', 'rest, comfort', 'His father hopes he will bring comfort from hard work.', 'GEN 5:29'),
    ('Abram', 'exalted father', 'A name about being a father, carried for years by a man with no child.', 'GEN 12:1'),
    ('Abraham', 'father of many', 'God changes the name before the promise comes true.', 'GEN 17:5'),
    ('Sarah', 'princess', 'Renamed at ninety, when God promises that kings will come from her.', 'GEN 17:15'),
    ('Isaac', 'he laughs', 'Abraham laughed and Sarah laughed. Then the baby came.', 'GEN 21:6'),
    ('Ishmael', 'God hears', 'Hagar is alone and crying, and God hears.', 'GEN 16:11'),
    ('Esau', 'perhaps “hairy”', 'He is covered in hair at birth. His other name, Edom, means red.', 'GEN 25:25'),
    ('Jacob', 'he grasps the heel', 'He is born holding his brother’s heel, and spends years grabbing what is not his.', 'GEN 25:26'),
    ('Israel', 'he struggles with God', 'The new name comes after a night of wrestling, and a limp.', 'GEN 32:28'),
    ('Reuben', 'see, a son', 'Leah hopes that now her husband will love her.', 'GEN 29:32'),
    ('Judah', 'praise', 'Leah stops asking for love and says, this time I will praise the LORD.', 'GEN 29:35'),
    ('Joseph', 'may he add', 'Rachel asks for another son in the very name of this one.', 'GEN 30:24'),
    ('Benjamin', 'son of the right hand', 'His dying mother called him son of my sorrow. His father changed it.', 'GEN 35:18'),
    ('Manasseh', 'making to forget', 'Joseph says God has made him forget all his hardship.', 'GEN 41:51'),
    ('Ephraim', 'fruitful', 'God has made him fruitful in the land of his affliction.', 'GEN 41:52'),
    ('Moses', 'drawn out', 'Drawn out of the water, he later leads a people out through water.', 'EXO 2:10'),
    ('Joshua', 'the LORD saves', 'Moses gives him this name. In Greek it becomes Jesus.', 'NUM 13:16'),
    ('Naomi', 'pleasant', 'After her losses she says, do not call me Naomi, call me Mara, bitter.', 'RUT 1:20'),
    ('Samuel', 'sounds like “asked of God”', 'Hannah asked, waited, and gave him back.', '1SA 1:20'),
    ('Ichabod', 'where is the glory?', 'Born on the day the ark was captured.', '1SA 4:21'),
    ('Nabal', 'fool', 'His own wife says that he is just like his name.', '1SA 25:25'),
    ('Saul', 'asked for', 'Israel asked for a king, and this is who they got.', '1SA 9:2'),
    ('David', 'perhaps “beloved”', 'The youngest, whom his own father forgets to call in.', '1SA 16:11'),
    ('Solomon', 'from shalom, peace', 'His father was a man of war. His own reign has rest on every side.', '1CH 22:9'),
    ('Elijah', 'the LORD is my God', 'On Mount Carmel the whole crowd ends up shouting what his name says.', '1KI 18:39'),
    ('Elisha', 'my God is salvation', 'His miracles rescue widows, children and enemies.', '1KI 19:19'),
    ('Isaiah', 'the LORD saves', 'His book’s great theme is his own name.', 'ISA 12:2'),
    ('Immanuel', 'God with us', 'Isaiah’s sign. Matthew sees it come true in Jesus.', 'MAT 1:23'),
    ('Ezekiel', 'God strengthens', 'God makes his forehead harder than flint for a hard task.', 'EZK 3:9'),
    ('Daniel', 'God is my judge', 'Kings judge him again and again. He answers to another.', 'DAN 6:22'),
    ('Hosea', 'salvation', 'From the same root as Joshua and Jesus.', 'HOS 1:2'),
    ('Joel', 'the LORD is God', 'His message in one word.', 'JOL 2:27'),
    ('Jonah', 'dove', 'A dove sent out over the water, like Noah’s, who flies the wrong way.', 'JON 1:3'),
    ('Micah', 'who is like the LORD?', 'His book ends by asking almost the same thing.', 'MIC 7:18'),
    ('Nehemiah', 'the LORD comforts', 'He weeps for a broken city, then rebuilds it.', 'NEH 1:4'),
    ('Hannah', 'grace, favor', 'The same word as favor in Hebrew.', '1SA 1:2'),
    ('Bethel', 'house of God', 'Jacob sleeps on a stone and wakes in awe.', 'GEN 28:19'),
    ('Bethlehem', 'house of bread', 'The bread of life is born there.', 'MIC 5:2'),
    ('Babel', 'sounds like “confused”', 'The city’s own people heard it as gate of God.', 'GEN 11:9'),
    ('Beersheba', 'well of seven, or of the oath', 'Abraham gives seven lambs and swears an oath there.', 'GEN 21:31'),
    ('Peniel', 'face of God', 'Jacob saw God face to face and lived.', 'GEN 32:30'),
    ('Gethsemane', 'oil press', 'Among olive trees, where Jesus was pressed hardest.', 'MAT 26:36'),
    ('Golgotha', 'skull', 'John gives the place its Aramaic name.', 'JHN 19:17'),
    ('Jesus', 'the LORD saves', 'The angel explains it: He will save His people from their sins.', 'MAT 1:21'),
    ('John', 'the LORD is gracious', 'Everyone expected Zechariah. His parents obeyed the angel.', 'LUK 1:63'),
    ('Peter', 'rock', 'Simon is anything but steady when Jesus gives him this name.', 'MAT 16:18'),
    ('Barnabas', 'son of encouragement', 'A nickname from the apostles, and he earns it with Paul and with Mark.', 'ACT 4:36'),
    ('Barabbas', 'son of the father', 'The crowd chooses between him and the true Son.', 'MAT 27:17'),
    ('Thomas', 'twin', 'John also calls him Didymus, twin in Greek.', 'JHN 20:24'),
    ('Paul', 'small', 'A Roman name. He called himself the least of the apostles.', '1CO 15:9'),
    ('Stephen', 'crown', 'The first Christian to die for his faith.', 'ACT 7:59'),
    ('Onesimus', 'useful', 'Paul plays on it: once useless to you, now useful to us both.', 'PHM 1:11'),
]

# Bible over my city: walks to lay over the place where you are.
PLACES = {
    'Nazareth': (32.70, 35.30), 'Bethlehem': (31.705, 35.20), 'Jerusalem': (31.777, 35.234),
    'Jericho': (31.87, 35.444), 'Bethany': (31.771, 35.262), 'Capernaum': (32.881, 35.575),
    'Damascus': (33.51, 36.30), 'Ur': (30.96, 46.10), 'Haran': (36.86, 39.03), 'Babylon': (32.54, 44.42),
    'Dan': (33.249, 35.652), 'Beersheba': (31.245, 34.841), 'Nineveh': (36.36, 43.15), 'Joppa': (32.05, 34.75),
}
WALKS = [
    ('Mary and Joseph', 'Nazareth', 'Bethlehem', 'LUK 2:4', 'The road for the census, late in a pregnancy.'),
    ('The Good Samaritan’s road', 'Jerusalem', 'Jericho', 'LUK 10:30', 'Steep, dry and known for robbers.'),
    ('Jesus’ friends in Bethany', 'Jerusalem', 'Bethany', 'JHN 11:18', 'An evening walk to see Mary, Martha and Lazarus.'),
    ('Moving to Capernaum', 'Nazareth', 'Capernaum', 'MAT 4:13', 'Where Jesus made his home by the lake.'),
    ('Saul on the road', 'Jerusalem', 'Damascus', 'ACT 9:3', 'He set out to arrest believers and arrived as one.'),
    ('The whole land', 'Dan', 'Beersheba', '1SA 3:20', '“From Dan to Beersheba” meant all of Israel, end to end.'),
    ('Abraham leaves home', 'Ur', 'Haran', 'GEN 11:31', 'The first leg, with family and flocks.'),
    ('Into exile', 'Jerusalem', 'Babylon', '2KI 25:11', 'The straight line crosses desert. The real road curved north and was far longer.'),
    ('Where Jonah should have gone', 'Joppa', 'Nineveh', 'JON 1:3', 'He took a ship the other way.'),
]
CITIES = [
    ('New York', 40.7128, -74.006), ('Los Angeles', 34.0522, -118.2437), ('Chicago', 41.8781, -87.6298),
    ('Houston', 29.7604, -95.3698), ('Phoenix', 33.4484, -112.074), ('Philadelphia', 39.9526, -75.1652),
    ('San Antonio', 29.4241, -98.4936), ('Dallas', 32.7767, -96.797), ('Denver', 39.7392, -104.9903),
    ('Atlanta', 33.749, -84.388), ('Miami', 25.7617, -80.1918), ('Seattle', 47.6062, -122.3321),
    ('Salt Lake City', 40.7608, -111.891), ('Albuquerque', 35.0844, -106.6504), ('Nashville', 36.1627, -86.7816),
    ('Kansas City', 39.0997, -94.5786), ('Minneapolis', 44.9778, -93.265), ('Detroit', 42.3314, -83.0458),
    ('Boston', 42.3601, -71.0589), ('Washington', 38.9072, -77.0369), ('Toronto', 43.6532, -79.3832),
    ('Vancouver', 49.2827, -123.1207), ('Mexico City', 19.4326, -99.1332), ('Bogotá', 4.711, -74.0721),
    ('Lima', -12.0464, -77.0428), ('São Paulo', -23.5505, -46.6333), ('Buenos Aires', -34.6037, -58.3816),
    ('London', 51.5074, -0.1278), ('Dublin', 53.3498, -6.2603), ('Madrid', 40.4168, -3.7038),
    ('Paris', 48.8566, 2.3522), ('Berlin', 52.52, 13.405), ('Rome', 41.9028, 12.4964),
    ('Lagos', 6.5244, 3.3792), ('Accra', 5.6037, -0.187), ('Nairobi', -1.2921, 36.8219),
    ('Johannesburg', -26.2041, 28.0473), ('Addis Ababa', 9.03, 38.74), ('Cairo', 30.0444, 31.2357),
    ('Mumbai', 19.076, 72.8777), ('Manila', 14.5995, 120.9842), ('Ho Chi Minh City', 10.8231, 106.6297),
    ('Seoul', 37.5665, 126.978), ('Singapore', 1.3521, 103.8198), ('Sydney', -33.8688, 151.2093),
    ('Auckland', -36.8509, 174.7645),
]

# Today in Bible history: month, day, year, what, and how sure.
# b = a date in the Bible, worked out by scholars from ancient calendars;
# c = church history; t = the traditional date.
HISTORY = [
    (1, 8, '1956', 'Jim Elliot and four friends are killed in Ecuador by the people they hoped to reach.', 'c'),
    (1, 15, '1929', 'Martin Luther King Jr. is born in Atlanta, the son of a pastor.', 'c'),
    (1, 21, '1525', 'In Zurich a small group baptize one another as adults. The Anabaptist movement begins.', 'c'),
    (1, 31, '1892', 'Charles Spurgeon, the “prince of preachers”, dies.', 'c'),
    (2, 4, '1906', 'Dietrich Bonhoeffer is born in Breslau.', 'c'),
    (2, 12, '1915', 'Fanny Crosby dies. Blind from infancy, she wrote thousands of hymns.', 'c'),
    (2, 15, '519 BC', 'Zechariah has his night visions, on the 24th day of the eleventh month.', 'b', 'ZEC 1:7'),
    (2, 18, '1546', 'Martin Luther dies in Eisleben, the town where he was born.', 'c'),
    (2, 28, '1944', 'Corrie ten Boom and her family are arrested for hiding Jews.', 'c'),
    (3, 2, '1791', 'John Wesley dies in London at 87.', 'c'),
    (3, 7, '1274', 'Thomas Aquinas dies on his way to a church council.', 'c'),
    (3, 10, '1748', 'A storm at sea turns the slave trader John Newton to prayer. He later writes Amazing Grace.', 'c'),
    (3, 12, '515 BC', 'The second temple is finished, on the third day of Adar.', 'b', 'EZR 6:15'),
    (3, 16, '597 BC', 'Jerusalem falls to Nebuchadnezzar for the first time. A Babylonian tablet records the day.', 'b', '2KI 24:12'),
    (3, 17, 'about 461', 'Patrick, once a slave in Ireland and then its missionary, is said to have died.', 't'),
    (3, 21, '1556', 'Thomas Cranmer, who shaped the English prayer book, is burned at Oxford.', 'c'),
    (3, 24, '1980', 'Archbishop Óscar Romero is shot while leading worship in San Salvador.', 'c'),
    (3, 29, '1788', 'Charles Wesley dies, leaving more than 6,000 hymns.', 'c'),
    (4, 4, '1968', 'Martin Luther King Jr. is killed in Memphis.', 'c'),
    (4, 9, '1945', 'Dietrich Bonhoeffer is executed at Flossenbürg, weeks before the war ends.', 'c'),
    (4, 13, '1742', 'Handel’s Messiah is performed for the first time, in Dublin.', 'c'),
    (4, 15, '1983', 'Corrie ten Boom dies on her 91st birthday.', 'c'),
    (4, 18, '1521', 'Luther refuses to take back his writings at Worms.', 'c'),
    (4, 24, '387', 'Augustine is baptized by Ambrose in Milan at Easter.', 'c'),
    (5, 9, '1760', 'Count Zinzendorf, who sheltered the Moravians, dies at Herrnhut.', 'c'),
    (5, 20, '325', 'Bishops gather at Nicaea. Their creed is still said today. The day is the traditional one.', 't'),
    (5, 24, '1738', 'John Wesley feels his heart “strangely warmed” at a meeting in Aldersgate Street.', 'c'),
    (5, 27, '1564', 'John Calvin dies in Geneva. He asks for an unmarked grave.', 'c'),
    (6, 3, '1905', 'Hudson Taylor, missionary to China for 51 years, dies in Changsha.', 'c'),
    (6, 5, '754', 'Boniface, missionary to the Germans, is killed in Frisia.', 'c'),
    (6, 9, '1834', 'William Carey dies in Serampore after helping put the Bible into dozens of languages.', 'c'),
    (6, 19, '1834', 'Charles Spurgeon is born in Essex.', 'c'),
    (6, 25, '1530', 'The Augsburg Confession is read aloud to the emperor.', 'c'),
    (7, 6, '1415', 'Jan Hus is burned at Constance.', 'c'),
    (7, 10, '1509', 'John Calvin is born in Noyon, France.', 'c'),
    (7, 16, '1054', 'A letter of excommunication is laid on the altar in Constantinople: a mark of the split between East and West.', 'c'),
    (7, 29, '1833', 'William Wilberforce dies, three days after hearing that the bill to end slavery would pass.', 'c'),
    (7, 31, '593 BC', 'Ezekiel sees the heavens opened by the Kebar River.', 'b', 'EZK 1:1'),
    (8, 13, '1727', 'A communion service at Herrnhut renews the Moravians. Their prayer watch goes on for a hundred years.', 'c'),
    (8, 17, '1761', 'William Carey, a shoemaker who becomes a missionary, is born.', 'c'),
    (8, 24, '1662', 'About two thousand ministers lose their English pulpits in the Great Ejection.', 'c'),
    (8, 28, '430', 'Augustine dies while Hippo is under siege.', 'c'),
    (8, 29, '520 BC', 'Haggai tells the people to stop waiting and build the temple.', 'b', 'HAG 1:1'),
    (8, 31, '1688', 'John Bunyan, who wrote The Pilgrim’s Progress, dies in London.', 'c'),
    (9, 14, '407', 'John Chrysostom, the “golden mouth”, dies in exile.', 'c'),
    (9, 21, '520 BC', 'Work on the temple starts again, 23 days after Haggai speaks.', 'b', 'HAG 1:15'),
    (9, 30, '420', 'Jerome, who translated the Bible into Latin, dies in Bethlehem.', 'c'),
    (10, 3, '1226', 'Francis of Assisi dies, singing a psalm.', 'c'),
    (10, 4, '1535', 'The first complete printed Bible in English, Miles Coverdale’s, is finished.', 'c'),
    (10, 6, '1536', 'William Tyndale is killed for translating the Bible into English. This is the day it is remembered.', 't'),
    (10, 16, '1555', 'Hugh Latimer and Nicholas Ridley are burned at Oxford.', 'c'),
    (10, 17, '520 BC', 'Haggai promises that the new temple’s glory will be greater than the old.', 'b', 'HAG 2:1'),
    (10, 28, '312', 'Constantine wins at the Milvian Bridge. The empire’s treatment of Christians soon changes.', 'c'),
    (10, 31, '1517', 'Martin Luther sends out his 95 theses.', 'c'),
    (11, 10, '1483', 'Martin Luther is born in Eisleben.', 'c'),
    (11, 22, '1963', 'C. S. Lewis dies at home in Oxford.', 'c'),
    (11, 24, '1572', 'John Knox dies in Edinburgh.', 'c'),
    (11, 25, '1748', 'Isaac Watts, who wrote Joy to the World, dies.', 'c'),
    (11, 29, '1898', 'C. S. Lewis is born in Belfast.', 'c'),
    (12, 6, '343', 'Nicholas, the bishop of Myra behind the Santa Claus stories, is said to have died.', 't'),
    (12, 13, '1545', 'The Council of Trent opens.', 'c'),
    (12, 18, '520 BC', '“From this day on I will bless you,” Haggai tells the builders.', 'b', 'HAG 2:19'),
    (12, 21, '1807', 'John Newton dies, months after Britain ends its slave trade.', 'c'),
    (12, 24, '1818', 'Silent Night is sung for the first time, in Oberndorf, Austria.', 'c'),
    (12, 29, '1170', 'Thomas Becket is killed in Canterbury Cathedral.', 'c'),
]

# Why isn't this in my Bible? One honest answer for each shelf, and for some books.
LOST = {
    'shelves': {
        'Apocrypha': 'Jews wrote these books mostly between about 300 BC and AD 100. They were in the Greek Bible that many early Christians read, but not in the Hebrew Bible that Jews kept. Catholic and Orthodox churches read most of them as Scripture. Protestants in the 1500s followed the Hebrew list, and often printed these in a section of their own.',
        'Other writings': 'These carry the names of ancient figures but were written long after them. Most Jews and Christians did not count them as Scripture. The Ethiopian church kept 1 Enoch and Jubilees.',
        'Apostolic Fathers': 'Christian leaders wrote these soon after the apostles. A few were read in some churches and appear in early Bible manuscripts. They were left out because they did not come from the apostles or their companions, not because they were seen as false.',
        'Sayings & Gnostic': 'Most of these were written in the second century or later. Many teach that the world is a mistake and that secret knowledge saves. Churches judged that they did not come from the apostles and did not match what the apostles taught.',
        'Infancy & Mary': 'People wanted to know what the four Gospels do not say about Mary and the boy Jesus. These later stories fill the gaps. Churches enjoyed some of them, but knew they were late.',
        'Passion & Pilate': 'Written long after the trial of Jesus, in the names of Pilate and others. They show what later Christians imagined, not what a witness saw.',
        'Acts': 'Adventure stories about single apostles, written well after their deaths. Some hold old memories. Churches did not treat them as records from the time.',
        'Letters': 'Letters in the names of apostles or of Jesus. Most were written by someone else, which is why churches turned them down.',
        'Apocalypses': 'Visions of heaven, judgment and the end in the names of biblical figures. A few were popular, and the Apocalypse of Peter was read in some churches, but doubts about who wrote them kept them out.',
        'Fragment Gospels': 'These are lost. We know them only because other writers quoted a few lines, sometimes to argue with them.',
        'Psalms & Odes': 'Songs and prayers from Jewish and early Christian communities. Loved and sung, but never part of the book of Psalms in most Bibles.',
        'Sibylline Oracles': 'Jewish and Christian writers put these poems in the mouth of a pagan prophetess to win a hearing. No church counted them as Scripture.',
        'Josephus': 'Josephus was a Jewish historian who lived through the fall of Jerusalem in AD 70. He never meant his books to be Scripture. They are here because they explain the world of the New Testament.',
        'Twelve Patriarchs': 'Farewell speeches in the names of Jacob’s twelve sons. They are Jewish in root with Christian lines added, and were written many centuries after the sons lived. Some early Christians valued them, but no church kept them as Scripture.',
        'other': 'This is an old writing outside the Bibles most churches use. It is here so that you can read it for yourself.',
    },
}

# The alphabet poems. first = a verse whose letter is not its first letter
# (a heading comes before it in the Hebrew, or the poem's word is the second).
HEBREW = 'אבגדהוזחטיכלמנסעפצקרשת'
LETTER_NAMES = ['Aleph', 'Bet', 'Gimel', 'Dalet', 'He', 'Vav', 'Zayin', 'Chet', 'Tet', 'Yod', 'Kaf', 'Lamed', 'Mem',
                'Nun', 'Samekh', 'Ayin', 'Pe', 'Tsade', 'Qof', 'Resh', 'Shin', 'Tav']
ACROSTICS = [
    ('PSA 119', 1, 176, {}, 'Eight verses for every letter of the Hebrew alphabet, all about God’s word. The longest chapter in the Bible is built like a wall.'),
    ('PSA 145', 1, 21, {1: 'א'}, 'A letter to each verse. The letter Nun is missing from most Hebrew copies; the Dead Sea Scrolls and the Greek have a line for it, which many Bibles add to verse 13.'),
    ('PSA 34', 1, 22, {1: 'א'}, 'David’s thanks after a narrow escape. It has no line for Vav, and adds one more line after the alphabet ends.'),
    ('PSA 25', 1, 22, {1: 'א', 2: 'ב'}, 'A prayer for guidance. A few letters are out of place, perhaps by accident, perhaps on purpose.'),
    ('PRO 31', 10, 31, {}, 'The woman of noble character, praised from Aleph to Tav: an A to Z of a life lived well.'),
    ('LAM 1', 1, 22, {}, 'Grief from A to Z. The order gives sorrow a shape and an end.'),
    ('LAM 2', 1, 22, {}, 'Here Pe comes before Ayin, an older order of the alphabet that has also been found scratched on pottery.'),
    ('LAM 3', 1, 66, {}, 'Three verses for each letter. The hope of verses 22 and 23 sits near the very center of the book.'),
    ('LAM 4', 1, 22, {}, 'The alphabet once more, with shorter lines. Chapter 5 has 22 verses too, but the letters are gone.'),
]

# Siege's four tools.
SIEGE = {
    'four': 'Explain {ref} four ways, each under its own short bold heading: for a child, for a new believer, for a skeptic, and for a pastor. Keep each one to a few sentences.',
    'inbible': 'Is this in the Bible? “{words}” Say first, in one line, whether it is Scripture, a loose paraphrase, or a saying that is not in the Bible. Then show the verse it comes from or the closest real verses, and say what they mean in context.',
    'differ': 'Where do Christians differ on {topic}? Set the main views side by side, each with who holds it and its strongest verses, then say what they agree on.',
    'stress': 'Read my sermon notes as a careful, kind editor. List any verse used out of its context, any claim the text does not support, where the argument is weakest, and whether the gospel is clear. Then give the three most useful changes. My notes:\n\n{words}',
    'topics': ['baptism', 'communion', 'the end times', 'predestination and free will', 'spiritual gifts',
               'women in ministry', 'faith and works', 'whether salvation can be lost', 'the Sabbath and Sunday',
               'Mary and the saints', 'which books belong in the Bible', 'the days of creation'],
}

# Verse stickers: a few words from a verse, set for a sticker.
STICKERS = [
    ('PSA 46:10', 'Be still'), ('EXO 14:14', 'The LORD will fight for you'), ('JOS 1:9', 'strong and courageous'),
    ('PSA 23:1', 'The LORD is my shepherd'), ('PSA 118:24', 'This is the day'), ('MAT 5:14', 'the light of the world'),
    ('1CO 13:8', 'Love never fails'), ('PSA 56:3', 'I put my trust in You'), ('ISA 41:10', 'Do not fear'),
    ('LUK 1:37', 'no word from God will ever fail'), ('1TH 5:17', 'Pray without ceasing'), ('PSA 136:1', 'He is good'),
]
# Coloring pages: engravings that ship with the app.
COLORING = [6, 15, 31, 36, 38, 44, 46, 52, 57, 58, 59, 61, 63, 64, 68, 69, 75, 78, 82, 84, 91, 92]


def unpack(name):
    f = tempfile.NamedTemporaryFile(suffix='.db', delete=False)
    with gzip.open(os.path.join(ROOT, 'assets', name)) as g:
        f.write(g.read())
    f.close()
    return sqlite3.connect(f.name), f.name


def main():
    bible, bible_file = unpack('bible.db.gz')
    codes = {c: i for i, c in bible.execute('SELECT id, code FROM book')}
    problems = []

    def verse(ref):
        code, place = ref.split(' ')
        chapter, _, number = place.partition(':')
        if code not in codes:
            problems.append(f'{ref}: no such book')
            return ''
        if not number:
            row = bible.execute('SELECT 1 FROM verse WHERE book=? AND chapter=?', (codes[code], int(chapter))).fetchone()
            if not row:
                problems.append(f'{ref}: no such chapter')
            return ''
        row = bible.execute('SELECT english FROM verse WHERE book=? AND chapter=? AND label=?',
                            (codes[code], int(chapter), number)).fetchone()
        if not row:
            problems.append(f'{ref}: no such verse')
            return ''
        return row[0]

    def has(ref, words):
        if words.lower() not in verse(ref).lower():
            problems.append(f'{ref} does not say “{words}”: {verse(ref)}')

    for ref in NIGHT['psalms'] + REST:
        verse(ref)
    for ref, a, b in BREATHE:
        has(ref, a)
        has(ref, b)
    for _, _, _, refs, _ in SOS:
        for ref in refs:
            verse(ref)
    for _, ref, _, _ in TALK:
        verse(ref)
    for _, ref, _, _, _ in COST:
        verse(ref)
    for *_, ref in NAMES:
        verse(ref)
    for _, a, b, ref, _ in WALKS:
        verse(ref)
        assert a in PLACES and b in PLACES
    for ref, words in STICKERS:
        has(ref, words)
    for h in HISTORY:
        if len(h) > 5:
            verse(h[5])

    words = []
    for strong, say, why in WORDS:
        rows = bible.execute('SELECT strong, lemma, gloss FROM lexicon WHERE strong = ? OR strong GLOB ?',
                             (strong, strong + '[A-Z]')).fetchall()
        best = None
        for s, lemma, gloss in rows:
            uses = bible.execute('SELECT COUNT(DISTINCT book*1000000+chapter*1000+verse) FROM word WHERE strong=?', (s,)).fetchone()[0]
            if not best or uses > best[3]:
                best = (s, lemma, gloss, uses)
        if not best or best[3] < 3:
            problems.append(f'{strong} {say}: not in the lexicon, or used fewer than three times')
            continue
        words.append([best[0], best[1], say, best[2].split(': ')[-1], why])

    acrostics = []
    for ref, first, last, fixed, about in ACROSTICS:
        code, chapter = ref.split(' ')
        letters = []
        for label, original in bible.execute(
                'SELECT label, original FROM verse WHERE book=? AND chapter=? ORDER BY ord', (codes[code], int(chapter))):
            n = int(re.match(r'\d+', label)[0])
            if n < first or n > last:
                continue
            letter = fixed.get(n) or next(ch for ch in original if ch in HEBREW)
            letters.append([n, letter])
        acrostics.append({'ref': ref, 'about': about, 'letters': letters})

    minutes = {}
    writings, writings_file = unpack('writings.db.gz')
    for db in (bible, writings):
        for book, text in db.execute('SELECT book, group_concat(english, " ") FROM verse GROUP BY book'):
            minutes[book] = minutes.get(book, 0) or max(1, round(len((text or '').split()) / 200))
    bible.close()
    writings.close()
    os.unlink(bible_file)
    os.unlink(writings_file)

    if problems:
        raise SystemExit('\n'.join(problems))
    days = [(m, d) for m, d, *_ in HISTORY]
    assert days == sorted(days) and len(set(days)) == len(days)
    out = {
        'night': NIGHT,
        'breathe': [{'ref': r, 'in': a, 'out': b} for r, a, b in BREATHE],
        'sos': [{'id': i, 'title': t, 'line': l, 'refs': r, 'prayer': p} for i, t, l, r, p in SOS],
        'talk': [{'title': t, 'ref': r, 'ask': a, 'seconds': s} for t, r, a, s in TALK],
        'rest': REST,
        'measures': [{'id': i, 'match': m, 'kind': k, 'one': o, 'about': a, **({'money': MONEY[i]} if i in MONEY else {})}
                     for i, m, k, o, a in MEASURES],
        'like': {k: [[n, w] for n, w in v] for k, v in LIKE.items()},
        'hours': [[a, b] for a, b in HOURS],
        'cost': [{'title': t, 'ref': r, 'price': p, 'days': d, 'about': a} for t, r, p, d, a in COST],
        'words': words,
        'names': [{'name': n, 'means': m, 'story': s, 'ref': r} for n, m, s, r in NAMES],
        'places': {k: list(v) for k, v in PLACES.items()},
        'walks': [{'title': t, 'from': a, 'to': b, 'ref': r, 'about': x} for t, a, b, r, x in WALKS],
        'cities': [list(c) for c in CITIES],
        'history': [{'month': h[0], 'day': h[1], 'year': h[2], 'what': h[3], 'kind': h[4],
                     **({'ref': h[5]} if len(h) > 5 else {})} for h in HISTORY],
        'lost': LOST['shelves'],
        'letterNames': LETTER_NAMES,
        'acrostics': acrostics,
        'siege': SIEGE,
        'stickers': [{'ref': r, 'words': w} for r, w in STICKERS],
        'coloring': COLORING,
        'minutes': {str(k): v for k, v in sorted(minutes.items())},
    }
    text = json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n'
    for path in OUT:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(text)
    print(f'{len(words)} words, {len(NAMES)} names, {len(HISTORY)} dates, {len(minutes)} books, {len(text) // 1024} KiB')


main()
