import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BACKEND_DIR, loadConfig, loadDatabaseUrl } from '../src/config.js';

describe('BACKEND_DIR', () => {
  // Alle übrigen Tests rechnen mit BACKEND_DIR. Dieser Test prüft den Wert selbst.
  it('zeigt auf den Ordner backend', () => {
    const packageJson = JSON.parse(readFileSync(join(BACKEND_DIR, 'package.json'), 'utf8'));

    expect(packageJson.name).toBe('backend');
  });
});

describe('loadConfig', () => {
  describe('port', () => {
    it('liest den Port aus der Umgebung', () => {
      expect(loadConfig({ PORT: '4000' }).port).toBe(4000);
    });

    it('nimmt ohne Angabe den Standardport 3000', () => {
      expect(loadConfig({}).port).toBe(3000);
    });

    it('nimmt bei leerem Wert den Standardport 3000', () => {
      expect(loadConfig({ PORT: '' }).port).toBe(3000);
    });

    it.each(['abc', '0', '65536', '3000.5'])('bricht bei ungültigem Port "%s" mit klarer Meldung ab', (port) => {
      expect(() => loadConfig({ PORT: port })).toThrow(`PORT muss eine ganze Zahl von 1 bis 65535 sein, erhalten: "${port}".`);
    });
  });

  describe('databaseUrl', () => {
    it('nimmt ohne Angabe die Datei prisma/dev.db im Backend', () => {
      expect(loadConfig({}).databaseUrl).toBe(`file:${resolve(BACKEND_DIR, 'prisma/dev.db')}`);
    });

    it('nimmt bei leerem Wert die Standarddatei', () => {
      expect(loadConfig({ DATABASE_URL: '  ' }).databaseUrl).toBe(`file:${resolve(BACKEND_DIR, 'prisma/dev.db')}`);
    });

    it('löst einen relativen Pfad vom Backend-Ordner aus auf, nicht vom aktuellen Ordner', () => {
      expect(loadConfig({ DATABASE_URL: 'file:./data/demo.db' }).databaseUrl).toBe(
        `file:${resolve(BACKEND_DIR, 'data/demo.db')}`,
      );
    });

    it('übernimmt einen absoluten Pfad unverändert', () => {
      const absolutePath = resolve(BACKEND_DIR, '..', 'andere.db');

      expect(loadConfig({ DATABASE_URL: `file:${absolutePath}` }).databaseUrl).toBe(`file:${absolutePath}`);
    });

    it.each(['postgresql://localhost/zeiterfassung', 'dev.db', 'file:'])(
      'bricht bei ungültiger Adresse "%s" mit klarer Meldung ab',
      (url) => {
        expect(() => loadConfig({ DATABASE_URL: url })).toThrow(
          `DATABASE_URL muss auf eine SQLite-Datei zeigen, zum Beispiel "file:./prisma/dev.db", erhalten: "${url}".`,
        );
      },
    );
  });

  describe('loadDatabaseUrl', () => {
    it('liest nur die Datenbank und übergeht einen ungültigen Port', () => {
      expect(loadDatabaseUrl({ PORT: 'abc', DATABASE_URL: 'file:./x.db' })).toBe(`file:${resolve(BACKEND_DIR, 'x.db')}`);
    });
  });
});
