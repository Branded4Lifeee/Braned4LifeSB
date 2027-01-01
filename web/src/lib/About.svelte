<script lang="ts">
  // Sources and credits (lib/about_screen.dart, word for word) and what this
  // site does and does not do with anything about you.
  import { credits } from './data';

  let { page, open }: { page: 'about' | 'privacy' | 'terms'; open: (p: 'about' | 'privacy' | 'terms') => void } = $props();

  // Credits for parts of the phone app the browser version does not have.
  const PHONE_ONLY = new Set(['PDF files']);
  // Credits for parts only the website has.
  const WEB_ONLY: [string, string][] = [
    ['three.js', 'The 3D temple and escape rooms, by the three.js authors. MIT License.'],
    ['Bergamot translator', 'Turns a live sermon into other languages on the listener’s own phone, with Mozilla’s translation models. Mozilla Public License 2.0; its source is at github.com/browsermt/bergamot-translator.'],
    ['Moonshine', 'Writes a live sermon down on the leader’s own phone, by Useful Sensors. MIT License.'],
    ['SimpleWebAuthn', 'Passkey sign-in for the optional accounts, by Matthew Miller and contributors. MIT License.'],
    ['Letters of the screening room', 'Sofia Sans Extra Condensed, Rokkitt, Grenze Gotisch, Federo, IM Fell DW Pica (Igino Marini), El Messiri and Philosopher, SIL Open Font License 1.1.'],
  ];
  let list: [string, string][] | null = $state(null);
  let failed = $state(false);
  credits().then((c) => (list = [...c.filter(([name]) => !PHONE_ONLY.has(name)), ...WEB_ONLY]), () => (failed = true));
</script>

