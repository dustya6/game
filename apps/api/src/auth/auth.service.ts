import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthTokens, User } from '@gamers-hub/shared-types';
import { DatabaseService } from '../database/database.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

interface UserRow {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  avatar_url: string | null;
  bio: string;
  is_premium: boolean;
  premium_until: Date | string | null;
  status: string;
  created_at: Date | string;
  updated_at: Date | string;
}

interface RefreshTokenRow {
  id: string;
  token_hash: string;
  revoked: boolean;
  expires_at: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokens> {
    const existing = await this.db.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [dto.email.toLowerCase(), dto.username],
    );
    if (existing.rowCount && existing.rowCount > 0) {
      throw new ConflictException('Email ou pseudo déjà utilisé');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const inserted = await this.db.query<UserRow>(
      `INSERT INTO users (email, username, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, username, avatar_url, bio, is_premium, premium_until, status, created_at, updated_at, password_hash`,
      [dto.email.toLowerCase(), dto.username, passwordHash],
    );
    return this.issueTokens(inserted.rows[0]);
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const result = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE email = $1',
      [dto.email.toLowerCase()],
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(dto.password, user.password_hash))) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: { sub: string; username: string };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
      });
    } catch {
      throw new UnauthorizedException('Refresh token invalide');
    }
    const stored = await this.db.query<RefreshTokenRow>(
      `SELECT id, token_hash, revoked, expires_at FROM refresh_tokens
       WHERE user_id = $1 AND revoked = FALSE AND expires_at > now()`,
      [payload.sub],
    );
    const matches = await Promise.all(
      stored.rows.map(async (row) => (await bcrypt.compare(refreshToken, row.token_hash)) ? row : null),
    );
    if (!matches.some((row) => row !== null)) {
      throw new UnauthorizedException('Refresh token inconnu ou expiré');
    }
    await this.db.query('UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1', [payload.sub]);
    const user = await this.db.query<UserRow>('SELECT * FROM users WHERE id = $1', [payload.sub]);
    if (!user.rows[0]) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }
    return this.issueTokens(user.rows[0]);
  }

  async logout(userId: string): Promise<void> {
    await this.db.query('UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1', [userId]);
  }

  async me(userId: string): Promise<Omit<User, 'password_hash'>> {
    const result = await this.db.query<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!result.rows[0]) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }
    return this.toPublicUser(result.rows[0]);
  }

  private async issueTokens(user: UserRow): Promise<AuthTokens> {
    const payload = { sub: user.id, username: user.username };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
      expiresIn: '15m',
    });
    const refreshToken = await this.jwtService.signAsync(
      { ...payload, jti: `${user.id}-${Date.now()}` },
      {
        secret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
        expiresIn: '30d',
      },
    );
    const tokenHash = await bcrypt.hash(refreshToken, 10);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.db.query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, tokenHash, expiresAt],
    );
    return { accessToken, refreshToken };
  }

  private toPublicUser(row: UserRow): Omit<User, 'password_hash'> {
    return {
      id: row.id,
      email: row.email,
      username: row.username,
      avatarUrl: row.avatar_url,
      bio: row.bio ?? "",
      isPremium: row.is_premium,
      premiumUntil: row.premium_until ? String(row.premium_until) : null,
      status: row.status as User['status'],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}
