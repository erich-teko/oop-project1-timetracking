/** Name des Cookies, das das Sitzungs-Token trägt (NFR-05). */
export const SESSION_COOKIE_NAME = 'session';

/**
 * Einstellungen für das Sitzungs-Cookie (NFR-05).
 * @param {number} maxAgeMs Gültigkeit in Millisekunden, gleich lang wie das Token
 */
export function sessionCookieOptions(maxAgeMs) {
	return { httpOnly: true, sameSite: 'strict', path: '/', maxAge: maxAgeMs };
}
