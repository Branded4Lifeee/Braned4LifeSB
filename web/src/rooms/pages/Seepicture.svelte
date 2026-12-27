<script lang="ts">
  // A church window or a painting tells its story.
  import { host, t } from '../host';
  import Looksee from '../parts/Looksee.svelte';
</script>

<Looksee art={5} title={t('What is that window saying?')} under={t('Windows and paintings were the Bible of people who could not read. Point the camera at one.')} about="Which story or person of the Bible does this church window, painting or statue show, and how can one tell?" ask={t('Tell me its story')} file="window" />
