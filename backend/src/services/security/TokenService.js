import jwt from 'jsonwebtoken';

const MILLISECONDS_PER_SECOND = 1000;
const SESSION_SECONDS = 8 * 60 * 60;
const MIN_SECRET_LENGTH = 32;
const ALGORITHM = 'HS256';

/** Stellt Sitzungs-Tokens aus und prüft sie (NFR-05). */
export class TokenService {
	#secret;
	#clock;

	constructor({ secret, clock }) {
		if (typeof secret !== 'string' || secret.length < MIN_SECRET_LENGTH) {
			throw new RangeError(
				`Das Geheimnis für Tokens muss mindestens ${MIN_SECRET_LENGTH} Zeichen lang sein.`,
			);
		}

		this.#secret = secret;
		this.#clock = clock;
	}

	get lifetimeMs() {
		return SESSION_SECONDS * MILLISECONDS_PER_SECOND;
	}

	issue(userId) {
		return jwt.sign(
			{ sub: String(userId), iat: this.#nowInSeconds() },
			this.#secret,
			{ algorithm: ALGORITHM, expiresIn: SESSION_SECONDS },
		);
	}

	verify(token) {
		try {
			const payload = jwt.verify(token, this.#secret, {
				algorithms: [ALGORITHM],
				clockTimestamp: this.#nowInSeconds(),
			});
			return Number(payload.sub);
		} catch (error) {
			if (error instanceof jwt.JsonWebTokenError) {
				return null;
			}
			throw error;
		}
	}

	#nowInSeconds() {
		return Math.floor(this.#clock.now().getTime() / MILLISECONDS_PER_SECOND);
	}
}