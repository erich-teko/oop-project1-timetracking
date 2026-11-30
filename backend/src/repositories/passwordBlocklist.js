import { readFileSync } from 'node:fs'

const COMMENT_PREFIX = '#';

/** Mitgelieferte Sperrlisten (FR-05). Quelle und Lizenz: backend/data/. */
export const BLOCKLIST_FILES = [
	new URL('../../data/common-passwords.txt', import.meta.url),
	new URL('../../data/blocked-passwords.txt', import.meta.url),
]

/**
 * Liest Sperrlisten mit einem Passwort pro Zeile.
 * Leere Zeilen und Zeilen mit # am Anfang werden übersprungen.
 * @param {Array<string | URL>} files
 * @returns {string[]}
 */
export function loadPasswordBlocklist(files) {
	const entries = [];

	for (const file of files) {
		const text = readFileSync(file, 'utf8');
		for (const line of text.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (trimmed === '' || trimmed.startsWith(COMMENT_PREFIX)) {
				continue
			}
			entries.push(trimmed);
		}
	}

	return entries;
}
