"""The hymns the finder suggests: their tunes, words and chapters. Every tune
and every word here is old enough to belong to everyone. make_sounds.py plays
the tunes and build_listen.py writes the words. See notes/SOUND.md.

A tune is a list of lines; a note is the step of the scale (a comma an octave
down, an apostrophe an octave up, # or b beside it), a colon, and its beats (1
if left out). Lines that a tune repeats are written once and named twice.
"""

# name: (keynote as a MIDI number, minor or not, beats a minute, beats in the
# first bar before its first strong beat, beats in a bar, lines)
TUNES = {}


def tune(name, key, minor, bpm, pickup, bar, *lines):
    TUNES[name] = (key, minor, bpm, pickup, bar, lines)


tune('new-britain', 67, False, 88, 1, 3,
     '5, 1:2 3:.5 1:.5 3:2 2 1:2 6, 5,:2', '5, 1:2 3:.5 1:.5 3:2 2 5:5',
     '3 5:2 3:.5 1:.5 3:2 2 1:2 6, 5,:2', '5, 1:2 3:.5 1:.5 3:2 2 1:5')
tune('old-hundredth', 67, False, 84, 0, 4,
     '1:2 1 7, 6, 5, 1 2 3:2', '3:2 3 3 2 1 4 3 2:2', '1:2 2 3 2 1 6, 7, 1:2', '5:2 3 1 2 4 3 2 1:4')
tune('nicaea', 62, False, 96, 0, 4,
     '1 1 3 3 5:2 5:2 6:1.5 6:.5 6 6 5:2 3:2', "5:1.5 5:.5 5 5 1':2 7 5 2 5 6:1.5 5:.5 5:4",
     '1 1 3 3 5:2 5:2 6:1.5 6:.5 6 6 5:2 5:2', "1':2 5 5 6:2 3:2 4 2 2:1.5 1:.5 1:4")
tune('antioch', 62, False, 84, 0, 2,
     "1' 7:.75 6:.25 5:1.5 4:.5 3 2 1:1.5", "5:.5 6:1.5 6:.5 7:1.5 7:.5 1':1.5",
     "1':.5 1':.5 7:.5 6:.5 5:.5 5:.75 4:.25 3:.5 1':.5 1':.5 7:.5 6:.5 5:.5 5:.75 4:.25 3:.5",
     '3:.5 3:.5 3:.5 3:.5 3:.25 4:.25 5:1.5 4:.25 3:.25 2:.5 2:.5 2:.5 2:.25 3:.25 4:1.5',
     "3:.25 2:.25 1:.5 1' 6:.5 5:.75 4:.25 3:.5 4:.5 3 2 1:2")
tune('adeste', 67, False, 100, 1, 4,
     '1 1:2 5, 1 2:2 5,:2 3 2 3 4 3:2 2', '1 1:2 7, 6, 7, 1 2 3 7,:2 6,:2 5,:4',
     '5:2 4 3 4:2 3:2 2 3 1 2 7,:1.5 6,:.5 5,', '1 1 7, 1 2 1:2 5, 3 3 2 3 4 3:2 2',
     '3 4 3 2 1 7,:2 1 4 3:2 2:1.5 1:.5 1:4')
tune('stille-nacht', 70 - 12, False, 60, 0, 3,
     '5:.75 6:.25 5:.5 3:1.5 5:.75 6:.25 5:.5 3:1.5', "2' 2':.5 7:1.5 1' 1':.5 5:1.5",
     "6 6:.5 1':.75 7:.25 6:.5 5:.75 6:.25 5:.5 3:1.5", "6 6:.5 1':.75 7:.25 6:.5 5:.75 6:.25 5:.5 3:1.5",
     "2' 2':.5 4':.75 2':.25 7:.5 1':1.5 3':1.5", "1':.5 5:.5 3:.5 5:.75 4:.25 2:.5 1:3")
