// Ready-made debates, services and prayers for Live together. English, like
// the study notes. Verses are given by reference and read from the reader's
// own Bible; tests/live-content.test.ts checks the books and chapters.

export interface Side { name: string; case: string; refs: string[] }
export interface Debate { id: string; q: string; a: Side; b: Side; close: string }

/** Questions Christians answer differently. Each side as those who hold it would put it. */
export const DEBATES: Debate[] = [
  {
    id: 'secure', q: 'Can a saved person ever be lost?',
    a: { name: 'No, God keeps His own', case: 'Salvation rests on God’s grip, not ours.', refs: ['John 10:28', 'Romans 8:38', 'Philippians 1:6', 'Ephesians 1:13'] },
    b: { name: 'Yes, so hold fast', case: 'The warnings in Scripture are real and are written to believers.', refs: ['Hebrews 6:4', 'Hebrews 10:26', 'Galatians 5:4', '2 Peter 2:20'] },
    close: 'Both sides call people to keep trusting Christ today.',
  },
  {
    id: 'chosen', q: 'Do we choose God, or does God choose us?',
    a: { name: 'God chooses first', case: 'Faith itself is a gift given to those God has called.', refs: ['John 6:44', 'Romans 9:16', 'Ephesians 1:4', 'Acts 13:48'] },
    b: { name: 'We are free to answer', case: 'God truly invites everyone, and a real invitation can be refused.', refs: ['Deuteronomy 30:19', 'Joshua 24:15', '1 Timothy 2:4', 'Revelation 22:17'] },
    close: 'Both sides agree that no one is saved without grace.',
  },
  {
    id: 'war', q: 'May a Christian go to war?',
    a: { name: 'Sometimes, to protect', case: 'Rulers carry the sword to restrain evil, and soldiers were not told to resign.', refs: ['Romans 13:4', 'Luke 3:14', 'Psalms 82:4', 'Ecclesiastes 3:8'] },
    b: { name: 'No, follow the Prince of Peace', case: 'Jesus taught enemy love and put Peter’s sword away.', refs: ['Matthew 5:39', 'Matthew 5:44', 'Matthew 26:52', 'Romans 12:19'] },
    close: 'Both sides long for the day when swords become plowshares.',
  },
  {
    id: 'works', q: 'Are we saved by faith alone?',
    a: { name: 'Faith alone', case: 'We are counted righteous by trusting Christ, before we do anything.', refs: ['Ephesians 2:8', 'Romans 3:28', 'Galatians 2:16', 'Titus 3:5'] },
    b: { name: 'Faith with works', case: 'A faith that does nothing is not the faith that saves.', refs: ['James 2:24', 'Matthew 7:21', 'Philippians 2:12', 'Matthew 25:40'] },
    close: 'Both sides agree that living faith shows.',
  },
  {
    id: 'sabbath', q: 'Must Christians keep the Sabbath?',
    a: { name: 'Yes, it still stands', case: 'The day was blessed at creation and written among the ten commandments.', refs: ['Genesis 2:3', 'Exodus 20:8', 'Isaiah 58:13', 'Mark 2:27'] },
    b: { name: 'It is fulfilled in Christ', case: 'The day was a shadow, and its substance is rest in Him.', refs: ['Colossians 2:16', 'Romans 14:5', 'Hebrews 4:9', 'Matthew 11:28'] },
    close: 'Both sides agree that people need rest and worship.',
  },
  {
    id: 'infants', q: 'Should babies be baptized?',
    a: { name: 'Yes, the promise is for children too', case: 'Whole households were baptized, as whole households belonged to God’s covenant.', refs: ['Acts 2:39', 'Acts 16:15', 'Colossians 2:11', 'Mark 10:14'] },
    b: { name: 'No, believe first', case: 'In Acts, people hear, believe, and then are baptized.', refs: ['Acts 2:41', 'Acts 8:12', 'Mark 16:16', 'Acts 18:8'] },
    close: 'Both sides bring their children to Jesus.',
  },
  {
    id: 'gifts', q: 'Are tongues and prophecy for today?',
    a: { name: 'Yes, they continue', case: 'The gifts build up the church until Christ returns.', refs: ['Acts 2:17', '1 Corinthians 14:39', '1 Corinthians 12:7', '1 Thessalonians 5:20'] },
    b: { name: 'No, they did their work', case: 'They marked the apostles’ message and the laying of the foundation.', refs: ['1 Corinthians 13:8', '2 Corinthians 12:12', 'Ephesians 2:20', 'Hebrews 2:4'] },
    close: 'Both sides agree that love is the greater way.',
  },
  {
    id: 'wine', q: 'Should Christians avoid alcohol?',
    a: { name: 'Better to abstain', case: 'It enslaves many, and love gives up what makes another stumble.', refs: ['Proverbs 20:1', 'Romans 14:21', 'Proverbs 23:31', '1 Corinthians 6:12'] },
    b: { name: 'Free, within measure', case: 'Wine is a gift; drunkenness is the sin.', refs: ['Psalms 104:15', 'John 2:10', '1 Timothy 5:23', 'Ephesians 5:18'] },
    close: 'Both sides reject drunkenness and care for those who struggle.',
  },
];

