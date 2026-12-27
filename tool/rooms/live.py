"""Get noticed and live the story (notes/PLAN100.md): verses for a tattoo, and
what God says of the one in the mirror."""

# where | first and last word of the original, counted from 0 | what people call it | what stands around it
INK = '''
PHP 4:13|0-5|I can do all things through Him|Paul wrote this in chains. The line before it is about being hungry and having nothing. It is not about winning. It is about standing it.
JER 29:11|17-18|A future and a hope|Said to people who had lost their city. The verse before it says they would wait seventy years. The promise was for the long road, not for next week.
PSA 23:4|5-7|I will fear no evil|David does not say the valley is not there. He says who walks in it with him. The next words are “for You are with me”.
JOS 1:9|2-3|Be strong and courageous|God says it to Joshua when Moses has died and the whole job is his. The reason comes after: the LORD is with you wherever you go.
PSA 46:10|0-5|Be still, and know that I am God|The psalm is about war. The word for “be still” means let go, let your hands drop. God says it to armies.
ISA 41:10|0-4|Do not fear, for I am with you|God says it to a small and beaten people far from home.
JHN 19:30|8-8|It is finished|One word in Greek, tetelestai. It is the last thing Jesus says before He dies. It means completed, with nothing left to do.
2TI 4:7|0-9|I have fought the good fight|An old man in prison writes this near the end of his life. It is said looking back, so some people keep it for later.
2CO 12:9|3-7|My grace is sufficient for you|Paul had asked three times for something to be taken away. This was the answer instead.
EXO 14:14|0-2|The LORD will fight for you|The sea is in front of them and an army is behind. The second half of the verse tells them to be quiet.
PSA 27:1|0-2|The LORD is my light and my salvation|The next words are a question: whom shall I fear?
ISA 43:1|14-15|You are Mine|Two small words. Right before them God says, “I have called you by name.”
2CO 5:17|5-6|A new creation|The whole verse says, if anyone is in Christ. The old has passed away.
ROM 8:1|0-3|No condemnation|It follows a chapter where Paul says he keeps doing what he hates. Then he writes this.
REV 2:10|21-24|Faithful unto death|Jesus says it to a church about to go to prison. It was a real price, not a slogan.
1CO 13:13|3-5|Faith, hope, love|The end of the chapter read at weddings. It was written to a church that was fighting.
LAM 3:23|0-1|New every morning|What is new every morning is God’s mercy. The verse before this one says so. It stands in the middle of a book of grief.
ISA 40:31|4-6|They will mount up with wings like eagles|It is said of those who wait for the LORD. After the wings come running, and then walking.
SNG 6:3|0-3|I belong to my beloved|Two people in love say it of each other. It is often used for a wedding.
ROM 8:31|5-12|If God is for us, who can be against us?|It does not say that nobody will be. The verses after it name trouble, hunger and the sword.
'''

# what is said | the verse it stands on
MIRROR = '''
Look up. Look at your own eyes. This is the face God sees right now.
You were made in the image of God. Before you did anything, good or bad.|GEN 1:27
He put you together in the dark, where nobody could see. He knew what He was making.|PSA 139:13
He knows your name. He called you by it, and He says you are His.|ISA 43:1
He knows how many hairs are on that head. You are not lost in a crowd to Him.|LUK 12:7
What you did is real. So is this: there is no condemnation for those who are in Christ Jesus.|ROM 8:1
As far as the east is from the west, that is how far He moved it.|PSA 103:12
You are not what they called you. If you are in Christ, you are new. The old has passed away.|2CO 5:17
He is not ashamed of you. He is glad over you, and He sings.|ZEP 3:17
You are His child. That is not a figure of speech.|1JN 3:1
He is not finished with you. What He started, He will complete.|PHP 1:6
Nothing can take you out of His hand. Not last night, and not tomorrow.|ROM 8:39
Now say it back, out loud, to that face. I am loved. I am forgiven. I am His.
'''

# what stands in the way, as people name it | a verse to walk with
WALLS = '''
A habit I cannot shake|JHN 8:36
Fear|PSA 56:3
Anger|JAS 1:20
A grudge|EPH 4:32
Shame|ISA 54:4
A door that will not open|REV 3:8
Someone I love who is far from God|LUK 15:20
Money trouble|PHP 4:19
'''

