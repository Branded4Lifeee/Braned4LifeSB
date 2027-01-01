/// The rooms, for Explore. The website has the same list in
/// web/src/rooms/list.ts; test/rooms_test.dart checks that they match.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';

typedef RoomCard = ({String key, String title, String under, IconData icon});

RoomCard _room(String key, String title, String under, IconData icon) =>
    (key: key, title: title, under: under, icon: icon);

/// Each wing's rooms, under the headings they have there.
final roomWings = <String, List<(String?, List<RoomCard>)>>{
  'daily': [
    (msg('Today'), [
      _room('begin', msg('Start my day'), msg('Five, ten or twenty minutes that play by themselves'), Icons.play_circle_outline),
      _room('deed', msg('Do one thing'), msg('One small thing from today’s chapter'), Icons.task_alt),
      _room('onwatch', msg('On your watch'), msg('A verse, a call to prayer and the Rider down button'), Icons.watch),
    ]),
    (msg('Make it stay'), [
      _room('house', msg('Memory house'), msg('Leave verses in the rooms of your own home'), Icons.home_outlined),
      _room('teach', msg('Teach it back'), msg('Explain a passage aloud, and see what you caught'), Icons.record_voice_over_outlined),
    ]),
    (msg('Read it right'), [
      _room('around', msg('Read around it'), msg('A hundred famous verses, with what stands around them'), Icons.wrap_text),
      _room('check', msg('Check this teaching'), msg('Is that post really in the Bible?'), Icons.fact_check_outlined),
    ]),
    (msg('Let Siege help'), [
      _room('leadit', msg('Siege for leaders'), msg('A study for your group, ready in minutes'), Icons.groups),
      _room('visitprep', msg('Before you visit'), msg('What to say in a hospital, a jail, a home in grief'), Icons.volunteer_activism),
      _room('mynotes', msg('Siege reads your notes'), msg('What you keep coming back to, if you say so'), Icons.edit_note),
      _room('asksermon', msg('Ask about a sermon'), msg('Answers from a sermon you recorded'), Icons.record_voice_over),
      _room('hardnight', msg('Hard questions night'), msg('One tough question, each side heard'), Icons.forum),
      _room('seepicture', msg('Point at a picture'), msg('The story in a church window or a painting'), Icons.photo_camera),
      _room('seething', msg('Point at anything'), msg('A hammer, bread, a tire iron: where is it in the Bible?'), Icons.center_focus_strong),
      _room('writefor', msg('Help me write it'), msg('A letter when you do not know how to begin'), Icons.edit),
      _room('voicemsg', msg('Say it in a voice message'), msg('Siege reads your words into a recording'), Icons.mic),
      _room('handout', msg('Siege makes the handout'), msg('Any passage or answer as one printed page'), Icons.print),
    ]),
  ],
  'sight': [
    (msg('To watch'), [
      _room('whothen', msg('Who then is this?'), msg('The life of Jesus as an anime film, in Japanese and English'), Icons.play_circle_outline),
      _room('films', msg('Word films'), msg('Ten passages as moving words, with sound'), Icons.movie_outlined),
    ]),
    (msg('To hear'), [
      _room('scenes', msg('Stand inside it'), msg('Ten scenes in 3D sound, for headphones'), Icons.headphones_outlined),
      _room('psalms', msg('Psalms over music'), msg('Ten psalms, spoken over harp and strings'), Icons.music_note_outlined),
    ]),
    (msg('To look at'), [
      _room('paintings', msg('Walk the painting'), msg('66 paintings, one detail at a time'), Icons.palette_outlined),
      _room('then', msg('Then and now'), msg('86 old photographs of the places, and the map beneath them'), Icons.photo_camera_outlined),
    ]),
  ],
  'make': [
    (msg('To work it out'), [
      _room('wall', msg('Study wall'), msg('Pin verses, names and pictures, and tie them with thread'), Icons.push_pin_outlined),
    ]),
    (msg('To hold in your hand'), [
      _room('print', msg('Print a Bible book'), msg('With your highlights and notes in the margin'), Icons.print_outlined),
      _room('tap', msg('Tap cards'), msg('A card or a sticker that opens a verse'), Icons.nfc),
    ]),
  ],
  'world': [
    (msg('On the map'), [
      _room('stand', msg('Stand here'), msg('Choose a place and see all that happened there'), Icons.location_on_outlined),
      _room('week', msg('Holy Week, hour by hour'), msg('Live, as it happens in the week before Easter'), Icons.hourglass_bottom),
      _room('ark', msg('Follow the ark'), msg('From Sinai to the temple, stop by stop'), Icons.inventory_2_outlined),
      _room('road', msg('The road of a letter'), msg('Romans, from Corinth to Rome'), Icons.mail_outline),
      _room('kings', msg('Kings scoreboard'), msg('Every king, his years and his verdict'), Icons.emoji_events_outlined),
      _room('temples', msg('The temple through time'), msg('Four floor plans, one on top of the other'), Icons.account_balance_outlined),
      _room('found', msg('Found in the ground'), msg('Discoveries that touch the Bible'), Icons.terrain_outlined),
      _room('meanwhile', msg('Meanwhile, elsewhere'), msg('What the rest of the world was doing'), Icons.public),
    ]),
    (msg('Their daily life'), [
      _room('day', msg('A day in the life'), msg('Be a shepherd, a priest, a fisherman or a soldier'), Icons.accessibility_new),
      _room('kitchen', msg('Bible kitchen'), msg('Cook what they ate'), Icons.soup_kitchen_outlined),
      _room('seasons', msg('Weather and seasons'), msg('Rain, harvest and feasts, month by month'), Icons.wb_sunny_outlined),
      _room('sky', msg('The night sky'), msg('The stars the Bible names, in your sky tonight'), Icons.auto_awesome_outlined),
      _room('walk', msg('Walk it for real'), msg('Your steps take you along a Bible road'), Icons.directions_walk),
    ]),
    (msg('The big picture'), [
      _room('tide', msg('The tide of empires'), msg('Borders rising and falling across two thousand years'), Icons.waves),
      _room('battles', msg('Battle maps'), msg('Watch the armies move'), Icons.shield_outlined),
      _room('knew', msg('Who knew whom'), msg('A web of people, one tap at a time'), Icons.hub_outlined),
      _room('prophecy', msg('Prophecy lines'), msg('The promise, and where it lands'), Icons.timeline),
      _room('silent', msg('The 400 silent years'), msg('What happened between Malachi and Matthew'), Icons.auto_stories_outlined),
    ]),
    (msg('Lost books'), [
      _room('vault', msg('The vault of lost books'), msg('Each book as an artifact'), Icons.lock_outline),
      _room('descent', msg('Enoch, a guided descent'), msg('Down through the book that Jude quotes'), Icons.south),
    ]),
    (msg('Live the story'), [
      _room('manna', msg('Manna'), msg('A verse each morning, gone by noon'), Icons.grain),
      _room('thecall', msg('The call'), msg('Your phone rings, and Gravel reads you a verse'), Icons.ring_volume),
      _room('smallvoice', msg('The still small voice'), msg('A verse that shows only when the room is quiet'), Icons.hearing),
      _room('lifesize', msg('Life size'), msg('Walk the ark, and measure Goliath on a wall'), Icons.straighten),
      _room('realspeed', msg('At its real speed'), msg('A storm of 14 nights, a wall of 52 days'), Icons.sailing),
      _room('daybreak', msg('Until daybreak'), msg('Pray from sundown to sunrise, hour by hour'), Icons.wb_twilight),
      _room('nobible', msg('No Bible for a week'), msg('Write a chapter down from memory, together'), Icons.no_sim),
      _room('inhand', msg('In your hand'), msg('Feel the story with your eyes shut'), Icons.vibration),
      _room('livingfire', msg('The fire that never goes out'), msg('One flame for everyone; each chapter is a log'), Icons.local_fire_department),
      _room('followvoice', msg('Follow the voice'), msg('Black screen, headphones, and Jesus calling'), Icons.surround_sound),
      _room('campfire', msg('Campfire'), msg('Phones in a circle, each one a voice'), Icons.fireplace),
    ]),
  ],
  'life': [
    (msg('Day by day'), [
      _room('first', msg('New believer, 30 days'), msg('Where to begin, one small step a day'), Icons.spa_outlined),
      _room('freedom', msg('Freedom path'), msg('Day by day, and grace when you fall'), Icons.lock_open_outlined),
      _room('grief', msg('A year of grief'), msg('Gentle readings that know the hard dates'), Icons.favorite_border),
      _room('money', msg('Money and work'), msg('Fourteen days of plain wisdom'), Icons.work_outline),
      _room('marriage', msg('Marriage nights'), msg('One passage, one question, one prayer'), Icons.all_inclusive),
    ]),
    (msg('Prayer'), [
      _room('letters', msg('Letters to God'), msg('Write it, seal it, choose when it opens'), Icons.drafts_outlined),
      _room('answered', msg('Answered prayer sky'), msg('A star for every prayer that was answered'), Icons.star_border),
      _room('walkpray', msg('Prayer walk'), msg('What to pray for as you pass each place'), Icons.route_outlined),
      _room('fast', msg('Fasting guide'), msg('A plan, prayer times and when not to'), Icons.schedule),
      _room('jericho', msg('Jericho'), msg('Name what should fall, then walk around it for seven days'), Icons.fort_outlined),
    ]),
    (msg('Slow down'), [
      _room('swap', msg('Habit swap'), msg('A verse first, when you reach for that app'), Icons.swap_horiz),
      _room('sabbath', msg('Sabbath switch'), msg('The app goes quiet for a day'), Icons.bedtime_outlined),
      _room('hand', msg('Handwriting mode'), msg('Copy Scripture by hand, into a book of your own'), Icons.draw_outlined),
      _room('mirror', msg('The mirror'), msg('Your own face, and who God says you are'), Icons.face_outlined),
    ]),
  ],
  'home': [
    (msg('For the season'), [
      _room('doors', msg('Christmas and Easter doors'), msg('A scene behind each door, one a day'), Icons.door_front_door_outlined),
    ]),
    (msg('At home'), [
      _room('altar', msg('Family altar'), msg('Ten minutes together, with a part for every age'), Icons.local_fire_department_outlined),
      _room('tonight', msg('Grandma reads tonight'), msg('A relative records a story, wherever they live'), Icons.nights_stay_outlined),
      _room('voice', msg('My voice Bible'), msg('Record chapters for the people you love'), Icons.mic_none),
      _room('draw', msg('Draw the story'), msg('A child draws the scenes and gets a book'), Icons.brush_outlined),
    ]),
    (msg('For a group'), [
      _room('school', msg('Sunday school in a box'), msg('A lesson, craft and game from any story'), Icons.school_outlined),
      _room('youth', msg('Youth night kit'), msg('A whole evening, ready to go'), Icons.celebration_outlined),
      _room('kit', msg('Creator kit'), msg('Studies and series with your own name on them'), Icons.dashboard_customize_outlined),
    ]),
    (msg('To share'), [
      _room('street', msg('Street mode'), msg('The good news in a few swipes, in their language'), Icons.forum_outlined),
      _room('card', msg('Verse card for any site'), msg('A daily verse for a church or a blog'), Icons.code),
    ]),
  ],
  'sober': [
    (msg('Every day'), [
      _room('partner', msg('Partner check-in'), msg('One tap a day, to the one person you choose'), Icons.how_to_reg_outlined),
      _room('year', msg('The daily walk'), msg('A short reading for every day of the first year'), Icons.directions_walk),
      _room('miles', msg('Milestones'), msg('30, 60, 90 days, a year: a verse and a picture to share'), Icons.flag_outlined),
    ]),
    (msg('When it is hard'), [
      _room('ride', msg('Ride it out'), msg('Ten minutes with a craving, with a voice beside you'), Icons.waves),
      _room('slip', msg('The slip plan'), msg('What to do in the next 24 hours, written beforehand'), Icons.assignment_outlined),
      _room('strong', msg('A letter from you, sober'), msg('Record it on a strong day, hear it on a weak one'), Icons.mic_none),
      _room('calls', msg('Who to call'), msg('Three people in order, and who is up tonight'), Icons.phone_in_talk),
      _room('sit', msg('Just sit with me'), msg('A low fire, some company, no advice'), Icons.local_fire_department),
      _room('pulse', msg('Heartbeat psalm'), msg('A psalm that slows down with your heart'), Icons.favorite_border),
    ]),
    (msg('With other people'), [
      _room('meet', msg('Find a meeting'), msg('Celebrate Recovery, AA, NA and others, near you'), Icons.place_outlined),
      _room('log', msg('The meeting log'), msg('Dates and places, with a sheet to print and sign'), Icons.edit_calendar_outlined),
      _room('loved', msg('For the family'), msg('When someone you love is still using'), Icons.volunteer_activism_outlined),
      _room('chip', msg('Chip night'), msg('The voices of your people, on your milestone'), Icons.stars),
    ]),
    (msg('Before it comes'), [
      _room('hour', msg('The hard hour'), msg('A plan for the time it always comes'), Icons.hourglass_bottom),
      _room('payday', msg('Payday'), msg('What happens to the money, decided before it comes'), Icons.payments),
      _room('places', msg('Places to stay away from'), msg('The phone speaks up before you get there'), Icons.wrong_location_outlined),
      _room('clear', msg('Clean out day'), msg('The house, the truck and the phone, with a friend'), Icons.delete_sweep_outlined),
      _room('ninety', msg('Ninety in ninety'), msg('Ninety meetings in ninety days, a psalm for each'), Icons.event_available),
      _room('lie', msg('Answer the lie'), msg('Say Scripture back until the voice goes quiet'), Icons.record_voice_over),
    ]),
    (msg('A new story'), [
      _room('scar', msg('Every scar has a story'), msg('Touch where it is, and tell what God did'), Icons.healing),
      _room('stone', msg('A new name'), msg('Cross out what they called you, print what God calls you'), Icons.edit_note),
    ]),
  ],
  'heart': [
    (msg('On the road'), [
      _room('drills', msg('Road drills'), msg('The voice says half, you say the rest'), Icons.record_voice_over_outlined),
      _room('tracks', msg('Verse tracks'), msg('Verses in time over a beat, made to loop'), Icons.music_note_outlined),
      _room('helmet', msg('Ride mode'), msg('Four buttons big enough for gloves'), Icons.two_wheeler_outlined),
      _room('myvoice', msg('Your voice, on loop'), msg('Record a verse and play it in the car'), Icons.loop_outlined),
    ]),
    (msg('Make it yours'), [
      _room('twelve', msg('Twelve verses for the fight'), msg('Anger, fear, lust, pride: one verse a week'), Icons.shield_outlined),
      _room('chapter', msg('A whole chapter'), msg('A few lines at a time until it is all yours'), Icons.menu_book_outlined),
      _room('meaning', msg('Meaning first'), msg('Siege asks what each line means'), Icons.help_outline),
    ]),
    (msg('Until it stays'), [
      _room('slips', msg('Where you slip'), msg('Only the words you miss'), Icons.spellcheck_outlined),
      _room('fade', msg('The missing word'), msg('One more word gone each day'), Icons.visibility_off_outlined),
      _room('reciting', msg('Say it to a person'), msg('On a call, their phone shows them the words'), Icons.call_outlined),
    ]),
  ],
  'dads': [
    (msg('At bedtime'), [
      _room('shelf', msg('Dad’s shelf'), msg('Your stories in your voice, for any night'), Icons.auto_stories_outlined),
      _room('blessing', msg('The goodnight blessing'), msg('Twenty seconds in your voice, with their name'), Icons.nightlight_outlined),
      _room('away', msg('Dad’s away'), msg('Record thirty nights in one evening'), Icons.local_shipping_outlined),
      _room('homes', msg('Two homes, one story'), msg('The same story every night at both houses'), Icons.holiday_village_outlined),
    ]),
    (msg('In the day'), [
      _room('truck', msg('Talk in the truck'), msg('Five minutes of questions for the drive'), Icons.directions_car_outlined),
      _room('builds', msg('Saturday builds'), msg('Twenty things to make from wood and scraps'), Icons.handyman_outlined),
      _room('jar', msg('The question jar'), msg('They ask something hard, and you get help'), Icons.help_outline),
    ]),
    (msg('As they grow'), [
      _room('both', msg('Learn it together'), msg('One verse a week, and you say it to each other'), Icons.diversity_1_outlined),
      _room('firstbible', msg('First Bible day'), msg('A small ceremony, with words to read'), Icons.card_giftcard_outlined),
      _room('growing', msg('The growing-up book'), msg('What they said, prayed and drew, printed'), Icons.eco_outlined),
    ]),
  ],
  'easy': [
    (msg('No reading needed'), [
      _room('onebutton', msg('The one-button Bible'), msg('The whole screen is one button. Say what you want to hear'), Icons.radio_button_checked),
      _room('pictures', msg('The picture menu'), msg('Pictures that say their own names'), Icons.grid_view_outlined),
    ]),
    (msg('For someone you love'), [
      _room('setup', msg('Set it up for mom'), msg('Choose it on your phone, send it to theirs'), Icons.phonelink_setup_outlined),
      _room('booklets', msg('Giant print booklets'), msg('Psalms, John and prayers, ready to print'), Icons.format_size),
    ]),
    (msg('Easier words'), [
      _room('plain', msg('Plain words'), msg('A chapter in a few easy sentences, before you read it'), Icons.short_text),
    ]),
    (msg('Keep it safe'), [
      _room('gone', msg('Bring it back'), msg('Deleted by mistake? It waits here for 30 days'), Icons.restore),
      _room('lock', msg('Lock a room'), msg('A number or your fingerprint opens it'), Icons.lock_outline),
      _room('safe', msg('Locked backup'), msg('Private things, locked with your own code'), Icons.shield_outlined),
      _room('bells', msg('Reminders'), msg('Every reminder in one place, and quiet hours'), Icons.notifications_none),
      _room('offline', msg('Take it with me'), msg('Choose what works without a connection'), Icons.download_outlined),
    ]),
  ],
  'giveout': [
    (msg('To print and give'), [
      _room('prints', msg('Free posters and tracts'), msg('Print one at home and leave it somewhere'), Icons.print_outlined),
      _room('flyer', msg('A flyer in a minute'), msg('Type the event, get a poster, a post and a slide'), Icons.campaign_outlined),
      _room('streetcards', msg('Pocket cards'), msg('Ten to a sheet, in Spanish and five more languages'), Icons.badge_outlined),
      _room('shelter', msg('The shelter kit'), msg('A poster, verse sheets and prayer cards in one file'), Icons.night_shelter_outlined),
    ]),
    (msg('For the road'), [
      _room('bikes', msg('Bless the bikes'), msg('A full service for a blessing day'), Icons.two_wheeler_outlined),
      _room('captain', msg('The road captain’s sheet'), msg('Stops, fuel, riders and medical notes, with no signal'), Icons.assignment_outlined),
    ]),
    (msg('To begin'), [
      _room('startgroup', msg('Start a group'), msg('Four meetings written out, and a leader’s page'), Icons.groups_outlined),
      _room('homeagain', msg('First 30 days home'), msg('Out of prison or jail, one step a day'), Icons.door_front_door_outlined),
    ]),
    (msg('Coming home'), [
      _room('countdown', msg('Weeks to go'), msg('Before the day someone comes home'), Icons.event),
      _room('court', msg('Never miss a date'), msg('Court, check-ins and tests, with a word the day before'), Icons.event_available),
      _room('papers', msg('Papers'), msg('Birth certificate, ID and help, in plain words'), Icons.description),
      _room('job', msg('Ready for work'), msg('A resume, and an interview to practice'), Icons.work),
      _room('opendoors', msg('They say yes'), msg('Who hires people with a record, and where to stay'), Icons.door_front_door),
      _room('lift', msg('A ride there'), msg('Who needs a lift, and who has a seat'), Icons.directions_car),
      _room('firstpay', msg('First paycheck'), msg('Split it before it is gone'), Icons.payments),
      _room('mailkept', msg('Letters, kept'), msg('Photograph them before they are lost'), Icons.mark_email_read),
      _room('firstweek', msg('The first week home'), msg('What a church can have ready'), Icons.inventory_2),
      _room('bymail', msg('Siege by mail'), msg('A question on paper, an answer on paper'), Icons.forward_to_inbox),
      _room('porch', msg('The porch light'), msg('Left on for someone who is not home'), Icons.light),
      _room('jubilee', msg('Jubilee'), msg('Write what they owe you, and tear it up'), Icons.receipt_long),
    ]),
  ],
  'wear': [
    (msg('Make it yours'), [
      _room('shirt', msg('Your verse on a shirt'), msg('Pick any verse and see it on cloth'), Icons.checkroom_outlined),
      _room('stickers', msg('Stickers and patches'), msg('For a helmet, a toolbox or a jacket'), Icons.sell_outlined),
      _room('coin', msg('A coin you can hold'), msg('For a mark on the road, in paper or metal'), Icons.paid_outlined),
      _room('ink', msg('Before the ink'), msg('A verse tattoo in Hebrew or Greek, checked, with a stencil'), Icons.draw_outlined),
    ]),
    (msg('With others'), [
      _room('crew', msg('Sizes for a group'), msg('One link, everyone picks, one order'), Icons.playlist_add_outlined),
      _room('story', msg('The story in the collar'), msg('A small code that tells what a shirt means'), Icons.loyalty_outlined),
    ]),
  ],
  'parish': [
    (msg('This week'), [
      _room('weekstudy', msg('The week’s study'), msg('Sunday’s sermon, turned into an evening for a group'), Icons.quiz_outlined),
      _room('monday', msg('The Monday letter'), msg('For whoever was not there on Sunday'), Icons.mail_outline),
      _room('screens', msg('Sunday screens'), msg('Title, reading and song slides, ready to show'), Icons.slideshow_outlined),
    ]),
    (msg('People'), [
      _room('visitor', msg('The visitor card'), msg('A new person scans a code and says hello'), Icons.waving_hand_outlined),
      _room('serving', msg('Who’s serving'), msg('People put themselves down, and can swap'), Icons.event_available_outlined),
      _room('prayerdesk', msg('The prayer desk'), msg('Each request goes to one person who follows up'), Icons.volunteer_activism_outlined),
      _room('homebound', msg('The homebound list'), msg('Visits and calls, so nobody is forgotten'), Icons.elderly_outlined),
    ]),
    (msg('The big days'), [
      _room('services', msg('Weddings, funerals, baptisms'), msg('Whole orders of service, with readings to choose'), Icons.church_outlined),
    ]),
    (msg('Walk with someone'), [
      _room('mentor', msg('Twelve weeks'), msg('One hour a week with someone who walks beside you'), Icons.diversity_1),
      _room('beforementor', msg('Before you mentor'), msg('Four short lessons that protect you both'), Icons.verified_user),
      _room('fiveparts', msg('Your story in five parts'), msg('Write your testimony, then say it out loud'), Icons.history_edu),
      _room('baptism', msg('Baptism class'), msg('Six short lessons and a certificate'), Icons.water_drop),
    ]),
    (msg('Round a table'), [
      _room('breakfast', msg('Men’s breakfast'), msg('A talk, questions and a prayer for one morning'), Icons.free_breakfast),
      _room('womenstable', msg('Women’s table'), msg('A talk, questions and a prayer for one evening'), Icons.table_restaurant),
      _room('carry', msg('Carry someone'), msg('Four people, one corner each, thirty days'), Icons.volunteer_activism),
      _room('secretgood', msg('Secret good'), msg('Draw a name, do good all week, find out over breakfast'), Icons.redeem),
    ]),
    (msg('At a gathering'), [
      _room('rally', msg('Rally page'), msg('Hours, a map with no signal, and the talks'), Icons.flag),
      _room('bikeday', msg('Bike blessing'), msg('Riders pick a time, you get the list'), Icons.two_wheeler),
      _room('chords', msg('Chords for old hymns'), msg('Any key, a capo, and it scrolls by itself'), Icons.music_note),
      _room('altarcard', msg('Card at the altar'), msg('A name, seen only by the leaders'), Icons.volunteer_activism),
      _room('campnight', msg('Camp night'), msg('Seven fires in the Bible, told in red light'), Icons.local_fire_department),
      _room('bigscreen', msg('Photos on the big screen'), msg('Nothing shows before a leader says yes'), Icons.photo_library),
      _room('wristcards', msg('Wrist cards for kids'), msg('Your number on a band, ready to print'), Icons.badge),
      _room('quizmaker', msg('Make your own quiz'), msg('Your questions, for one screen or a link'), Icons.quiz),
      _room('ownrally', msg('Plan your own rally'), msg('From six months before to the week after'), Icons.checklist),
      _room('chaplains', msg('Chaplains on call'), msg('Riders who come to a crash, a hospital, a jail'), Icons.emergency_share),
      _room('goal', msg('Group goal'), msg('Bibles given, meals served, and it fills'), Icons.stacked_line_chart),
      _room('roar', msg('The roar'), msg('One verse, one minute, every voice'), Icons.graphic_eq),
    ]),
  ],
  'tongues': [
    (msg('Hear and learn'), [
      _room('leer', msg('The Bible in Spanish'), msg('Read aloud, with each word lit'), Icons.menu_book_outlined),
      _room('english', msg('Learn English with the Bible'), msg('Slow reading, your language underneath, five words a day'), Icons.translate),
    ]),
    (msg('Family'), [
      _room('bridge', msg('The family bridge'), msg('Write in Spanish, they read it in English, and back'), Icons.connect_without_contact_outlined),
    ]),
    (msg('Reading'), [
      _room('readjohn', msg('Learn to read with John'), msg('Reading lessons for grown people, all out loud'), Icons.abc),
    ]),
  ],
  'riders': [
    (msg('On the road'), [
      _room('rideday', msg('Ride days'), msg('The place, the time, who is coming, a verse at each stop'), Icons.two_wheeler_outlined),
      _room('gothome', msg('Made it home'), msg('One tap tells your people you arrived'), Icons.home_outlined),
      _room('needhand', msg('Need a hand'), msg('Broken down? One link to your own people'), Icons.car_crash_outlined),
    ]),
    (msg('Find each other'), [
      _room('near', msg('Groups and churches near you'), msg('Find one, or put yours on the map'), Icons.location_on_outlined),
      _room('findchurch', msg('Church directory and map'), msg('Every church, by name, by place or A to Z, and the way there'), Icons.church_outlined),
    ]),
    (msg('Do it together'), [
      _room('chain', msg('The chain'), msg('A chapter, one verse each, joined into one recording'), Icons.link_outlined),
      _room('adopt', msg('Adopt a place'), msg('One shelter or recovery house, and what it needs'), Icons.house_outlined),
      _room('sister', msg('Sister churches'), msg('Two small churches pray for each other'), Icons.diversity_1_outlined),
    ]),
    (msg('Remember and serve'), [
      _room('remembered', msg('The memorial wall'), msg('Riders and friends who have died'), Icons.local_florist_outlined),
      _room('marks', msg('Marks for serving'), msg('For meals, rides and visits, never for miles'), Icons.volunteer_activism_outlined),
    ]),
    (msg('On the bike'), [
      _room('pack', msg('Ride together'), msg('See each other on the road, until the ride is over'), Icons.groups),
      _room('wayweather', msg('Weather on your way'), msg('Rain, wind and cold along the road, hour by hour'), Icons.thunderstorm),
      _room('ridelog', msg('Ride log'), msg('Where you went, how far, and who was with you'), Icons.route),
      _room('riderdown', msg('Rider down'), msg('One button that gets your place to your people'), Icons.sos),
    ]),
    (msg('Left along the road'), [
      _room('enginepsalm', msg('Engine psalm'), msg('Your engine holds the low note under Psalm 93'), Icons.graphic_eq),
      _room('leftcard', msg('Left on the road'), msg('A hidden card that gathers stories'), Icons.style),
      _room('stones', msg('Standing stones'), msg('Mark the spot where God did something'), Icons.place),
      _room('roadbible', msg('The road Bible'), msg('One real Bible, passed on, and a map that follows it'), Icons.menu_book),
    ]),
  ],
  'giveback': [
    (msg('Bibles'), [
      _room('openbooks', msg('The open books'), msg('What came in, what went out, and the receipts'), Icons.menu_book_outlined),
      _room('sendbible', msg('Send a Bible'), msg('Put a printed one in someone’s hands'), Icons.card_giftcard_outlined),
    ]),
    (msg('Your part'), [
      _room('lendvoice', msg('Lend your voice'), msg('Read a chapter for those who cannot'), Icons.record_voice_over_outlined),
      _room('inside', msg('Letters inside'), msg('A page for someone in prison who gets no mail'), Icons.mark_email_unread_outlined),
      _room('seen', msg('Seen on the road'), msg('Your photos of the Word out there'), Icons.photo_camera_outlined),
      _room('nexttongue', msg('What’s next?'), msg('Vote for the next language'), Icons.how_to_vote_outlined),
    ]),
  ],
  'onair': [
    (msg('Listen'), [
      _room('missed', msg('Missed it'), msg('Every Rough Road that has been on, and the podcast'), Icons.history_outlined),
      _room('whatwas', msg('What was that?'), msg('The passage that just played, and one tap to save it'), Icons.help_outline),
      _room('dedicate', msg('Dedicate a psalm'), msg('Send someone a psalm, and when it plays'), Icons.queue_music_outlined),
    ]),
    (msg('Your voice'), [
      _room('prayerline', msg('The prayer line'), msg('Leave a prayer by voice, and pray along at night'), Icons.settings_phone_outlined),
      _room('roadstories', msg('Road stories'), msg('Tell what God brought you through, for the air'), Icons.mic_none_outlined),
      _room('sendsong', msg('Send a song'), msg('Christian artists, get heard on Radio Branded'), Icons.queue_music),
      _room('golive', msg('Live hour'), msg('Host the station from your phone'), Icons.podcasts),
    ]),
  ],
};