<div class="about">
  <div class="tabs" role="tablist" aria-label="About">
    <button role="tab" aria-selected={page === 'about'} class:on={page === 'about'} onclick={() => open('about')}>Sources and credits</button>
    <button role="tab" aria-selected={page === 'privacy'} class:on={page === 'privacy'} onclick={() => open('privacy')}>Privacy</button>
    <button role="tab" aria-selected={page === 'terms'} class:on={page === 'terms'} onclick={() => open('terms')}>Terms</button>
  </div>

  <img class="badge" src="{import.meta.env.BASE_URL}brand/badge.webp" alt="Branded 4 Life" width="190" height="190" />
  {#if page === 'privacy'}
    <article>
      <h1>Privacy</h1>
      <p class="lead">Branded 4 Life Study Bible has no ads and sells nothing about you. Reading, study and your notes need no account. An account is optional and free; you need one for messages, groups of friends and a few other things you do with people. What you type in the Guide and the searches on this site's pages stay on your device. Your notes and highlights stay there too, unless you sign in and keep them in your account, or turn on sync with a code.</p>

      <h2>What stays in your browser</h2>
      <ul>
        <li>Your notes, highlights, bookmarks, lists, reading plans, study answers, verses you are learning and settings are kept in this browser on this device. Unless you keep them in your account or turn on sync with a code, they are kept nowhere else.</li>
        <li>What you type in the Guide is not saved at all.</li>
        <li><strong>Time and place, Guided paths, and Family and sharing.</strong> Your letters to God, grief dates, days of freedom, fasting, handwriting, drawings, family recordings and steps stay on this device only. They are not in your backup, your account or sync, so removing the app or clearing the browser removes them.</li>
        <li><strong>The sober road.</strong> Your dates, slip plan, recordings, meeting log, notes, your answers each day and your person's name and number stay on this device only. They are not in your backup, your account or sync. A check-in goes to the one person you chose: by a text message or a call from your own phone, or as a private message in Messages if you picked that. The site keeps no list of who uses these pages, and the reminder on your screen does not say what it is for. The places you want to stay away from, and where you are, never leave your phone: the phone itself watches for them, only after you turn it on. Your pulse is read from the camera on the device, and no picture is kept. A night watch shows its names and numbers to everyone with its link, and is erased about a week after it ends. What people record for a chip night can be heard only by whoever made the page.</li>
        <li><strong>Memorize it.</strong> When you say a verse aloud to have it checked, the recording is sent to this site, written down, and dropped at once. Nothing you said is kept there, only how many checks were made that day. The words you miss, your own recordings of verses and your progress stay on this device and are not in your backup. What you write under Meaning first is not sent.</li>
        <li><strong>Kids and dads.</strong> Names, recordings, drawings and what your children said stay on this device and are not in your backup, your account or sync. A shelf or thirty nights reaches another phone only as a file you send yourself. When you ask Siege for help with a child’s question, the question and the age are sent, never a name, and neither is kept.</li>
        <li><strong>The church directory and map.</strong> Names, addresses, phone numbers and websites of churches come from public lists: © OpenStreetMap contributors and the Overture Maps Foundation. What you type into the search by name is looked up on this site and not kept. The map, its hills and its satellite pictures are drawn from open data that your device asks for from free public map services, so they see your internet address and which part of the map you look at, but not who you are. A place or an address you search for on the map, or a pin you set down, is passed on by this site to open place and address searches, without your name or your internet address. The answer to a search is held for a day, with nothing about who asked. When you ask for a road, this site passes the places on it to an open directions service, without your name or your internet address, and keeps nothing. Where you drive is worked out on your device and stays there. A church you send in is kept with what you wrote until we have looked at it; nothing about you is kept with it. A church that wants to be off the list can write to help@branded4life.net; we then keep its name and its place on the map, so that it stays off. Someone who says a church is theirs leaves a way to check that, which only the people who run this site see.</li>
        <li><strong>Lists by link.</strong> A sign-up list keeps what people write on it: a first name, a size, a note. It needs no account. The person who made it can remove any line or erase it, and it erases itself thirty days after its last day.</li>
        <li><strong>The church kit.</strong> Notes you write for the week's study are sent to this site, read once to write it, and not kept. What a visitor or someone asking for prayer writes can be read only on the phone or computer that made the card or the desk; that person can erase it at any time, and it erases itself thirty days after the card or desk closes. Names on a serving list are seen by everyone with its link. The homebound list and the letters stay on your device.</li>
        <li><strong>Road groups.</strong> What people write on a ride, a home list, a call for help, a wall, a needs list or a page for two churches can be read by everyone with its link. A home list and a call for help are erased within two days, a ride and a chain of voices about a week after they end. Your place is read only when you tap for it: in Need a hand it goes to the people you send the link to; in Groups and churches near you it stays on your phone (for the churches nearby, the site is asked for a part of the country about seventy miles across, and keeps nothing of it), and a group or church you put on the map is shown only to about ten kilometers. Who asks to join a group is seen by its leader alone, and where it meets only by those the leader says yes to. If you ask to be told on your phone, your account is kept with that list until it is erased. The memorial wall’s photos and your marks for serving stay on your device.</li>
        <li><strong>Things to hand out.</strong> The road captain’s sheet, with its phone numbers and medical notes, and what you write in First 30 days home stay on your device. Posters, flyers and cards are made on your device too.</li>
        <li><strong>Coming home.</strong> Court dates, papers, your resume, your record in your words, debts you let go, the first paycheck and photos of letters stay on your device. A practice interview, and a photo of a letter you ask Siege to answer, are sent to this site, read once and not kept. A ride list and a first-week list can be read by everyone with the link, phone numbers included; the ride list is erased the day after. Work and places to stay are shown to anyone after a person has looked at them, and who answers is seen only by whoever put it up. The porch light keeps on this site whether it is on, your words and the number you gave, for whoever has the link, until you erase it.</li>
        <li><strong>While you ride.</strong> In Ride together your name, the number you give, where you are and what you say go to everyone with the link, while the page is open. A new place takes the place of the one before, so no road is kept here. All of it is erased when the leader ends the ride, or after a day; recordings within another day. A card or a Bible on the road keeps the names, words, recordings and rough places people leave on it until its maker erases it, for anyone with the code. The weather is asked for by place and hour, without your name. The ride log, standing stones, Rider down and Engine psalm stay on your device. What goes to your watch is a notification of your phone, and nothing else is sent.</li>
        <li><strong>Walk with someone.</strong> What you write in Twelve weeks, your letters, your five-part story and the baptism lessons stay on your device. The four corners of Carry someone, and the good that was done in Secret good, can be read by everyone with the link; who drew whom is told to nobody but the one who drew, not even to whoever made it.</li>
        <li><strong>At a gathering.</strong> A rally page can be read by everyone with its link. The names on a bike blessing and on a card at the altar are seen only on the phone that made it. Photos for the big screen show after its leader says yes, and are erased a day after it closes. Quiz scores, what you add to a group goal, and your voice in The roar can be seen or heard by everyone with the link. A chaplain’s number is shown to anyone after a person has looked at it; who vouches for them is never shown.</li>
        <li><strong>Live the story.</strong> A chapter you put on the fire adds one to a count for the hour, without who. What you write in No Bible for a week, and the names around the campfire, can be read by everyone with the link. The still small voice listens to how loud the room is, on your device, and records nothing.</li>
        <li><strong>Siege on its own pages.</strong> The notes, sermon, letter or picture you ask Siege about is sent to this site when you tap, read once to answer, and not kept. The answer stays on your device. A voice message is made on your device.</li>
        <li><strong>Easy for everyone.</strong> When you hold the one-button Bible and talk, what you say is sent to this site, written down and dropped at once. The names and numbers in Set it up for mom are inside the link you send, and this site never receives them. Plain words are kept by chapter, without who asked.</li>
        <li><strong>Keep it safe.</strong> What you delete waits on your device for thirty days, then it is gone. A room lock keeps its number on your device only, scrambled. A locked backup is off until you make one: it is locked on your device with your own code before it is sent, this site keeps it in your account and cannot open it, and it is erased when you say so or when you delete your account.</li>
        <li><strong>Fix a line.</strong> When you send better words for a line, we get the old line, the new line, the page and your language. No name goes with it.</li>
        <li><strong>Two languages.</strong> A letter in The family bridge is sent to this site to be translated and is not kept; both languages of it travel inside the link you send. When you read or say something aloud in Learn English or Learn to read, the recording is sent to this site, written down and dropped at once. Your lessons stay on this device.</li>
        <li><strong>Give back.</strong> A photo or a reading you send in is kept on this site with the name you give and shown to nobody until a person has looked at it; after that anyone can see or hear it. You can take it back at any time from the phone that sent it, and it is erased. A vote for the next language keeps a made-up number, not who you are. Letters for someone inside stay on your device.</li>
        <li><strong>On the radio.</strong> A prayer, story or welcome you record for the station is kept on this site with your first name. A person listens to it first, and after that it is played on the radio and anyone can hear it. Take it back from the phone that sent it and it is erased here at once and off the radio by the next evening. A song you send in is kept the same way, with the name and the lines you give, and plays only after a person has picked it. In a live hour, what the host says goes out as it is said, with the name the station gave the code, and nothing of it is kept. Praying along only adds one to the night's count. What you write when you dedicate a psalm is inside the link you send, and this site never receives it.</li>
        <li><strong>Study walls, printed books and tap cards.</strong> A book you print is made on your device and nothing about it is sent. Photos on a study wall stay on that device. The rest of the wall is kept on your device, and with your account or sync if you use one. A wall or a prayer is put on this site only when you make a link for it, and anyone with that link can open it.</li>
        <li><strong>Where you are, your steps and your apps.</strong> The night sky and the prayer walk ask for your location only when you tap for it, and a walk in the app asks to count your steps. Habit swap in the Android app lists the apps on your phone so you can pick one. None of this leaves your device.</li>
        <li>A backup file is made only when you ask for one, and it goes where you put it. It is the same kind of file as the Android app's, so either can open it.</li>
        <li>A study someone sends you is read in your browser. Opening one sends nothing back.</li>
      </ul>

      <h2>Sync with a code (no account)</h2>
      <p>For readers without an account. Sync with a code is off unless you turn it on, under Settings, then Account and sync. When it is on:</p>
      <ul>
        <li>Your device makes a random sync code. Your other devices join by typing that code or opening a link that holds it. It needs no account, name or email.</li>
        <li>Before anything leaves your device, it is locked (encrypted with AES-256) with a key made from the code. The key never leaves your devices, so this site's server cannot read your notes, and neither can anyone else who gets hold of the stored copy.</li>
        <li>The server keeps the locked copy, and earlier locked copies for a while so a mistake can be undone. It also keeps a check value made from the code, so that only devices with the code can change or delete the copy. It does not record which devices use it or where they are.</li>
        <li>What is synced: notes, highlights, bookmarks, folders, reading lists, chapters read, reading plans and your progress, study answers, verses you are learning, word cards, sermon notes, study walls and the prayer journal. Settings such as the look and text size stay on each device.</li>
        <li>Anyone who has your sync code can see and change your synced notes, so keep it private. If the code is lost, nobody can unlock the copy, including us.</li>
        <li>To stop, choose Turn off sync under Settings, then Account and sync. Turning it off on every device deletes the copy and every earlier copy from the server straight away. Your notes stay on each device.</li>
      </ul>

      <h2>If you make an account</h2>
      <p>An account is optional. Reading, study and notes work without one. It keeps your notes on every device where you sign in, and lets other readers know you by name in groups.</p>
      <ul>
        <li><strong>What is kept:</strong> the name and colour you choose, when the account was made and last used, the public half of each passkey (the private half never leaves your phone or computer), your email address if you add one, and a list of the devices you are signed in on, named by the kind of browser and device, with when each was last used.</li>
        <li><strong>What is not:</strong> your searches and what you type in the Guide. No phone number, password or contacts are asked for, and an email address only if you choose to sign in with one.</li>
        <li><strong>Email codes:</strong> if you sign in with an email code, or add an email to your account, the address is kept with the account and used only to send you 6-digit sign-in codes. Never newsletters, and it is not shown to other readers. The emails are sent by an outside email delivery service, which receives the address and the code to deliver them. The server keeps only a scrambled form of each code, for 10 minutes. You can remove the address once the account has another way in, and deleting the account removes it.</li>
        <li id="other-sites"><strong>Signing in with an account from another site:</strong> if you choose one of the Continue with buttons, that site tells this site your id there, your name and your email address (and, for some, whether it has checked the email). The id and email are kept with your account so that site can sign you in next time; the name is only offered as your name here, which you can change. Nothing else is asked for, and nothing is posted or shared there. That site sees that you signed in to Branded 4 Life. To delete what is kept: remove that site under How you sign in on the Account page (once the account has another way in), or delete the account, which removes everything straight away. You can also remove Branded 4 Life from the list of connected apps in your account on that site.</li>
        <li><strong>Notes kept in your account:</strong> when you are signed in, your notes, highlights, bookmarks, folders, reading lists, chapters read, reading plans, study answers, verses you are learning, word cards, sermon notes, study walls and prayer journal are saved in your account on this site's server, so every device where you sign in has the same. They are not locked with a code of yours, so the server could read them. Nobody looks at them, they are never shared, sold or used for anything but showing them back to you, and they are stored encrypted. Earlier copies are kept for a while so a mistake can be undone. You can turn this off for any device on the Account page; notes on that device then stay only there.</li>
        <li><strong>Who sees it:</strong> your name and colour are shown to people in the same groups as you, people you write to or call, and on anything you choose to share. Where a game has a board, it shows a made-up name, never yours. There are no public profiles and no way to search for people.</li>
        <li><strong>One cookie:</strong> signing in sets a single cookie that keeps you signed in. It is only sent to this site's account service, cannot be read by scripts on the page, and is removed when you sign out. Without signing in, no cookie is set.</li>
        <li><strong>Limits:</strong> to stop misuse, the server counts sign-in tries from each internet address for an hour, keeping only a scrambled form of the address.</li>
        <li><strong>Download and delete:</strong> on the Account page you can download everything the account holds, notes included, or delete the account. Deleting removes it and the notes kept in it from the server straight away; the database's own safety copies are gone within 30 days.</li>
        <li><strong>Unused accounts:</strong> an account not used for 2 years will be deleted. Signed-in devices not used for 180 days are signed out.</li>
        <li>Accounts are for people aged 13 and over.</li>
      </ul>

      <h2>What the site fetches</h2>
      <p>The words, notes, maps and pictures all come from this site, as you open them, and are kept by your browser so they open again with no connection. Page visits are counted as totals, with no cookie and nothing that says who you are.</p>
      <p>When it opens, the app asks the site which country you are in, worked out from your internet address, only to know whether the King James Version may be shown there. The answer is kept in your browser and is not recorded.</p>

      <h2>Things the site asks other places for</h2>
      <ul>
        <li><strong>Recorded voices.</strong> When you choose a recorded voice to read aloud, this site's server fetches that chapter's recording from the outside sites that hold the recordings and passes it to you. Those places see this site's server, not you. The Android app downloads voices, sounds, other translations, study notes, pictures and its own updates straight from where they are kept, which sees your internet address, as any download does.</li>
        <li><strong>Radio Branded.</strong> We count how many times the station is tuned in to and how many minutes are heard, hour by hour. The count holds no address, device or name.</li>
        <li><strong>Christian radio.</strong> The list of stations is fetched by this site's server from a public list of radio stations. When you play a station, your device connects to that station directly, so the station can see your internet address. The Android app asks the station list directly, so the list can see it too. Radio is not offered in the United Kingdom.</li>
        <li><strong>Group reading plans.</strong> A plan you share is saved on this site under a random link, with its title, passages and start date. Each device that ticks a day sends the plan and day with a random code made on that device, so the plan can show how many have read. If you choose to give a first name for a group, it is kept with that plan and shown to anyone with the link beside the days you finished; clear it to take it off. Anyone who has the link can see the plan.</li>
        <li><strong>Reading with a friend.</strong> Your highlights in the chapter you are on, the name you give and where you are reading pass through this site's server to the others in your room, locked on your device with a key made from the room code. The code stays in the link after the # sign, which browsers never send to a server, so the server cannot read what passes through. Nothing is kept once everyone has left.</li>
        <li><strong>Grandma reads tonight.</strong> When you make a link for someone to read a story, this site keeps the child's first name and the story you chose. Their recording, the name they give and the story wait here until your device fetches them, and are then deleted. Whatever is left is deleted after 30 days, or at once when you stop the link. Only the device that made the link can fetch a recording.</li>
        <li><strong>Share links.</strong> Something you share by a branded4life.net/s/ link (a study, or an invitation to read together) is saved on this site under a random address, so anyone with the link can open it. Your device keeps a key that lets you change or delete it; only a scrambled form of that key is kept on the server. An invitation to read together holds only the chapter, never the room code.</li>
      </ul>

      <h2>Messages and live together</h2>
      <ul>
        <li><strong>Messages.</strong> What you write, record or send in a group or private conversation, photos and videos too, is stored so its members can see it, until you take it back or delete your account. It is private to the conversation but not locked with a code of yours. When a message has a web address in it, this site's server looks at that page once to make its card. Reported messages are kept for us to read. A Siege answer you send someone is stored as a message, and so is their reply.</li>
        <li><strong>Open rooms.</strong> These are public. What you write there can be read by anyone, without an account, with your name beside it, until you take it back or delete your account. Saying that you have read a day's chapter keeps only a scrambled mark of your device, to count readers. Messages that people report are kept for us to read, and one that several people report is hidden until we have.</li>
        <li><strong>Calls.</strong> Voice and video go straight between the phones or browsers in the call, or through a relay where a network needs one, and are never recorded or kept. To connect, the others' devices may see your internet address. The conversation keeps a note that there was a call and how long it was.</li>
        <li><strong>Prayer circles and prayer pairs.</strong> Who is in your prayer circle, and who asked you into theirs, is kept in your account until you or they end it. In prayer pairs, what you ask prayer for, when you last prayed and what changed are kept for five weeks, and only that week's partner sees them. Turning pairs off deletes them at once.</li>
        <li><strong>Problem reports.</strong> If you use “Something’s wrong”, we get what the form shows you: your words, the page, the version, the kind of device, its last few errors, and a picture if you add one. It carries no name or account, only a scrambled mark of the device to count reports. Reports are deleted after six months.</li>
        <li><strong>Notifications.</strong> If you turn them on, we keep the address your browser or phone gives for sending them, linked to your account. The push service of the company that makes your browser passes them on. For browsers, the words are locked so that service cannot read them. For the Android app they go through an outside notification service and never carry the words of a message, only that there is one and who or which group it is from. Turning notifications off removes the address.</li>
        <li><strong>Every day.</strong> The photos of your memory house, the things you chose to do and what you skip in Start my day stay on your device. They are not sent to this site.</li>
        <li><strong>Live rooms.</strong> A room keeps the first names, answers and questions given in it until six hours after it was last used, then clears itself. The leader does not see who asked a question or how anyone voted. When a sermon is shared as it is preached, the leader's device writes it down itself and sends only the words, never the sound; your own phone does the translating, so nobody sees which language you read.</li>
        <li><strong>What you make together.</strong> The serve board, relays, shared Bible notes, stories, church pages and a Bible you hand down are stored until you or a leader remove them, or you delete your account. Anyone with the link can open the ones shared by link.</li>
        <li><strong>Voices on the verse.</strong> What you record for a verse is kept on this site, with your name, for the one group you give it to. A leader of the group hears it first and lets it in. It is deleted when you or a leader takes it down, or when you delete your account.</li>
        <li><strong>Sermon pages.</strong> The recording stays on your device while you work on it, and its words are written down there. The words are sent to Siege once, if you ask it for the outline, and are not kept. When you put a page up, the recording and the page are kept on this site, and anyone with the link can hear it. Taking the page down hides both. Deleting it, or your account, deletes them.</li>
        <li><strong>Pass the verse and the whole Bible in one night.</strong> These count people and places using a random number from your browser and the rough area guessed from your internet address. Pass the verse keeps the city only in scrambled form. The night's map keeps a point rounded to two degrees, over a hundred miles across. The prayer hour keeps your time zone for three days or a little longer.</li>
        <li><strong>Quiet check-in.</strong> Only if you ask for it: when your account has not been used for a week, the one friend you chose is told.</li>
      </ul>

      <h2>Siege, the Bible teacher</h2>
      <p>When you ask Siege something, your question and the conversation so far are sent to answer it. Questions are answered by an AI service, and sermon plans may be written by another, which does not use what is sent to it for training. Neither keeps what you ask for this site.</p>
      <ul>
        <li>Without an account, your conversations stay in your browser. The server keeps only a count of questions per day, linked to a scrambled form of your internet address, for a week, so everyone gets a fair share.</li>
        <li>With an account, your conversations and any short facts you chose to keep (you tap Keep each time) are stored in your account until you delete them, in Siege's settings or by deleting the account. They are in your account download too.</li>
        <li>Siege is never asked to keep anything about health, relationships, money or other private matters, and nothing at all from a message where you may be in danger.</li>
        <li>If you talk with Siege, the recording of your question is sent to be turned into words and is then dropped. It is not kept. Siege's own voice is made on your device, so the answer it speaks is not sent anywhere.</li>
        <li>If you show Siege a picture, it is made smaller, sent to be read and then dropped. It is not kept, and the place it was taken is not sent with it.</li>
        <li>If you check a teaching, the post or picture you add is sent to be weighed and then dropped. If you share the answer, the link holds only the claims and verses, not the post. When you teach a passage back, what you said is written down, set beside the passage and dropped.</li>
        <li>If you let Siege listen to a sermon, the listening is done on your device. The sound is never kept or sent. The words are kept on your device until you throw them away, and are sent once, when you ask for the notes. They are not kept on the server.</li>
        <li>If you ask for an answer in another language, that answer is sent to be translated and is not kept there.</li>
        <li>With no connection, Siege lite answers on your device from the Bible and study notes already there. Nothing is sent.</li>
        <li>In the Android app you can choose to download offline Siege (about 1.1 GB) in Siege's settings. The file comes from an outside site that hosts such files, which sees your internet address like any download. After that, offline answers are written on your phone and nothing you ask leaves it. Remove frees the space.</li>
      </ul>

      <h2>The server</h2>
      <p>As on any website, the servers that deliver the pages see your internet address when your browser asks for one. The site's own request logs are turned off, and it does not record who reads what.</p>

      <h2>The verse box and the browser add-on</h2>
      <p>The verse of the day box that other websites can show is a page from this site in a frame: it sets no cookies and stores nothing. The browser add-on looks for Bible references only inside your own browser. When you point at one, it sends just that reference, such as "John 3:16", to this site to fetch the words, and keeps its on and off switches in your browser. Nothing about you or the page you are reading is sent or kept.</p>

      <h2>Anyone using it</h2>
      <p>There are no ads, and reading needs no name, email or account, so people of any age can read here. Making an account is for people aged 13 and over.</p>

      <h2>Questions</h2>
      <p>Write to <a href="mailto:help@branded4life.net">help@branded4life.net</a>.</p>
      <p class="quiet">Last changed December 24, 2026, to match what the site and app do today.</p>
    </article>
  {:else if page === 'terms'}
    <article>
      <h1>Terms of use</h1>
      <p class="lead">Branded 4 Life Study Bible is free, because nobody should have to pay to learn about God. These terms cover the website at branded4life.net and the Android app. By using them you agree to what is below. It is short and plain on purpose.</p>

      <h2>Free to use</h2>
      <p>The Bible, the studies, the games and Siege are free, with no ads. You can read, study and keep notes without an account. Messages and a few other things need a free account, and Siege has daily limits so there is enough for everyone. Please don't try to break the site, overload it, or get into accounts or data that are not yours.</p>

      <h2>Accounts</h2>
      <ul>
        <li>An account is optional and is for people aged 13 and over.</li>
        <li>Keep your ways in (passkeys, email address, or a site you sign in with, such as Google) safe. What is done while signed in to your account counts as yours.</li>
        <li>You can download everything your account holds, or delete the account, at any time on the Account page. The <a href="/StudyBible/privacy">privacy notice</a> says what is kept and for how long.</li>
        <li>An account used to harm others or to break these terms may be closed.</li>
      </ul>

      <h2>What you write and share</h2>
      <ul>
        <li>Your notes, prayers and studies stay yours. Keeping them in your account only lets this site store them and show them back to you, and to the people you choose to share them with.</li>
        <li>What you write in the open rooms can be read by everyone. Be kind there, and leave out links, addresses and phone numbers. We may remove what breaks these terms, and stop an account from writing there.</li>
        <li>What you send in Messages is seen by that conversation. When you share something by a link, such as a study, a reading list or a group reading plan, anyone with the link can open it. Share only what you are happy for others to see, and leave out other people's private details.</li>
        <li>Don't share anything unlawful, hateful, threatening, sexual, or that you do not have the right to share. Shared things that break this may be removed.</li>
      </ul>

      <h2>Bible texts and other sources</h2>
      <p>The Bible texts, notes, maps and pictures come from the people and projects listed under <a href="/StudyBible/about">Sources and credits</a>, each under its own license. Many are in the public domain. If you copy them elsewhere, follow the license given there.</p>

      <h2>The Guide and study helps</h2>
      <p>Siege is an AI trained on the Bible, made only for this site and app. It can be wrong, even though every verse it shows comes from this site's own Bible text. Siege is not a pastor, a counsellor or a prophet; check what it says against Scripture and talk with your church. Use it for Bible study and faith, not to harm anyone. Daily limits keep it free for everyone.</p>
      <p>Notes, summaries and answers in the study helps and the Guide are aids to reading the Bible, not a replacement for it, for your church, or for a pastor. Check what you read against Scripture.</p>

      <h2>No promises</h2>
      <p>The site and app are offered as they are. We work to keep them running and your notes safe, but we cannot promise they will always be available or free of mistakes. Keep a backup of notes that matter to you; Settings can save one as a file. As far as the law allows, we are not responsible for any loss that comes from using them.</p>

      <h2>Changes</h2>
      <p>These terms may change as the site grows. The date below shows the last change. If a change matters for accounts, the site will say so before it applies.</p>

      <h2>Questions</h2>
      <p>Write to <a href="mailto:help@branded4life.net">help@branded4life.net</a>.</p>
      <p class="quiet">Last changed December 22, 2026.</p>
    </article>
  {:else}
    <article>
      <h1>Sources and credits</h1>
      <p class="lead">The texts, notes, pictures and data come from these people and projects, credited as their licenses ask.</p>
      {#if failed}
        <p class="quiet">The list could not be opened. Try again with a connection.</p>
      {:else if list}
        <dl>
          {#each list as [name, detail]}
            <dt>{name}</dt>
            <dd>{detail}</dd>
          {/each}
        </dl>
      {:else}
        <p class="quiet" aria-live="polite">Opening…</p>
      {/if}
    </article>
  {/if}
</div>

<style>
  .about { max-width: 720px; margin: 0 auto; padding: var(--space-4) var(--space-5) 140px; }
  .tabs { display: flex; margin: var(--space-3) 0 var(--space-5); border: 1px solid var(--line); border-radius: 999px; overflow: hidden; }
  .tabs button { flex: 1; min-height: 44px; border: none; background: none; color: var(--text); font: inherit; cursor: pointer; }
  .tabs button.on { background: var(--accent); color: var(--base); font-weight: 600; }
  .badge { display: block; margin: var(--space-5) auto; }
  h1 { font-family: var(--heading-font), serif; font-size: clamp(2.2rem, 9vw, 3.2rem); margin: 0 0 var(--space-3); line-height: 1.1; }
  h2 { font-size: 1.1rem; margin: var(--space-5) 0 var(--space-2); }
  .lead { font-size: 1.1rem; }
  p, li, dd { line-height: 1.6; overflow-wrap: anywhere; }
  ul { padding-left: 1.2em; }
  li { margin: var(--space-2) 0; }
  dt { font-weight: 600; margin-top: var(--space-4); }
  dd { margin: var(--space-1) 0 0; color: var(--muted); }
  a { color: var(--accent); }
  .quiet { color: var(--muted); margin-top: var(--space-5); }
  article { animation: in var(--dur-calm) var(--ease-out) both; }
  @keyframes in { from { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) { article { animation: none; } }
</style>