# day | what to do on this lap
LAPS = '''
Walk and say nothing. Joshua told them not to let one word out of their mouths.|JOS 6:10
Walk and look at it. Name it once under your breath. God already said it is given.|JOS 6:2
Walk behind Him. The ark went ahead of the people. You are not leading this.|JOS 6:8
Nothing has moved yet. Nothing moved for them either. Walk anyway.|JOS 6:14
Remember one wall that already fell. Thank Him for that one.|PSA 126:3
Get up early for this one. They did.|JOS 6:12
Seven times today. On the last lap, shout.|JOS 6:15
'''

# A prayer before the engines start
KICKSTANDS = [
    'Lord, we are about to roll. Keep every one of us upright. Keep the drivers around us awake. Slow us down where we need slowing. Bring the whole group home, with nobody missing. In Jesus’ name, amen.',
    'Father, You know this road and what is on it. Watch the corners we cannot see. Put a hand on the new riders and the tired ones. If somebody breaks down today, make us the ones who stop. In Jesus’ name, amen.',
    'Lord, for the ones who used to ride with us and do not any more, thank You. For the ones waiting at home, keep Your word to them today. Let us ride like people who belong to You. In Jesus’ name, amen.',
]

# The lies a cold voice says | the verse that answers it
LIES = [
    ('You will never change.', '2CO 5:17'),
    ('Nobody is coming for you.', 'DEU 31:6'),
    ('God is done with you.', 'PHP 1:6'),
    ('One more will not hurt.', '1CO 10:13'),
    ('You already ruined it. You might as well.', 'PRO 24:16'),
    ('You are too much trouble for anybody.', 'ISA 43:4'),
    ('You know what you did. So does He.', 'ROM 8:1'),
    ('You are your father all over again.', 'EZK 18:20'),
    ('Nobody would love you if they knew.', 'ROM 5:8'),
    ('It is too late for you.', 'LAM 3:23'),
]

# One verse for each week the phone rings
CALLS = '''ISA 41:10;PSA 121:1;JHN 14:27;ROM 8:38;PSA 46:1;MAT 11:28;LAM 3:22;ISA 43:2;PSA 34:18;PHP 4:6;JOS 1:9;PSA 27:1;JHN 16:33;2CO 12:9;PSA 56:3;ZEP 3:17;1PE 5:7;PSA 103:12;ISA 40:31;JHN 8:36;GAL 6:9;PSA 91:1;MIC 7:8;HEB 13:5;PSA 30:5;REV 21:4'''.split(';')

# Read slower as the heart slows
SLOW = ['PSA 23:1', 'PSA 23:2', 'PSA 23:3', 'PSA 23:4', 'PSA 23:5', 'PSA 23:6']
# Said over an engine
ENGINE = ['PSA 93:1', 'PSA 93:2', 'PSA 93:3', 'PSA 93:4', 'PSA 93:5']

