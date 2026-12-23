<script lang="ts">
  import { msg } from '../host';
  import steps from '../content/first.json';
  import Course from '../parts/Course.svelte';
</script>
<Course id="first" {steps} art={[75, 57, 63, 78, 64, 92, 82, 31, 91, 93]} start={msg('You said yes to Jesus, or you are thinking about it. Start here.')} end={msg('Thirty days. This is not the end of a course, it is the start of a life. Next: find a church, and read the Gospel of John again.')} />