tune('veni-emmanuel', 64, True, 100, 1, 4,
     '1 3 5 5 5 4 6 5 4 3:3', '4 5 3 1 3 4 2 1 7, 1:3', '4 4 1 1 2 3:2 2 1 7,:3', '3 4 5 5 5 4 6 5 4 3:3',
     '7 7:3 5 5:3', '5 4 6 5 4 3:3', '4 5 3 1 3 4 2 1 7, 1:3')
CONVERSE = '5:1.5 5:.5 6:.5 5:.5 3:.5 1:.5 1:2 6,:2 5,:1.5 1:.5 3:.5 1:.5 5:.5 3:.5 2:4', \
    '5:1.5 5:.5 6:.5 5:.5 3:.5 1:.5 1:2 6,:2 5,:1.5 1:.5 3:.5 2:.5 1:.5 7,:.5 1:4'
tune('converse', 65, False, 80, 0, 4, *CONVERSE,
     '2:1.5 1#:.5 2:.5 3:.5 4:.5 2:.5 3:2 5:2 6:1.5 6:.5 5:.5 3:.5 4:.5 3:.5 2:4', CONVERSE[1])
tune('bethany', 67, False, 116, 0, 6,
     '3:3 2:2 1 1:2 6, 6,:3 5,:3 1:2 3 2:6', '3:3 2:2 1 1:2 6, 6,:3 5,:2 1 7,:2 2 1:6',
     '5:3 6:2 5 5:2 3 5:3 5:3 6:2 5 5:2 3 2:3', '3:3 2:2 1 1:2 6, 6,:3 5,:2 1 7,:2 2 1:6')
tune('china', 60, False, 96, 0, 4,
     "5 3 3 2 3 5 5:2 6 6 1' 6 6 5 5:2", '5 3 3 2 3 5 5:2 6 6 5 1 3 2 1:2',
     "5:2 3 5 6 1':3 5:2 3 1 3 2:3", "5:2 3 5 6 1':2 6 5 1 3 2 1:4")
tune('eventide', 63, False, 76, 0, 4,
     '3:2 3 2 1:2 5:2 6 5 5 4 3:4', '3:2 4 5 6:2 5:2 4 2 3 4# 5:4',
     '3:2 3 2 1:2 5:2 5 4 4 3 2:4', '2:2 3 4 3 2 1 4 3:2 2:2 1:4')
ODE = '3 3 4 5 5 4 3 2 1 1 2 3 3:1.5 2:.5 2:2', '3 3 4 5 5 4 3 2 1 1 2 3 2:1.5 1:.5 1:2'
tune('ode-to-joy', 67, False, 108, 0, 4, *ODE, '2 2 3 1 2 3:.5 4:.5 3 1 2 3:.5 4:.5 3 2 1 2 5,:2', ODE[1])
SLEEVES = '7:3 7:1.5 6#:.5 5 4:2 2 7,:1.5 1:.5 2'
tune('greensleeves', 64, True, 116, 1, 3,
     '1 3:2 4 5:1.5 6#:.5 5 4:2 2 7,:1.5 1:.5 2', '3:2 1 1:1.5 7#,:.5 1 2:2 7#, 5,:2',
     '1 3:2 4 5:1.5 6#:.5 5 4:2 2 7,:1.5 1:.5 2', '3:1.5 2:.5 1 7#,:1.5 6#,:.5 7#, 1:3 1:3',
     SLEEVES, '3:2 1 1:1.5 7#,:.5 1 2:2 7#, 5,:3', SLEEVES, '3:1.5 2:.5 1 7#,:1.5 6#,:.5 7#, 1:6')
