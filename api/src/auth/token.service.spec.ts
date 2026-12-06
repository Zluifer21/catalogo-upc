import { JwtService } from '@nestjs/jwt';
import type { AuthConfig } from '../config/auth-env';
import { TokenService } from './token.service';

const CONFIG: AuthConfig = {
  jwtSecret: 's'.repeat(40),
  jwtExpiresInSeconds: 3600,
  cookieSecure: false,
  corsOrigin: 'http://localhost:3001',
  loginRateLimit: 5,
  loginRateWindowSeconds: 60,
};
const USER = { id: 'user-1', role: 'admin' as const };

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

describe('TokenService', () => {
  const jwt = new JwtService();
  const service = new TokenService(jwt, CONFIG);

  it('issues an HS256 token with subject, role, jti and expiry', async () => {
    const { accessToken, expiresInSeconds } = await service.issue(USER);
    const header = JSON.parse(
      Buffer.from(accessToken.split('.')[0], 'base64url').toString(),
    ) as { alg: string };
    const payload = await service.verify(accessToken);

    expect(header.alg).toBe('HS256');
    expect(expiresInSeconds).toBe(3600);
    expect(payload).toMatchObject({ sub: 'user-1', role: 'admin' });
    expect(payload?.jti).toEqual(expect.any(String));
    expect(payload!.exp - payload!.iat).toBe(3600);
  });

  it('gives each token its own jti', async () => {
    const a = await service.verify((await service.issue(USER)).accessToken);
    const b = await service.verify((await service.issue(USER)).accessToken);
    expect(a?.jti).not.toBe(b?.jti);
  });

  it('rejects a token with an altered signature', async () => {
    const { accessToken } = await service.issue(USER);
    const [header, body, signature] = accessToken.split('.');
    const swapped = signature.startsWith('A') ? 'B' : 'A';
    const tampered = `${header}.${body}.${swapped}${signature.slice(1)}`;
    expect(await service.verify(tampered)).toBeNull();
  });

  it('rejects an altered payload', async () => {
    const { accessToken } = await service.issue({ ...USER, role: 'manager' });
    const [header, , signature] = accessToken.split('.');
    const forged = base64url({ sub: 'user-1', role: 'admin', exp: 9999999999 });
    expect(await service.verify(`${header}.${forged}.${signature}`)).toBeNull();
  });

  it('rejects an unsigned token with alg none', async () => {
    const token = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({
      sub: 'user-1',
      role: 'admin',
      exp: 9999999999,
    })}.`;
    expect(await service.verify(token)).toBeNull();
  });

  it('rejects a token signed with another secret', async () => {
    const foreign = await jwt.signAsync(
      { role: 'admin' },
      { secret: 'other-secret-other-secret-other-secret', subject: 'user-1' },
    );
    expect(await service.verify(foreign)).toBeNull();
  });

  it('rejects a token signed with another algorithm', async () => {
    const foreign = await jwt.signAsync(
      { role: 'admin' },
      { secret: CONFIG.jwtSecret, algorithm: 'HS512', subject: 'user-1' },
    );
    expect(await service.verify(foreign)).toBeNull();
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync(
      { role: 'admin' },
      { secret: CONFIG.jwtSecret, subject: 'user-1', expiresIn: -10 },
    );
    expect(await service.verify(expired)).toBeNull();
  });

  it('rejects text that is not a token', async () => {
    expect(await service.verify('')).toBeNull();
    expect(await service.verify('not-a-token')).toBeNull();
  });

  it('rejects a valid signature without a subject', async () => {
    const noSubject = await jwt.signAsync(
      { role: 'admin' },
      { secret: CONFIG.jwtSecret },
    );
    expect(await service.verify(noSubject)).toBeNull();
  });
});
