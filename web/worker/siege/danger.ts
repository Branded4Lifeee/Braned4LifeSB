// Words that suggest someone may be in danger, in every language of the site.
import { needsUrgentHelp } from '../../src/lib/feelings';

/** Other languages' words for danger, beside the English of needsUrgentHelp. */
const DANGER = /suicid|selbstmord|mich umbringen|nicht mehr leben|quitarme la vida|matarme|me tuer|en finir|uccidermi|farla finita|tự tử|muốn chết|không muốn sống/i;

export const inDangerText = (text: string) => needsUrgentHelp(text) || DANGER.test(text);
