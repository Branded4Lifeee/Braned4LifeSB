<script lang="ts">
  // One real leather Bible, passed from rider to rider, and a map that follows it.
  import { t } from '../host';
  import Passed from '../parts/Passed.svelte';
</script>

<Passed kind="bible" path="riders/roadbible" art={46} words={{
  head: t('One Bible, a hundred saddlebags'),
  under: t('Take a good leather Bible. Glue the code inside the cover, underline your verse, and give it to the next rider. The map follows it.'),
  name: t('What do you call this Bible?'),
  hint: t('The brown one'),
  first: t('You are the first one to carry it'),
  start: t('Send it on its way'),
  here: t('It is with me now'),
  send: t('One Bible is going from rider to rider. This is where it has been.'),
  found: t('I have it now'),
  next: t('Which verse did you underline, and why?'),
  print: t('This Bible is on the road. Scan the code, say where it is, underline the verse that carried you, and hand it to the next one.'),
  safe: t('Keep it a month or so, then give it to someone who needs it. If it stops somewhere, maybe that is where it was going.'),
}} />
