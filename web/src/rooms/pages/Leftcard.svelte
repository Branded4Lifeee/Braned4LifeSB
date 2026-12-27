<script lang="ts">
  // A card hidden on the road. Whoever finds it hears the story on it, adds
  // theirs, and hides it again.
  import { t } from '../host';
  import Passed from '../parts/Passed.svelte';
</script>

<Passed kind="card" path="riders/leftcard" art={78} words={{
  head: t('Leave your story where someone will find it'),
  under: t('Put it on a tap card or a sticker. Hide it at a gas pump, a trailhead, a diner. Whoever finds it hears you, adds theirs, and hides it again.'),
  name: t('What do you call the card?'),
  hint: t('The one from mile marker 88'),
  first: t('Tell your story first'),
  start: t('Put my story on it'),
  here: t('Add mine'),
  send: t('A card is out on the road. This is where it has been.'),
  found: t('I found it'),
  next: t('What did God do for you?'),
  print: t('You found this for a reason. Scan it, hear who had it before you, add your story, and hide it again.'),
  safe: t('Say no last names, phone numbers or addresses. Hide it only where you may go, and never on a grave or on someone’s door.'),
}} />
