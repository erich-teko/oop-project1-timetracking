import { AuthenticationError } from '../../domain/errors/AuthenticationError.js';
import { SESSION_COOKIE_NAME } from '../sessionCookie.js';

const NOT_AUTHENTICATED = 'Bitte zuerst anmelden.';

/**
 * Lässt nur angemeldete Anfragen durch (US-04, NFR-06).
 * Liest das Token aus dem Cookie und setzt req.userId.
 * Ersetzt createDemoUserMiddleware.
 * @param {{ tokenService: TokenService }} dependencies
 */
export function createAuthenticationMiddleware({ tokenService }) {
	return (req, res, next) => {
		let token;
		if (req.cookies) {
			token = req.cookies[SESSION_COOKIE_NAME];
		}

		const userId = tokenService.verify(token);
		if (userId === null) {
			next(new AuthenticationError(NOT_AUTHENTICATED));
			return;
		}

		req.userId = userId;
		next();
	};
}