export interface Plan { id: string; title: string; songs: [string, string]; readings: [string, string]; prayer: string; sermon: string; points: { head: string; ref: string; say: string }[]; talk: string[]; send: string }

/** Whole services a few people can lead without a pastor. Songs are ids in listen.json. */
export const PLANS: Plan[] = [
  {
    id: 'shepherd', title: 'The Lord is my shepherd', songs: ['all-people-that-on-earth-do-dwell', 'abide-with-me'], readings: ['Psalms 23:1-6', 'John 10:11-15'],
    prayer: 'Shepherd of Israel, we have wandered this week and You have not lost sight of us. Lead us now. Quiet what is loud in us, and let us hear Your voice. Amen.',
    sermon: 'A Shepherd who stays',
    points: [
      { head: 'He provides', ref: 'Psalms 23:1', say: 'David does not say he has everything. He says he lacks nothing he needs, because of who is with him.' },
      { head: 'He stays in the valley', ref: 'Psalms 23:4', say: 'The path does not go around the valley. In the middle of the psalm David stops talking about God and starts talking to Him.' },
      { head: 'He lays down His life', ref: 'John 10:11', say: 'A hired hand runs. Jesus says the good shepherd dies for the sheep, and then He did.' },
    ],
    talk: ['Where has God led you when you could not see the way?', 'Which line of the psalm do you need this week?'],
    send: 'Goodness and mercy follow you all the days of this week. Go in peace.',
  },
  {
    id: 'lost', title: 'The Father who runs', songs: ['amazing-grace', 'what-a-friend-we-have-in-jesus'], readings: ['Psalms 103:8-13', 'Luke 15:11-24'],
    prayer: 'Father, some of us come from far away and some of us have never left home and are far off all the same. Meet us on the road. Amen.',
    sermon: 'The Father who runs',
    points: [
      { head: 'We leave', ref: 'Luke 15:13', say: 'The younger son wants what his father has, but not his father. That is what sin is.' },
      { head: 'He sees', ref: 'Luke 15:20', say: 'While the son was still far off, his father saw him. You only see someone far off if you are looking.' },
      { head: 'He restores', ref: 'Luke 15:22', say: 'The son rehearsed a speech about being a servant. The father interrupts it with a robe, a ring and sandals.' },
    ],
    talk: ['Are you more like the younger son or the older one?', 'Who are you watching the road for?'],
    send: 'You are not a servant hoping to be let in. You are a child who has come home. Go in peace.',
  },
  {
    id: 'storm', title: 'Peace in the storm', songs: ['o-god-our-help-in-ages-past', 'a-mighty-fortress-is-our-god'], readings: ['Psalms 46:1-11', 'Mark 4:35-41'],
    prayer: 'Lord of wind and sea, You know what is shaking in our lives. Speak to it, and speak to us. Amen.',
    sermon: 'Who is this?',
    points: [
      { head: 'Obedience sailed into the storm', ref: 'Mark 4:35', say: 'It was Jesus who said to cross over. A storm does not mean you took a wrong turn.' },
      { head: 'He is in the boat', ref: 'Mark 4:38', say: 'They ask if He cares. He is in the same boat, under the same waves.' },
      { head: 'His word is enough', ref: 'Mark 4:39', say: 'He does not fight the storm. He speaks, and there is a great calm.' },
    ],
    talk: ['What storm are you in, or have you just come through?', 'What would it look like to be still?'],
    send: 'The Lord of hosts is with you. Do not be afraid. Go in peace.',
  },
  {
    id: 'cross', title: 'At the cross', songs: ['when-i-survey-the-wondrous-cross', 'o-sacred-head-now-wounded'], readings: ['Isaiah 53:3-6', 'Luke 23:32-43'],
    prayer: 'Jesus, Lamb of God, we come slowly to this place. Let us not hurry past what it cost. Amen.',
    sermon: 'Three crosses',
    points: [
      { head: 'He was counted with the guilty', ref: 'Luke 23:33', say: 'Isaiah had written that He would be numbered with the transgressors. He takes the middle cross.' },
      { head: 'He prays for them', ref: 'Luke 23:34', say: 'No one had asked to be forgiven. He asks for them.' },
      { head: 'He opens paradise', ref: 'Luke 23:43', say: 'The thief brings nothing but a request, and it is enough.' },
    ],
    talk: ['Which of the two thieves do you understand better?', 'Is there someone you need to forgive?'],
    send: 'It is finished, and you are forgiven. Go in peace.',
  },
  {
    id: 'risen', title: 'He is risen', songs: ['o-for-a-thousand-tongues-to-sing', 'jesus-shall-reign'], readings: ['Psalms 16:8-11', 'John 20:11-18'],
    prayer: 'Risen Lord, call us by our names this morning, and let us know Your voice. Amen.',
    sermon: 'He called her name',
    points: [
      { head: 'She came to grieve', ref: 'John 20:11', say: 'Mary is not looking for a resurrection. She is looking for a body. Faith often begins with staying near.' },
      { head: 'He calls her by name', ref: 'John 20:16', say: 'She does not know Him by His face. She knows Him when He says her name.' },
      { head: 'He sends her', ref: 'John 20:17', say: 'The first person told to carry the news is a grieving woman whom few would have believed.' },
    ],
    talk: ['When did you first know that Jesus was alive?', 'Who needs to hear the news from you?'],
    send: 'He is risen. Go and tell what you have seen. Go in peace.',
  },
  {
    id: 'anxious', title: 'Do not be anxious', songs: ['what-a-friend-we-have-in-jesus', 'joyful-joyful-we-adore-thee'], readings: ['Matthew 6:25-34', 'Philippians 4:4-7'],
    prayer: 'Father, You know what we need before we ask. Take the worries we carried in here and hold them while we listen. Amen.',
    sermon: 'Look at the birds',
    points: [
      { head: 'Look up', ref: 'Matthew 6:26', say: 'Jesus gives anxious people something to look at. The birds work, but they do not worry.' },
      { head: 'Remember who knows', ref: 'Matthew 6:32', say: 'Your Father knows. Worry is living as if no one does.' },
      { head: 'Pray it instead', ref: 'Philippians 4:6', say: 'Paul does not say to stop feeling. He says to turn each worry into a request, with thanks.' },
    ],
    talk: ['What are you carrying about tomorrow?', 'What can we thank God for, out loud, right now?'],
    send: 'The peace of God guard your heart and your mind in Christ Jesus. Go in peace.',
  },
  {
    id: 'neighbor', title: 'Who is my neighbor?', songs: ['the-churchs-one-foundation', 'now-thank-we-all-our-god'], readings: ['Micah 6:6-8', 'Luke 10:25-37'],
    prayer: 'Lord, open our eyes to the person on our own road this week, and give us time to stop. Amen.',
    sermon: 'The one who stopped',
    points: [
      { head: 'The wrong question', ref: 'Luke 10:29', say: 'The lawyer wants to know where love may stop. Jesus tells a story with no such line in it.' },
      { head: 'The wrong hero', ref: 'Luke 10:33', say: 'The hearers expected one of their own to come next. Jesus gives them a Samaritan.' },
      { head: 'Go and do', ref: 'Luke 10:37', say: 'He bandaged, carried, paid and promised to come back. Mercy is something you do.' },
    ],
    talk: ['Who has stopped for you?', 'What need near us could we meet together this month?'],
    send: 'Do justly, love mercy, and walk humbly with your God. Go in peace.',
  },
  {
    id: 'christmas', title: 'God with us', songs: ['joy-to-the-world', 'silent-night'], readings: ['Isaiah 9:2-7', 'Luke 2:8-20'],
    prayer: 'Emmanuel, God with us, come into this room as You came into that one: quietly, and to stay. Amen.',
    sermon: 'Good news for the night shift',
    points: [
      { head: 'Told to shepherds', ref: 'Luke 2:8', say: 'Heaven’s announcement does not go to the palace. It goes to people at work in the dark.' },
      { head: 'For all the people', ref: 'Luke 2:10', say: 'Great joy, for all. No one in the field that night had to ask whether they were included.' },
      { head: 'They went and saw', ref: 'Luke 2:16', say: 'They hurried, they saw, and they told. Then they went back to the same sheep, changed.' },
    ],
    talk: ['Where do you need God to be with you this year?', 'Who around us is alone tonight?'],
    send: 'Glory to God in the highest, and on earth peace. Go in peace.',
  },
];

/** One thing to pray for each day of the week, Sunday first, in the prayer hour. */
export const HOUR: { title: string; ref: string; pray: string }[] = [
  { title: 'The church in every land', ref: 'John 17:21', pray: 'Father, make Your people one, in every language that is praying now.' },
  { title: 'Those who suffer for their faith', ref: 'Hebrews 13:3', pray: 'Lord, stand beside those who are in prison or in hiding for Your name today.' },
  { title: 'The sick and those who care for them', ref: 'James 5:15', pray: 'Jesus, lay Your hand on the sick, and give strength to those who sit beside them.' },
  { title: 'Peace where there is war', ref: 'Psalms 46:9', pray: 'God of peace, make wars cease, and shelter every child who hears them.' },
  { title: 'Those who have never heard', ref: 'Romans 10:14', pray: 'Lord of the harvest, send workers, and begin with me.' },
  { title: 'Families and children', ref: 'Psalms 127:3', pray: 'Father of us all, mend what is broken at home, and let children grow up safe.' },
  { title: 'The hungry and those without a home', ref: 'Matthew 25:35', pray: 'Give them this day their daily bread, and show me whose bread I am holding.' },
];
