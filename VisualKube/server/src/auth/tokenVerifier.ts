import { OAuth2Client } from 'google-auth-library';

export interface VerifiedIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

/** Verifies a Google ID token (GIS credential). Swappable for tests. */
export interface TokenVerifier {
  verify(credential: string): Promise<VerifiedIdentity>;
}

export class InvalidTokenError extends Error {}

export class GoogleTokenVerifier implements TokenVerifier {
  private readonly client: OAuth2Client;
  constructor(private readonly clientId: string) {
    this.client = new OAuth2Client(clientId);
  }

  async verify(credential: string): Promise<VerifiedIdentity> {
    if (!this.clientId) throw new InvalidTokenError('GOOGLE_CLIENT_ID is not configured');
    let payload;
    try {
      const ticket = await this.client.verifyIdToken({ idToken: credential, audience: this.clientId });
      payload = ticket.getPayload();
    } catch (err) {
      throw new InvalidTokenError((err as Error).message);
    }
    if (!payload?.sub || !payload.email) throw new InvalidTokenError('token payload missing sub/email');
    return {
      sub: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      name: payload.name ?? payload.email.split('@')[0] ?? 'user',
      picture: payload.picture ?? null,
    };
  }
}
