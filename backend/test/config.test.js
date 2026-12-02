import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

// Gültige Grundeinstellungen, damit jeder Test nur seinen eigenen Wert prüft.
const BASE_ENV = { JWT_SECRET: 'test-geheimnis-mit-mindestens-32-zeichen' };

const MISSING_SECRET = 'JWT_SECRET fehlt. Bitte in backend/.env setzen, siehe .env.example.';

describe('loadConfig', () => {
  it('liest den Port aus der Umgebung', () => {
    expect(loadConfig({ ...BASE_ENV, PORT: '4000' }).port).toBe(4000);
  });

  it('nimmt ohne Angabe den Standardport 3000', () => {
    expect(loadConfig({ ...BASE_ENV }).port).toBe(3000);
  });

  it('nimmt bei leerem Wert den Standardport 3000', () => {
    expect(loadConfig({ ...BASE_ENV, PORT: '' }).port).toBe(3000);
  });

  it.each(['abc', '0', '65536', '3000.5'])('bricht bei ungültigem Port "%s" mit klarer Meldung ab', (port) => {
    expect(() => loadConfig({ ...BASE_ENV, PORT: port })).toThrow(`PORT muss eine ganze Zahl von 1 bis 65535 sein, erhalten: "${port}".`);
  });

  it('NFR-05: liest das Geheimnis für Tokens aus JWT_SECRET', () => {
    expect(loadConfig({ ...BASE_ENV }).tokenSecret).toBe(BASE_ENV.JWT_SECRET);
  });

  it('NFR-05: bricht ohne JWT_SECRET mit klarer Meldung ab', () => {
    expect(() => loadConfig({})).toThrow(MISSING_SECRET);
  });

  it('NFR-05: bricht bei leerem JWT_SECRET ab', () => {
    expect(() => loadConfig({ JWT_SECRET: ' ' })).toThrow(MISSING_SECRET);
  });
});