// The prayer circle and prayer pairs: calls to worker/circle.ts and
// worker/pairs.ts (notes/BESIDE.md). The app has the same psalms and prayer
// (lib/messages/pray_panel.dart).
import { msg } from '../i18n/msg';
import { ask } from './api';

export interface Friend { id: string; name: string; colour: number }
export interface Circle {
  convo: string | null;
  people: (Friend & { state: 'in' | 'asked'; rings: boolean })[];
  asking: Friend[];
  of: Friend[];
  choices: Friend[];
  rings: boolean;
}
export interface PairWith extends Friend { request: string; changed: string; prayed: number | null }
export interface Pair { id: string; convo: string; title: string; mine: { request: string; changed: string; prayed: number | null }; with: PairWith[] }
export interface Pairs { closing: boolean; groups: { convo: string; title: string; owner: boolean; on: boolean; in: boolean; count: number }[]; pairs: Pair[] }

msg('Choose someone you already write with.');
msg('A prayer circle holds five people.');
msg('Prayer pairs are not on in this group.');
msg('At least two people have to join first.');
msg('This week’s pairs are already made.');

/** Psalms for a hard hour, a calm one and a thankful one. */
export const CIRCLE_PSALMS = [23, 27, 34, 42, 46, 62, 91, 121, 130, 139, 142];
export const CIRCLE_PRAYER = 'Lord, you are near to those whose hearts are broken. We come to you together. You know what we cannot find words for. Hold us through this hour, give us your peace, and stay with us until morning. Amen.';

/** How long the circle is rung before something else is offered. */
export const RING_SECONDS = 45;

export const circle = (method = 'GET', path = '', body?: unknown) => ask<Circle>(method, `circle${path}`, body);
export const pairs = (method = 'GET', path = '', body?: unknown) => ask<Pairs>(method, `pairs${path}`, body);

const today = (at: number) => new Date(at).toDateString();
export const prayedToday = (at: number | null) => !!at && today(at) === today(Date.now());
