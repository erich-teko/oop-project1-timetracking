import { Router } from 'express';
import { SESSION_COOKIE_NAME, sessionCookieOptions } from '../sessionCookie.js';

const CREATED = 201;
const NO_CONTENT = 204;

/**
 * Endpunkte für Benutzerkonten und Sitzungen (US-01 bis US-03).
 * @param {{ registrationService, loginService, tokenService, authenticate }} dependencies
 *   Middleware aus createAuthenticationMiddleware
 */
export function createAuthRouter({ registrationService, loginService, tokenService, authenticate }) {
	const router = Router();
    function startSession(res, user) {
		const token = tokenService.issue(user.id);
		res.cookie(SESSION_COOKIE_NAME, token, sessionCookieOptions(tokenService.lifetimeMs));
	}
    
	router.post('/register', async (req, res) => {
		const { username, password } = credentialsFrom(req);
		const user = await registrationService.register({ username, password });
		startSession(res, user);
		res.status(CREATED).json(toUserResponse(user));
	})

	router.post('/login', async (req, res) => {
		const { username, password } = credentialsFrom(req);
		const user = await loginService.login({ username, password });
		startSession(res, user);
		res.json(toUserResponse(user));
	})

	router.post('/logout', (req, res) => {
		res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions(tokenService.lifetimeMs));
		res.status(NO_CONTENT).end();
	})

	router.get('/me', authenticate, (req, res) => {
		res.json({ id: req.userId });
	})

	return router;

	
}

function credentialsFrom(req) {
	if (req.body === undefined) {
		return {};
	}
	return req.body;
}

function toUserResponse(user) {
	return { id: user.id, username: user.username.value };
}