tune('mendelssohn', 67, False, 112, 0, 4,
     '5, 1 1:1.5 7,:.5 1 3 3 2 5 5 5:1.5 4:.5 3 2 3:2', '5, 1 1:1.5 7,:.5 1 3 3 2 5 2 2:1.5 7,:.5 7, 6, 5,:2',
     '5 5 5 1 4 3 3 2 5 5 5 1 4 3 3 2', '6 6 6 5 4 3 4:2 2 3:.5 4:.5 5:1.5 1:.5 1 2 3:2',
     '6:1.5 6:.5 6 5 4 3 4:2 2 3:.5 4:.5 5:1.5 1:.5 1 2 1:2')
FESTE = "1' 1' 1' 5:.5 6:.5 7 1':.5 7:.5 6 5", "1' 7 6 5 6:.5 5:.5 4:.5 3:.5 2 1"
tune('ein-feste-burg', 62, False, 84, 1, 4, *FESTE, *FESTE,
     '1 5 6 5 4# 5:2', "1 5 6 7 1'", "7 1' 7 6:2 3", '6 6 5 6:.5 5:.5 4 3', FESTE[1])
tune('passion-chorale', 62, True, 76, 1, 4,
     '5 8 7 6 5 4:2 5', "9 10 10 9:.5 8:.5 9 8:3", '5 8 7 6 5 4:2 5', "9 10 10 9:.5 8:.5 9 8:3",
     "10 9:.5 8:.5 7 8 9 10:2 10", '7 8 7 6:.5 5:.5 6 5:3', "10 9:.5 10:.5 11 10 9 8:2 9", '5 6 5 4 7 5:3')
DANKET = "5 5 5 6 6 5:3", '3 4 3 2 3:.75 4:.25 2:2 1:1'
tune('nun-danket', 65, False, 92, 1, 4, *DANKET, *DANKET,
     '2 2 2 3 3 2:3', '2 3:.5 4#:.5 5 5 4# 5:3', "5 6 5 4 3 4:3", '3 2 3:.75 4:.25 2:1.5 1:.5 1:3')

NAMES = {
    'new-britain': 'New Britain', 'old-hundredth': 'Old Hundredth', 'nicaea': 'Nicaea', 'antioch': 'Antioch',
    'adeste': 'Adeste Fideles', 'stille-nacht': 'Stille Nacht', 'veni-emmanuel': 'Veni Emmanuel', 'converse': 'Converse',
    'bethany': 'Bethany', 'china': 'China', 'eventide': 'Eventide', 'ode-to-joy': 'Ode to Joy', 'greensleeves': 'Greensleeves',
    'mendelssohn': 'Mendelssohn', 'ein-feste-burg': 'Ein feste Burg', 'passion-chorale': 'Passion Chorale', 'nun-danket': 'Nun danket',
}