# In your hand: key, title, where it is, then what is said and how it feels
# (milliseconds on, off, on, off …)
HAND = [
    ('horses', 'Chariots behind you', 'EXO 14:9', [
        ('Close your eyes. You are standing at the sea, and it is night. Put your hand flat on the ground.', [30, 900, 30, 900, 30]),
        ('Something is coming. It is far off. Horses.', [40, 260, 40, 700, 40, 260, 40, 700, 40, 260, 40]),
        ('They are closer. Six hundred chariots, and nowhere to run.', [70, 150, 70, 300, 70, 150, 70, 300, 70, 150, 70, 300, 70, 150, 70]),
        ('Do not be afraid, Moses says. Stand firm.', [120, 80, 120, 80, 120, 80, 120, 80, 120, 80, 120, 80, 120]),
        ('And the wind comes up. It blows all night. Behind you the horses stop. In front of you there is a road.', [1200, 600, 1400, 600, 1600]),
    ]),
    ('rowing', 'Rowing against the wind', 'MRK 6:48', [
        ('Close your eyes. You are in a boat, in the dark, and the oar is in your hands. Pull.', [350, 900, 350, 900, 350, 900]),
        ('The wind is against you. You have been at this for hours, and the shore is no closer.', [500, 600, 500, 600, 500, 600, 500]),
        ('Pull. Your arms are shaking.', [90, 40, 90, 40, 300, 500, 90, 40, 90, 40, 300]),
        ('Somebody is out there, walking on the water. Take courage, He says. It is I. Do not be afraid.', [60, 1200, 60, 1200]),
        ('He climbs into the boat. And the wind stops.', [40]),
    ]),
    ('hammer', 'The nails', 'LUK 23:34', [
        ('Close your eyes. You are standing on a hill outside the city. You do not want to be here.', [30, 1200, 30]),
        ('A hammer.', [220, 1100, 220, 1100, 220]),
        ('And again. Nobody around you is talking.', [220, 1100, 220, 1100, 220]),
        ('Then you hear Him. Father, forgive them, for they do not know what they are doing.', []),
        ('The ground shakes. It is over.', [900, 200, 900, 200, 900]),
    ]),
    ('heart', 'A heart that starts again', 'MAT 28:6', [
        ('Close your eyes. Hold the phone against your chest. This is a heartbeat.', [70, 180, 50, 800, 70, 180, 50, 800, 70, 180, 50, 800]),
        ('It is Friday afternoon. It slows.', [70, 200, 50, 1300, 60, 220, 40, 1900, 50, 240, 30]),
        ('It stops.', []),
        ('All of Friday night. All of Saturday. Nothing.', []),
        ('Sunday, before the light.', [70, 180, 50, 900, 80, 180, 60, 800, 100, 180, 80, 700, 130, 170, 110, 700, 160, 160, 140]),
    ]),
    ('storm', 'Asleep in the storm', 'MRK 4:39', [
        ('Close your eyes. You are lying in the bottom of a small boat. The water is rough.', [200, 300, 260, 300, 200, 300]),
        ('It gets worse. Waves are coming over the side.', [500, 120, 700, 150, 400, 100, 900]),
        ('Everyone is shouting. He is asleep on a cushion. Somebody shakes Him. Teacher, do You not care that we are perishing?', [120, 60, 120, 60, 120, 60, 600, 100, 800]),
        ('He gets up. He says, Silence. Be still.', []),
        ('Feel that. Nothing. It is perfectly calm.', []),
    ]),
]

# Follow the voice: who, their voice, what they say, the way to them in degrees,
# and true where the listener has to turn to face it
BARTIMAEUS = [
    ('Narrator', 'gravel', 'You are Bartimaeus. You are blind, and you beg beside the road out of Jericho. Close your eyes. All you have is what you hear.', 0, False),
    ('Someone', 'm2', 'Jesus of Nazareth is passing by.', -90, True),
    ('Narrator', 'gravel', 'You have heard about Him. You start to shout. Jesus, Son of David, have mercy on me!', 0, False),
    ('Someone', 'm4', 'Quiet, you. Be quiet.', 100, False),
    ('Narrator', 'gravel', 'You shout louder. And the whole crowd stops.', 0, False),
    ('Jesus', 'deep', 'Call him.', 140, True),
    ('Someone', 'm2', 'Take courage! Get up! He is calling for you.', 60, False),
    ('Narrator', 'gravel', 'You throw off your cloak and jump up. Turn until His voice is right in front of you.', 0, False),
    ('Jesus', 'deep', 'What do you want Me to do for you?', -130, True),
    ('Narrator', 'gravel', 'Tell Him. Rabboni, let me see again.', 0, False),
    ('Jesus', 'deep', 'Go. Your faith has healed you.', 0, False),
    ('Narrator', 'gravel', 'Open your eyes.', 0, False),
]

