DROP TABLE IF EXISTS verse_fts;
CREATE VIRTUAL TABLE verse_fts USING fts5(text, content='verse', content_rowid='id', tokenize='porter unicode61');
INSERT INTO verse_fts(verse_fts) VALUES('rebuild');