# title, who wrote the words and when, tune, the chapters it belongs beside, words.
HYMNS = [
    ('Amazing Grace', 'John Newton, 1779', 'new-britain', 'EPH 2, 1CH 17, LUK 15, JHN 9, ROM 5, 1TI 1, TIT 2-3, PSA 116, 2CO 12, ACT 9', """
Amazing grace! how sweet the sound,
That saved a wretch like me!
I once was lost, but now am found,
Was blind, but now I see.

’Twas grace that taught my heart to fear,
And grace my fears relieved;
How precious did that grace appear
The hour I first believed!

Through many dangers, toils and snares,
I have already come;
’Tis grace hath brought me safe thus far,
And grace will lead me home."""),
    ('O God, Our Help in Ages Past', 'Isaac Watts, 1719', 'new-britain', 'PSA 90, GEN 5, ECC 3, ISA 40, HEB 1, DEU 33, 2PE 3, PSA 102, JOB 14, ISA 46', """
O God, our help in ages past,
Our hope for years to come,
Our shelter from the stormy blast,
And our eternal home.

Before the hills in order stood,
Or earth received her frame,
From everlasting Thou art God,
To endless years the same.

A thousand ages in Thy sight
Are like an evening gone;
Short as the watch that ends the night
Before the rising sun."""),
    ('There Is a Fountain', 'William Cowper, 1772', 'new-britain', 'ZEC 13, LEV 16-17, HEB 9-10, 1PE 1, REV 7, LUK 23, EXO 12, 1JN 1, ISA 53, EZK 36', """
There is a fountain filled with blood
Drawn from Immanuel’s veins;
And sinners, plunged beneath that flood,
Lose all their guilty stains.

The dying thief rejoiced to see
That fountain in his day;
And there have I, though vile as he,
Washed all my sins away."""),
    ('O for a Thousand Tongues to Sing', 'Charles Wesley, 1739', 'new-britain', 'ACT 2-4, ISA 35, LUK 4, MRK 7, PSA 71, PSA 145, REV 5, MAT 11, ROM 6, ACT 16', """
O for a thousand tongues to sing
My great Redeemer’s praise,
The glories of my God and King,
The triumphs of His grace!

He breaks the power of canceled sin,
He sets the prisoner free;
His blood can make the foulest clean,
His blood availed for me."""),
    ('All People That on Earth Do Dwell', 'William Kethe, 1561', 'old-hundredth', 'PSA 100, PSA 95-99, PSA 117, PSA 134-135, EZR 3, DEU 32, NEH 8, 1CH 16', """
All people that on earth do dwell,
Sing to the Lord with cheerful voice;
Him serve with fear, His praise forth tell,
Come ye before Him and rejoice.

For why? the Lord our God is good;
His mercy is for ever sure;
His truth at all times firmly stood,
And shall from age to age endure."""),
    ('Praise God, from Whom All Blessings Flow', 'Thomas Ken, 1674', 'old-hundredth', 'PSA 148-150, EPH 1, JAS 1, ROM 11, PSA 103, NUM 6, DEU 28, JUD 1, 1TH 5', """
Praise God, from whom all blessings flow;
Praise Him, all creatures here below;
Praise Him above, ye heavenly host;
Praise Father, Son, and Holy Ghost."""),
    ('Jesus Shall Reign', 'Isaac Watts, 1719', 'old-hundredth', 'PSA 72, PSA 2, PSA 67, ISA 2, ISA 11, ISA 60, DAN 7, MAT 28, PHP 2, REV 11, ZEC 9, 1CO 15, MIC 4, 2SA 7', """
Jesus shall reign where’er the sun
Does his successive journeys run;
His kingdom stretch from shore to shore,
Till moons shall wax and wane no more.

People and realms of every tongue
Dwell on His love with sweetest song;
And infant voices shall proclaim
Their early blessings on His name."""),
    ('When I Survey the Wondrous Cross', 'Isaac Watts, 1707', 'old-hundredth', 'GAL 6, JHN 19, MRK 15, PHP 3, 1CO 1-2, GAL 2, ROM 12, COL 1', """
When I survey the wondrous cross
On which the Prince of glory died,
My richest gain I count but loss,
And pour contempt on all my pride.

Were the whole realm of nature mine,
That were a present far too small;
Love so amazing, so divine,
Demands my soul, my life, my all."""),
    ('Holy, Holy, Holy', 'Reginald Heber, 1826', 'nicaea', 'ISA 6, REV 4, EXO 3, EXO 34, EXO 40, 1KI 8, PSA 99, LEV 19, EZK 1, EZK 10, REV 15, 1SA 2, HAB 2, MAT 3, LEV 11, 2CH 7', """
Holy, holy, holy! Lord God Almighty!
Early in the morning our song shall rise to Thee;
Holy, holy, holy! merciful and mighty!
God in three Persons, blessed Trinity!

Holy, holy, holy! though the darkness hide Thee,
Though the eye of sinful man Thy glory may not see,
Only Thou art holy; there is none beside Thee,
Perfect in power, in love, and purity."""),
    ('Joy to the World', 'Isaac Watts, 1719', 'antioch', 'PSA 98, PSA 96, LUK 2, GEN 3, ISA 9, REV 22, ROM 8, ISA 55, ISA 65, ZEP 3, PSA 47', """
Joy to the world! the Lord is come;
Let earth receive her King;
Let every heart prepare Him room,
And heaven and nature sing.

No more let sins and sorrows grow,
Nor thorns infest the ground;
He comes to make His blessings flow
Far as the curse is found."""),
    ('O Come, All Ye Faithful', 'John Francis Wade, about 1743, put into English by Frederick Oakeley, 1841', 'adeste', 'LUK 2, JHN 1, MAT 2, HEB 1', """
O come, all ye faithful, joyful and triumphant,
O come ye, O come ye to Bethlehem;
Come and behold Him, born the King of angels;
O come, let us adore Him,
O come, let us adore Him,
O come, let us adore Him, Christ the Lord."""),
    ('Silent Night', 'Joseph Mohr, 1818, put into English by John Freeman Young, 1859', 'stille-nacht', 'LUK 2, MAT 1, ISA 9, GAL 4', """
Silent night, holy night,
All is calm, all is bright
Round yon virgin mother and child!
Holy infant, so tender and mild,
Sleep in heavenly peace,
Sleep in heavenly peace."""),
    ('O Come, O Come, Emmanuel', 'Latin, put into English by John Mason Neale, 1851', 'veni-emmanuel', 'ISA 7, MAT 1, ISA 11, ISA 64, PSA 137, MIC 5, LAM 1-5, JER 23, JER 30-31, PSA 80, DAN 9, EZK 37, MAL 3-4, 2KI 25, ISA 59', """
O come, O come, Emmanuel,
And ransom captive Israel,
That mourns in lonely exile here
Until the Son of God appear.
Rejoice! Rejoice! Emmanuel
Shall come to thee, O Israel."""),
    ('What a Friend We Have in Jesus', 'Joseph Scriven, 1855', 'converse', 'JHN 15, PHP 4, 1PE 5, MAT 6-7, LUK 11, LUK 18, HEB 4, PSA 55, JAS 5, 1SA 1, MAT 11, PSA 142, 1TI 2, 1SA 18, PRO 18', """
What a friend we have in Jesus,
All our sins and griefs to bear!
What a privilege to carry
Everything to God in prayer!
O what peace we often forfeit,
O what needless pain we bear,
All because we do not carry
Everything to God in prayer!"""),
    ('Nearer, My God, to Thee', 'Sarah Flower Adams, 1841', 'bethany', 'GEN 28, GEN 32, PSA 73, JAS 4, PSA 42, PSA 63, JHN 12, HEB 10, PSA 145, GEN 35, HOS 6', """
Nearer, my God, to Thee, nearer to Thee!
E’en though it be a cross that raiseth me,
Still all my song shall be,
Nearer, my God, to Thee,
Nearer, my God, to Thee, nearer to Thee!

Though like the wanderer, the sun gone down,
Darkness be over me, my rest a stone;
Yet in my dreams I’d be
Nearer, my God, to Thee,
Nearer, my God, to Thee, nearer to Thee!"""),
    ('Jesus Loves Me', 'Anna Bartlett Warner, 1860', 'china', 'MRK 10, MAT 18-19, 1JN 3-4, JHN 10, JHN 3, MRK 9, ISA 43, SNG 1-8, 2TI 3, LUK 18, JHN 13', """
Jesus loves me! this I know,
For the Bible tells me so;
Little ones to Him belong;
They are weak, but He is strong.

Yes, Jesus loves me!
Yes, Jesus loves me!
Yes, Jesus loves me!
The Bible tells me so."""),
    ('Abide with Me', 'Henry Francis Lyte, 1847', 'eventide', 'LUK 24, PSA 4, PSA 23, PSA 71, PSA 139, 1CO 15, 2TI 4, JOB 3, PSA 88, JHN 14, RUT 1, 2CO 4-5, PSA 130, MAL 3, PSA 13', """
Abide with me; fast falls the eventide;
The darkness deepens; Lord, with me abide!
When other helpers fail, and comforts flee,
Help of the helpless, O abide with me.

Swift to its close ebbs out life’s little day;
Earth’s joys grow dim, its glories pass away;
Change and decay in all around I see;
O Thou who changest not, abide with me."""),
    ('Joyful, Joyful, We Adore Thee', 'Henry van Dyke, 1907', 'ode-to-joy', 'GEN 1-2, JOB 38-41, PSA 8, PSA 19, PSA 33, PSA 65, PSA 104, NEH 9, PSA 16, HAB 3, 1TH 5, PSA 66, PRO 8, 1JN 1', """
Joyful, joyful, we adore Thee,
God of glory, Lord of love;
Hearts unfold like flowers before Thee,
Opening to the sun above.
Melt the clouds of sin and sadness,
Drive the dark of doubt away;
Giver of immortal gladness,
Fill us with the light of day!"""),
    ('What Child Is This?', 'William Chatterton Dix, 1865', 'greensleeves', 'MAT 2, LUK 2, ISA 9, LUK 1, MIC 5', """
What child is this, who, laid to rest,
On Mary’s lap is sleeping?
Whom angels greet with anthems sweet,
While shepherds watch are keeping?
This, this is Christ the King,
Whom shepherds guard and angels sing:
Haste, haste to bring Him laud,
The Babe, the Son of Mary!"""),
    ('Hark! The Herald Angels Sing', 'Charles Wesley, 1739, with others', 'mendelssohn', 'LUK 2, 2CO 5, MAL 4, JHN 1, PHP 2, ROM 5, COL 1, HAG 2', """
Hark! the herald angels sing,
“Glory to the newborn King;
Peace on earth, and mercy mild,
God and sinners reconciled!”
Joyful, all ye nations, rise,
Join the triumph of the skies;
With the angelic host proclaim,
“Christ is born in Bethlehem!”
Hark! the herald angels sing,
“Glory to the newborn King!”"""),
    ('A Mighty Fortress Is Our God', 'Martin Luther, 1529, put into English by Frederic Hedge, 1853', 'ein-feste-burg', 'PSA 46, PSA 18, EPH 6, 2SA 22, PSA 91, 1SA 17, ROM 8, 2CH 20, 2KI 19, EXO 14-15, JOS 1, JOS 6, NEH 4, REV 12, REV 19, PSA 144, DAN 3, DAN 6, DEU 31, JDG 7, PSA 27, 2TH 2, 1JN 5, NAM 1, PSA 62, ISA 37, 2KI 6, EST 4, JER 1', """
A mighty fortress is our God,
A bulwark never failing;
Our helper He, amid the flood
Of mortal ills prevailing:
For still our ancient foe
Doth seek to work us woe;
His craft and power are great,
And, armed with cruel hate,
On earth is not his equal."""),
    ('O Sacred Head, Now Wounded', 'Paul Gerhardt, 1656, put into English by James Waddell Alexander, 1830', 'passion-chorale', 'MAT 26-27, MRK 14-15, LUK 22-23, JHN 18-19, ISA 53, PSA 22, 1PE 2, HEB 12, PSA 69, ZEC 12, ISA 50', """
O sacred Head, now wounded,
With grief and shame weighed down,
Now scornfully surrounded
With thorns, Thine only crown;
O sacred Head, what glory,
What bliss till now was Thine!
Yet, though despised and gory,
I joy to call Thee mine."""),
    ('The Church’s One Foundation', 'Samuel John Stone, 1866', 'passion-chorale', '1CO 3, EPH 4-5, MAT 16, ACT 20, 1CO 12, REV 21, 1TI 3, EPH 2, 2TI 2, 1CO 10-11, REV 2-3, 1PE 2, ISA 28, ACT 15, PSA 133', """
The church’s one foundation
Is Jesus Christ her Lord;
She is His new creation
By water and the word:
From heaven He came and sought her
To be His holy bride;
With His own blood He bought her,
And for her life He died."""),
    ('Now Thank We All Our God', 'Martin Rinkart, 1636, put into English by Catherine Winkworth, 1856', 'nun-danket', 'PSA 136, PSA 107, PSA 118, COL 3, 1CH 29, DEU 8, 2CO 9, LUK 17, PSA 105, PSA 92, PSA 124, EZR 6, JOS 24, 1TH 1, PHP 1, 2TH 1, LEV 23, 1KI 8, JON 2, NEH 12, PHM 1', """
Now thank we all our God
With heart and hands and voices,
Who wondrous things hath done,
In whom His world rejoices;
Who, from our mothers’ arms,
Hath blessed us on our way
With countless gifts of love,
And still is ours today."""),
]

