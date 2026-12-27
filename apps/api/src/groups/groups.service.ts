import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

interface GroupRow {
  id: string;
  name: string;
  owner_id: string;
  photo_url: string | null;
  created_at: Date | string;
}

export interface GroupWithMembers extends GroupRow {
  members: { id: string; username: string; avatar_url?: string | null }[];
}

@Injectable()
export class GroupsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async create(ownerId: string, name: string): Promise<GroupWithMembers> {
    const inserted = await this.db.query<GroupRow>(
      'INSERT INTO groups (name, owner_id) VALUES ($1, $2) RETURNING *',
      [name, ownerId],
    );
    const group = inserted.rows[0];
    await this.db.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [group.id, ownerId]);
    return this.get(group.id);
  }

  async listMine(userId: string): Promise<GroupWithMembers[]> {
    const result = await this.db.query<GroupRow>(
      `SELECT g.* FROM groups g JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = $1 ORDER BY g.created_at DESC`,
      [userId],
    );
    return Promise.all(result.rows.map((row) => this.get(row.id)));
  }

  async updateGroup(userId: string, groupId: string, name?: string, photoUrl?: string | null): Promise<GroupWithMembers> {
    const group = await this.db.query<GroupRow & { photo_url: string | null }>('SELECT * FROM groups WHERE id = $1', [groupId]);
    if (!group.rows[0]) throw new NotFoundException('Groupe introuvable');
    if (group.rows[0].owner_id !== userId) {
      throw new ForbiddenException('Seul le chef du groupe peut modifier les réglages');
    }
    await this.db.query(
      'UPDATE groups SET name = COALESCE($2, name), photo_url = COALESCE($3, photo_url) WHERE id = $1',
      [groupId, name ?? null, photoUrl ?? null],
    );
    await this.notifyMembers(groupId);
    return this.get(groupId);
  }

  async setGroupPhoto(userId: string, groupId: string, url: string): Promise<GroupWithMembers> {
    return this.updateGroup(userId, groupId, undefined, url);
  }

  async get(groupId: string): Promise<GroupWithMembers> {
    const group = await this.db.query<GroupRow & { photo_url: string | null }>('SELECT * FROM groups WHERE id = $1', [groupId]);
    if (!group.rows[0]) {
      throw new NotFoundException('Groupe introuvable');
    }
    const members = await this.db.query<{ id: string; username: string; avatar_url: string | null }>(
      `SELECT u.id, u.username, u.avatar_url FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       JOIN groups g ON g.id = gm.group_id
       WHERE gm.group_id = $1
       ORDER BY CASE WHEN gm.user_id = g.owner_id THEN 0 ELSE 1 END, u.username`,
      [groupId],
    );
    return { ...group.rows[0], members: members.rows };
  }

  private async assertMember(userId: string, groupId: string): Promise<GroupRow> {
    const group = await this.db.query<GroupRow>('SELECT * FROM groups WHERE id = $1', [groupId]);
    if (!group.rows[0]) throw new NotFoundException('Groupe introuvable');
    const member = await this.db.query(
      'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, userId],
    );
    if (!member.rows[0]) throw new ForbiddenException('Tu n\'es pas membre de ce groupe');
    return group.rows[0];
  }

  async addMember(userId: string, groupId: string, targetId: string): Promise<GroupWithMembers> {
    const group = await this.assertMember(userId, groupId);
    const target = await this.db.query<{ id: string; username: string }>('SELECT id, username FROM users WHERE id = $1', [targetId]);
    if (!target.rows[0]) throw new NotFoundException('Utilisateur introuvable');
    const existing = await this.db.query(
      'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, targetId],
    );
    if (existing.rows[0]) throw new BadRequestException('Déjà membre du groupe');
    await this.db.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [groupId, targetId]);
    this.realtime.emitToUser(targetId, 'group:invite', { groupId, name: group.name });
    await this.notifyMembers(groupId);
    return this.get(groupId);
  }

  async removeMember(userId: string, groupId: string, targetId: string): Promise<GroupWithMembers> {
    const group = await this.db.query<GroupRow>('SELECT * FROM groups WHERE id = $1', [groupId]);
    if (!group.rows[0]) throw new NotFoundException('Groupe introuvable');
    if (group.rows[0].owner_id !== userId && targetId !== userId) {
      throw new ForbiddenException('Seul le propriétaire peut retirer un membre');
    }
    await this.db.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, targetId]);
    await this.notifyMembers(groupId);
    return this.get(groupId);
  }

  async remove(userId: string, groupId: string): Promise<void> {
    const group = await this.db.query<GroupRow>('SELECT * FROM groups WHERE id = $1', [groupId]);
    if (!group.rows[0]) throw new NotFoundException('Groupe introuvable');
    if (group.rows[0].owner_id !== userId) throw new ForbiddenException('Seul le propriétaire peut supprimer');
    await this.db.query('DELETE FROM groups WHERE id = $1', [groupId]);
  }

  async listMessages(groupId: string, userId: string): Promise<
    { id: string; content: string; created_at: string; user_id: string; username: string; avatar_url: string | null; file_url: string | null; file_name: string | null }[]
  > {
    await this.assertMember(userId, groupId);
    const result = await this.db.query(
      `SELECT m.id, m.content, m.created_at, m.user_id, m.file_url, m.file_name, u.username, u.avatar_url
       FROM group_messages m JOIN users u ON u.id = m.user_id
       WHERE m.group_id = $1 ORDER BY m.created_at ASC LIMIT 200`,
      [groupId],
    );
    return result.rows.map((r) => ({
      id: r.id, content: r.content, created_at: String(r.created_at), user_id: r.user_id, username: r.username, avatar_url: r.avatar_url ?? null,
      file_url: r.file_url ?? null, file_name: r.file_name ?? null,
    }));
  }

  async addMessage(groupId: string, userId: string, content: string): Promise<void> {
    await this.assertMember(userId, groupId);
    const trimmed = content.trim();
    if (!trimmed) throw new BadRequestException('Message vide');
    await this.db.query(
      'INSERT INTO group_messages (group_id, user_id, content) VALUES ($1, $2, $3)',
      [groupId, userId, trimmed],
    );
    const members = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM group_members WHERE group_id = $1',
      [groupId],
    );
    const me = await this.db.query<{ username: string }>('SELECT username FROM users WHERE id = $1', [userId]);
    for (const m of members.rows) {
      this.realtime.emitToUser(m.user_id, 'group:message', {
        groupId,
        username: me.rows[0]?.username,
        content: trimmed,
      });
    }
  }

  async addFileMessage(groupId: string, userId: string, fileUrl: string, fileName: string): Promise<void> {
    await this.assertMember(userId, groupId);
    await this.db.query(
      'INSERT INTO group_messages (group_id, user_id, content, file_url, file_name) VALUES ($1, $2, $3, $4, $5)',
      [groupId, userId, fileName, fileUrl, fileName],
    );
    const members = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM group_members WHERE group_id = $1',
      [groupId],
    );
    const me = await this.db.query<{ username: string }>('SELECT username FROM users WHERE id = $1', [userId]);
    for (const m of members.rows) {
      this.realtime.emitToUser(m.user_id, 'group:message', {
        groupId,
        username: me.rows[0]?.username,
        content: '',
        fileUrl,
        fileName,
      });
    }
  }

  async createPoll(groupId: string, userId: string, question: string, options: string[]): Promise<void> {
    await this.assertMember(userId, groupId);
    const poll = await this.db.query<{ id: string }>(
      'INSERT INTO polls (group_id, user_id, question) VALUES ($1, $2, $3) RETURNING id',
      [groupId, userId, question.trim()],
    );
    const pollId = poll.rows[0].id;
    for (const label of options) {
      if (label.trim()) {
        await this.db.query('INSERT INTO poll_options (poll_id, label) VALUES ($1, $2)', [pollId, label.trim()]);
      }
    }
    await this.broadcastPoll(groupId);
  }

  async listPolls(groupId: string, userId: string): Promise<unknown[]> {
    await this.assertMember(userId, groupId);
    const polls = await this.db.query(
      `SELECT p.id, p.question, p.created_at, u.username, u.avatar_url FROM polls p JOIN users u ON u.id = p.user_id
       WHERE p.group_id = $1 ORDER BY p.created_at ASC LIMIT 100`,
      [groupId],
    );
    const result = [];
    for (const p of polls.rows) {
      const options = await this.db.query(
        `SELECT o.id, o.label, COUNT(v.user_id)::int AS votes,
                MAX(CASE WHEN v.user_id = $2 THEN 1 ELSE 0 END)::int AS mine
         FROM poll_options o LEFT JOIN poll_votes v ON v.option_id = o.id
         WHERE o.poll_id = $1 GROUP BY o.id, o.label ORDER BY o.id`,
        [p.id, userId],
      );
      result.push({ ...p, created_at: String(p.created_at), options: options.rows });
    }
    return result;
  }

  async vote(pollId: string, userId: string, optionId: string): Promise<void> {
    const opt = await this.db.query<{ poll_id: string }>('SELECT poll_id FROM poll_options WHERE id = $1', [optionId]);
    if (!opt.rows[0] || opt.rows[0].poll_id !== pollId) {
      throw new BadRequestException('Option invalide');
    }
    const poll = await this.db.query<{ group_id: string }>('SELECT group_id FROM polls WHERE id = $1', [pollId]);
    if (!poll.rows[0]) throw new NotFoundException('Sondage introuvable');
    await this.assertMember(userId, poll.rows[0].group_id);
    await this.db.query(
      `INSERT INTO poll_votes (poll_id, option_id, user_id) VALUES ($1, $2, $3)
       ON CONFLICT (poll_id, user_id) DO UPDATE SET option_id = $2`,
      [pollId, optionId, userId],
    );
    await this.broadcastPoll(poll.rows[0].group_id);
  }

  private async broadcastPoll(groupId: string): Promise<void> {
    const members = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM group_members WHERE group_id = $1',
      [groupId],
    );
    for (const m of members.rows) {
      this.realtime.emitToUser(m.user_id, 'group:poll', { groupId });
    }
  }

  private async notifyMembers(groupId: string): Promise<void> {
    const members = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM group_members WHERE group_id = $1',
      [groupId],
    );
    for (const m of members.rows) {
      this.realtime.emitToUser(m.user_id, 'group:updated', { groupId });
    }
  }
}
