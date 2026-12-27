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
  created_at: Date | string;
}

export interface GroupWithMembers extends GroupRow {
  members: { id: string; username: string }[];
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

  async get(id: string): Promise<GroupWithMembers> {
    const group = await this.db.query<GroupRow>('SELECT * FROM groups WHERE id = $1', [id]);
    if (!group.rows[0]) {
      throw new NotFoundException('Groupe introuvable');
    }
    const members = await this.db.query<{ id: string; username: string }>(
      `SELECT u.id, u.username FROM group_members gm JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = $1 ORDER BY u.username`,
      [id],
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
    { id: string; content: string; created_at: string; user_id: string; username: string; file_url: string | null; file_name: string | null }[]
  > {
    await this.assertMember(userId, groupId);
    const result = await this.db.query(
      `SELECT m.id, m.content, m.created_at, m.user_id, m.file_url, m.file_name, u.username
       FROM group_messages m JOIN users u ON u.id = m.user_id
       WHERE m.group_id = $1 ORDER BY m.created_at ASC LIMIT 200`,
      [groupId],
    );
    return result.rows.map((r) => ({
      id: r.id, content: r.content, created_at: String(r.created_at), user_id: r.user_id, username: r.username,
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