# For a chapter that no hymn names: titles that suit its book, taken in turn.
LAW = ['O God, Our Help in Ages Past', 'All People That on Earth Do Dwell', 'Holy, Holy, Holy', 'Now Thank We All Our God']
KINGS = ['A Mighty Fortress Is Our God', 'O God, Our Help in Ages Past', 'Jesus Shall Reign']
SONGS = ['All People That on Earth Do Dwell', 'Joyful, Joyful, We Adore Thee', 'What a Friend We Have in Jesus', 'Abide with Me', 'O God, Our Help in Ages Past']
PROPHETS = ['O Come, O Come, Emmanuel', 'A Mighty Fortress Is Our God', 'Jesus Shall Reign', 'Holy, Holy, Holy']
GOSPELS = ['What a Friend We Have in Jesus', 'O for a Thousand Tongues to Sing', 'Jesus Loves Me', 'Amazing Grace']
LETTERS = ['The Church’s One Foundation', 'Amazing Grace', 'There Is a Fountain', 'When I Survey the Wondrous Cross', 'O for a Thousand Tongues to Sing']
OTHERWISE = [
    ('GEN EXO LEV NUM DEU', LAW),
    ('JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST', KINGS),
    ('JOB PSA PRO ECC SNG', SONGS),
    ('ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL', PROPHETS),
    ('MAT MRK LUK JHN', GOSPELS),
    ('ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD', LETTERS),
    ('REV', ['Holy, Holy, Holy', 'Jesus Shall Reign', 'The Church’s One Foundation', 'All People That on Earth Do Dwell']),
]


