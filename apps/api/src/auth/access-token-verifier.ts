export interface VerifiedAccessToken {
  accountId: string;
}

export interface AccessTokenVerifier {
  verifyAccessToken(token: string): Promise<VerifiedAccessToken | null>;
}
