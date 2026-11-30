import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BLOCKLIST_FILES, loadPasswordBlocklist } from '../../src/repositories/passwordBlocklist.js';

describe('Passwort-Sperrliste', () => {
  const tempFolders = [];

  afterEach(() => {
    for (const folder of tempFolders.splice(0)) {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  /** Schreibt den Inhalt in eine eigene Datei in einem temporären Ordner. */
  function writeTempFile(content) {
    const folder = mkdtempSync(join(tmpdir(), 'blocklist-'));
    tempFolders.push(folder);
    const path = join(folder, 'list.txt');
    writeFileSync(path, content);
    return path;
  }

  it('FR-05: liest ein Passwort pro Zeile', () => {
    const path = writeTempFile('abc\ndef\n');

    expect(loadPasswordBlocklist([path])).toEqual(['abc', 'def']);
  });

  it('FR-05: überspringt Leerzeilen und Kommentare', () => {
    const path = writeTempFile('# Kommentar\n\nabc\n');

    expect(loadPasswordBlocklist([path])).toEqual(['abc']);
  });

  it('FR-05: versteht Windows-Zeilenenden', () => {
    const path = writeTempFile('abc\r\ndef\r\n');

    expect(loadPasswordBlocklist([path])).toEqual(['abc', 'def']);
  });

  it('FR-05: liest mehrere Dateien', () => {
    const first = writeTempFile('abc\n');
    const second = writeTempFile('def\n');

    expect(loadPasswordBlocklist([first, second])).toEqual(['abc', 'def']);
  });

  it('FR-05: die mitgelieferte Liste enthält die 10 000 häufigsten Passwörter', () => {
    const blocklist = loadPasswordBlocklist(BLOCKLIST_FILES);

    expect(blocklist.length).toBeGreaterThanOrEqual(10000);
    expect(blocklist).toContain('password');
  });

  it('AK-01.5: die mitgelieferte Liste enthält "passwort1234"', () => {
    const blocklist = loadPasswordBlocklist(BLOCKLIST_FILES);

    expect(blocklist).toContain('passwort1234');
  });
});