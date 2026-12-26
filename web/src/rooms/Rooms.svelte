<script lang="ts">
  // The frame around each room: its way back, its name and the page itself.
  import type { Component } from 'svelte';
  import './rooms.css';
  import { host, t } from './host';
  import { ROOM_PAGES, WINGS } from './list';
  import Begin from './pages/Begin.svelte';
  import Deed from './pages/Deed.svelte';
  import House from './pages/House.svelte';
  import Teach from './pages/Teach.svelte';
  import Around from './pages/Around.svelte';
  import Check from './pages/Check.svelte';
  import Films from './pages/Films.svelte';
  import Paintings from './pages/Paintings.svelte';
  import Psalms from './pages/Psalms.svelte';
  import Scenes from './pages/Scenes.svelte';
  import Then from './pages/Then.svelte';
  import Wall from './pages/Wall.svelte';
  import Print from './pages/Print.svelte';
  import Tap from './pages/Tap.svelte';
  import Stand from './pages/Stand.svelte';
  import Kings from './pages/Kings.svelte';
  import Ark from './pages/Ark.svelte';
  import Found from './pages/Found.svelte';
  import Meanwhile from './pages/Meanwhile.svelte';
  import Week from './pages/Week.svelte';
  import Road from './pages/Road.svelte';
  import Temples from './pages/Temples.svelte';
  import Kitchen from './pages/Kitchen.svelte';
  import Seasons from './pages/Seasons.svelte';
  import Day from './pages/Day.svelte';
  import Walk from './pages/Walk.svelte';
  import Sky from './pages/Sky.svelte';
  import Tide from './pages/Tide.svelte';
  import Battles from './pages/Battles.svelte';
  import Knew from './pages/Knew.svelte';
  import Prophecy from './pages/Prophecy.svelte';
  import Silent from './pages/Silent.svelte';
  import Vault from './pages/Vault.svelte';
  import Descent from './pages/Descent.svelte';
  import First from './pages/First.svelte';
  import Letters from './pages/Letters.svelte';
  import Answered from './pages/Answered.svelte';
  import Swap from './pages/Swap.svelte';
  import Freedom from './pages/Freedom.svelte';
  import Grief from './pages/Grief.svelte';
  import Fast from './pages/Fast.svelte';
  import Marriage from './pages/Marriage.svelte';
  import Money from './pages/Money.svelte';
  import Sabbath from './pages/Sabbath.svelte';
  import WalkPray from './pages/WalkPray.svelte';
  import Hand from './pages/Hand.svelte';
  import Altar from './pages/Altar.svelte';
  import School from './pages/School.svelte';
  import Youth from './pages/Youth.svelte';
  import Draw from './pages/Draw.svelte';
  import Voice from './pages/Voice.svelte';
  import Tonight from './pages/Tonight.svelte';
  import Street from './pages/Street.svelte';
  import Kit from './pages/Kit.svelte';
  import Card from './pages/Card.svelte';
  import Doors from './pages/Doors.svelte';
  import Partner from './pages/Partner.svelte';
  import Ride from './pages/Ride.svelte';
  import Slip from './pages/Slip.svelte';
  import Strong from './pages/Strong.svelte';
  import Miles from './pages/Miles.svelte';
  import Year from './pages/Year.svelte';
  import Meet from './pages/Meet.svelte';
  import Log from './pages/Log.svelte';
  import Loved from './pages/Loved.svelte';
  import Tracks from './pages/Tracks.svelte';
  import Drills from './pages/Drills.svelte';
  import Twelve from './pages/Twelve.svelte';
  import Chapter from './pages/Chapter.svelte';
  import Meaning from './pages/Meaning.svelte';
  import Slips from './pages/Slips.svelte';
  import Myvoice from './pages/Myvoice.svelte';
  import Reciting from './pages/Reciting.svelte';
  import Fade from './pages/Fade.svelte';
  import Helmet from './pages/Helmet.svelte';
  import Shelf from './pages/Shelf.svelte';
  import Blessing from './pages/Blessing.svelte';
  import Away from './pages/Away.svelte';
  import Homes from './pages/Homes.svelte';
  import Truck from './pages/Truck.svelte';
  import Builds from './pages/Builds.svelte';
  import Jar from './pages/Jar.svelte';
  import Both from './pages/Both.svelte';
  import Firstbible from './pages/Firstbible.svelte';
  import Growing from './pages/Growing.svelte';
  import Onebutton from './pages/Onebutton.svelte';
  import Pictures from './pages/Pictures.svelte';
  import Setup from './pages/Setup.svelte';
  import Booklets from './pages/Booklets.svelte';
  import Plain from './pages/Plain.svelte';
  import Prints from './pages/Prints.svelte';
  import Flyer from './pages/Flyer.svelte';
  import Streetcards from './pages/Streetcards.svelte';
  import Shelter from './pages/Shelter.svelte';
  import Bikes from './pages/Bikes.svelte';
  import Captain from './pages/Captain.svelte';
  import Startgroup from './pages/Startgroup.svelte';
  import Homeagain from './pages/Homeagain.svelte';
  let { page, back }: { page: string; back: () => void } = $props();
  const PAGES: Record<string, Component> = { begin: Begin, deed: Deed, house: House, teach: Teach, around: Around, check: Check, films: Films, paintings: Paintings, psalms: Psalms, scenes: Scenes, then: Then, wall: Wall, print: Print, tap: Tap, stand: Stand, kings: Kings, ark: Ark, found: Found, meanwhile: Meanwhile, week: Week, road: Road, temples: Temples, kitchen: Kitchen, seasons: Seasons, day: Day, walk: Walk, sky: Sky, tide: Tide, battles: Battles, knew: Knew, prophecy: Prophecy, silent: Silent, vault: Vault, descent: Descent, first: First, letters: Letters, answered: Answered, swap: Swap, freedom: Freedom, grief: Grief, fast: Fast, marriage: Marriage, money: Money, sabbath: Sabbath, walkpray: WalkPray, hand: Hand, altar: Altar, school: School, youth: Youth, draw: Draw, voice: Voice, tonight: Tonight, street: Street, kit: Kit, card: Card, doors: Doors, partner: Partner, ride: Ride, slip: Slip, strong: Strong, miles: Miles, year: Year, meet: Meet, log: Log, loved: Loved, tracks: Tracks, drills: Drills, twelve: Twelve, chapter: Chapter, meaning: Meaning, slips: Slips, myvoice: Myvoice, reciting: Reciting, fade: Fade, helmet: Helmet, shelf: Shelf, blessing: Blessing, away: Away, homes: Homes, truck: Truck, builds: Builds, jar: Jar, both: Both, firstbible: Firstbible, growing: Growing, onebutton: Onebutton, pictures: Pictures, setup: Setup, booklets: Booklets, plain: Plain, prints: Prints, flyer: Flyer, streetcards: Streetcards, shelter: Shelter, bikes: Bikes, captain: Captain, startgroup: Startgroup, homeagain: Homeagain };
  const info = $derived(ROOM_PAGES.find((p) => p.key === page));
  const Page = $derived(PAGES[page]);
</script>

<div class="pg rm" class:app={host.app}>
  {#if !host.link && (!host.kids || host.app)}<button class="back noprint" onclick={back}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{info ? t(WINGS[info.wing].title) : t('Back')}</button>{/if}
  {#if info && Page}
    <h1>{t(info.title)}</h1>
    {#key page}<Page />{/key}
  {:else}<h1>{t('That page is not here.')}</h1>{/if}
</div>