# Campfire: whose phone, the voice, the words (after Daniel 6)
CAMPFIRE = [
    ('Narrator', 'gravel', 'Daniel was an old man in a far country, and he was good at his work. The king meant to set him over the whole kingdom.'),
    ('Officials', 'm4', 'We will find nothing against this Daniel. Unless it has to do with the law of his God.'),
    ('Narrator', 'gravel', 'So they went to the king together.'),
    ('Officials', 'm4', 'O King Darius, may you live forever! Sign a law. For thirty days nobody may pray to any god or man but you. Whoever does goes to the lions.'),
    ('King', 'a1', 'Let it be written.'),
    ('Narrator', 'gravel', 'Daniel heard about it. He went home, where the windows opened toward Jerusalem. Three times a day he got down on his knees and gave thanks, as he had always done.'),
    ('Officials', 'm4', 'Daniel ignores you, O king. He still prays three times a day.'),
    ('Narrator', 'gravel', 'The king worked until sundown to save him, and could not. So they brought Daniel, and threw him in.'),
    ('King', 'a1', 'May your God, whom you serve continually, deliver you!'),
    ('Narrator', 'gravel', 'They rolled a stone over it. The king went home. He did not eat, and he did not sleep. At the first light he ran to the den.'),
    ('King', 'a1', 'Daniel, servant of the living God! Has your God been able to deliver you from the lions?'),
    ('Narrator', 'gravel', 'It was quiet. And then a voice came up out of the dark.'),
    ('Daniel', 'm2', 'O king, may you live forever! My God sent His angel and shut the mouths of the lions. They have not hurt me.'),
    ('Narrator', 'gravel', 'They lifted him out. There was not a scratch on him, because he had trusted in his God.'),
]

# Ten short clips to post (tool/clips): key, who says it, picture, then what is
# said and shown, one line at a time, and where it leads
CLIPS = [
    ('ink', 'gravel', 52, ['You want a verse on your arm, in Hebrew.', 'Copied wrong, it comes out backwards. And it stays that way.', 'Type the verse. See what it says. Print the stencil.', 'It is free.'], 'wear/ink'),
    ('jericho', 'gravel', 20, ['Name the thing you want to see fall.', 'Then walk around it. Once a day, for six days.', 'On the seventh day, seven times.', 'And then you shout.'], 'life/jericho'),
    ('mirror', 'roots', 75, ['Look up. Look at your own eyes.', 'This is the face God sees right now.', 'You are not what they called you.', 'Go hold up the mirror.'], 'life/mirror'),
    ('ride', 'gravel', 64, ['It is pulling at you right now.', 'Give me ten minutes. That is all.', 'It climbs, it breaks, and it goes out.', 'I will stay the whole way.'], 'sober/ride'),
    ('finished', 'gravel', 88, ['The last thing Jesus said was one word.', 'Tetelestai.', 'It means finished. Paid. Nothing left to do.', 'So quit trying to pay it again.'], 'read'),
    ('plans', 'roots', 46, ['You know this one. Plans to prosper you.', 'It was written to people who had lost everything.', 'And the verse before it says, wait seventy years.', 'Read what stands around it.'], 'daily/around'),
    ('home', 'gravel', 59, ['First day out. Everybody has an opinion.', 'You need a bed, a phone, and one safe person.', 'One small step a day, for thirty days.', 'You are not doing this alone.'], 'giveout/homeagain'),
    ('radio', 'gravel', 63, ['No ads. No yelling. No one selling you anything.', 'The whole Bible, read aloud, day and night.', 'And rough road gospel for the ones who came the hard way.', 'Turn it on and ride.'], 'radio'),
    ('sleep', 'roots', 91, ['It is two in the morning, and you are still up.', 'Put the phone face down.', 'I will read to you until you are asleep.', 'He gives His beloved sleep.'], 'listen/sleep'),
    ('books', 'gravel', 36, ['Two hundred and thirty two books.', 'The Bible, and the books most people never get to read.', 'No account. No ads. No price.', 'Come and see.'], 'library'),
]

# Just sit with me: no advice, and no promises. The first three once, the rest round and round.
SIT = [
    'Pull up a seat. You do not have to say a thing.',
    'I am not going to tell you what to do tonight.',
    'I am here. That is all this is.',
    'Listen to that wood pop.',
    'You can put it down for a minute. Whatever it is you are carrying.',
    'Still here.',
    'It is all right if it hurts. It is all right if you feel nothing.',
    'There is no hurry. The fire has plenty left.',
    'You are not too much for this fire.',
    'If you want a real voice, there is a button right there. I will not mind.',
    'Long night. You are still in it. So am I.',
    'He sat by a fire too, on a beach, and cooked breakfast for a man who had let Him down.',
]