def slug(title):
    import re
    return re.sub(r'[^a-z]+', '-', title.lower().replace('’', '')).strip('-')


def chapters(on):
    """'PSA 95-99, LUK 2' as {'PSA': [95, ...], 'LUK': [2]}."""
    out = {}
    for piece in on.split(', '):
        code, n = piece.split(' ')
        a, _, b = n.partition('-')
        out.setdefault(code, []).extend(range(int(a), int(b or a) + 1))
    return out


def notes(line, key, minor):
    """A line's notes as (MIDI number, beats)."""
    import re
    scale = [0, 2, 3, 5, 7, 8, 10] if minor else [0, 2, 4, 5, 7, 9, 11]
    out = []
    for word in line.split():
        step, sign, octave, beats = re.fullmatch(r"(\d+)([#b]?)([,']?)(?::([\d.]+))?", word).groups()
        i = int(step) - 1
        out.append((key + scale[i % 7] + 12 * (i // 7) + {'#': 1, 'b': -1, '': 0}[sign] + {',': -12, "'": 12, '': 0}[octave], float(beats or 1)))
    return out


if __name__ == '__main__':
    # Every line should fill whole bars, counted from the first pickup.
    for name, (key, minor, bpm, pickup, bar, lines) in TUNES.items():
        sums = [sum(b for _, b in notes(line, key, minor)) for line in lines]
        print(name, sums, 'total', sum(sums), 'spare', (sum(sums) - pickup) % bar, f'{sum(sums) * 60 / bpm:.0f}s')
