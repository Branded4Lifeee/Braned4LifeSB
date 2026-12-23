-- Photos, videos, GIFs, link previews and calls in messages (worker/media.ts,
-- worker/calls.ts, notes/MESSAGING.md).

-- A picture, GIF or video sent with a message: its R2 key (media/<convo>/<random>),
-- what it is, and its size so the chat can keep room for it before it loads.
ALTER TABLE convo_messages ADD COLUMN media TEXT;
ALTER TABLE convo_messages ADD COLUMN media_kind TEXT;      -- 'image', 'gif' or 'video'
ALTER TABLE convo_messages ADD COLUMN media_w INTEGER;
ALTER TABLE convo_messages ADD COLUMN media_h INTEGER;
-- The first link in a message, looked up when sent: JSON {url, title, about, site, image}.
ALTER TABLE convo_messages ADD COLUMN link TEXT;
-- A call shown in the conversation: JSON {video, seconds, missed}.
ALTER TABLE convo_messages ADD COLUMN call TEXT;

-- A call going on now in a conversation, so the others are rung and can join.
CREATE TABLE calls (
  convo TEXT PRIMARY KEY REFERENCES convos(id) ON DELETE CASCADE,
  by TEXT NOT NULL,              -- who started it
  video INTEGER NOT NULL,        -- 1 for a video call
  started INTEGER NOT NULL,
  answered INTEGER,              -- when a second person joined
  seen INTEGER NOT NULL          -- last word from the call room; a call silent for 2 minutes is over
);
