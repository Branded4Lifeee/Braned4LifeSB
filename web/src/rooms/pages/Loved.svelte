<script lang="ts">
  // For the people who love someone who is still using.
  import { host, msg, t } from '../host';
  import steps from '../content/soberfamily.json';
  import Course from '../parts/Course.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
</script>

<Course id="soberfamily" {steps} art={[82, 58, 63, 88, 57]} start={msg('You love someone who is still using. This is for you.')} end={msg('Three weeks. Keep the limits, keep the door, keep your own life. And keep going to a room of your own.')}>
  {#snippet before()}
    <HelpFirst country={host.country} />
    <div class="warn"><h3>{t('If someone is in danger now')}</h3>
      <p>{t('Blue lips, slow or no breathing, or someone you cannot wake: call an ambulance now, give naloxone if you have it, and stay with them.')}</p>
      <p>{t('If you or a child may be hurt, leave first. You can love someone from somewhere safe.')}</p>
      <p>{t('Someone who drinks every day should not stop all at once without a doctor.')}</p></div>
    <div class="doors"><a class="btn" href="https://al-anon.org/al-anon-meetings/find-an-al-anon-meeting/" target="_blank" rel="noopener">{t('Find an Al-Anon meeting')}</a><a class="btn" href="https://www.nar-anon.org/find-a-meeting" target="_blank" rel="noopener">{t('Find a Nar-Anon meeting')}</a></div>
    <p class="note">{t('What you write here stays on this device. It is not in your backup, and no one is told.')}</p>
  {/snippet}
</Course>

<style>
  .warn p { margin: 0 0 10px; }
  .doors { display: flex; flex-wrap: wrap; gap: 10px; margin: 12px 0; }
  .doors a { flex: 1 1 220px; }
</style>
