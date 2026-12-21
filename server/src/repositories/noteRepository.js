/** Data-access layer for `notes`, `tags` and `note_tags`. All queries are scoped to a user id. */
export const mapNote = (row) => row && ({
  id: row.id,
  userId: row.user_id,
  title: row.title,
  content: row.content,
  excerpt: (row.plain_text || '').slice(0, 220),
  color: row.color,
  isPinned: Boolean(row.is_pinned),
  tags: row.tags ? String(row.tags).split(',').filter(Boolean).sort() : [],
  wordCount: row.plain_text ? row.plain_text.split(/\s+/).filter(Boolean).length : 0,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const SORTS = { updated: 'n.updated_at DESC', created: 'n.created_at DESC', title: 'n.title ASC' };

const BASE_SELECT = `
  SELECT n.*, GROUP_CONCAT(DISTINCT t.name ORDER BY t.name) AS tags
  FROM notes n
  LEFT JOIN note_tags nt ON nt.note_id = n.id
  LEFT JOIN tags t ON t.id = nt.tag_id`;

export const createNoteRepository = ({ db }) => {
  const syncTags = async (conn, userId, noteId, tags) => {
    await conn.execute('DELETE FROM note_tags WHERE note_id = :noteId', { noteId });
    for (const name of tags) {
      await conn.execute('INSERT IGNORE INTO tags (user_id, name) VALUES (:userId, :name)', { userId, name });
      await conn.execute(
        `INSERT IGNORE INTO note_tags (note_id, tag_id)
         SELECT :noteId, id FROM tags WHERE user_id = :userId AND name = :name`,
        { noteId, userId, name },
      );
    }
  };

  /** Runs fn inside a transaction when the pool supports it (falls back to the pool in unit tests). */
  const inTransaction = async (fn) => {
    if (typeof db.getConnection !== 'function') return fn(db);
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  };

  return {
    async findAllByUser(userId, { search, tag, pinned, sort = 'updated' } = {}) {
      const where = ['n.user_id = :userId'];
      const params = { userId };
      if (search) {
        where.push('(n.title LIKE :search OR n.plain_text LIKE :search)');
        params.search = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      }
      if (pinned !== undefined) {
        where.push('n.is_pinned = :pinned');
        params.pinned = pinned ? 1 : 0;
      }
      if (tag) {
        where.push(`EXISTS (SELECT 1 FROM note_tags nt2 JOIN tags t2 ON t2.id = nt2.tag_id
                    WHERE nt2.note_id = n.id AND t2.name = :tag)`);
        params.tag = tag;
      }
      const sql = `${BASE_SELECT} WHERE ${where.join(' AND ')} GROUP BY n.id ORDER BY n.is_pinned DESC, ${SORTS[sort] || SORTS.updated}`;
      const [rows] = await db.execute(sql, params);
      return rows.map(mapNote);
    },

    async findById(userId, id) {
      const [rows] = await db.execute(`${BASE_SELECT} WHERE n.id = :id AND n.user_id = :userId GROUP BY n.id`, { id, userId });
      return mapNote(rows[0]) || null;
    },

    async create(userId, note) {
      const id = await inTransaction(async (conn) => {
        const [result] = await conn.execute(
          `INSERT INTO notes (user_id, title, content, plain_text, color, is_pinned)
           VALUES (:userId, :title, :content, :plainText, :color, :isPinned)`,
          { userId, title: note.title, content: note.content, plainText: note.plainText, color: note.color, isPinned: note.isPinned ? 1 : 0 },
        );
        await syncTags(conn, userId, result.insertId, note.tags || []);
        return result.insertId;
      });
      return this.findById(userId, id);
    },

    async update(userId, id, changes) {
      const columns = { title: 'title', content: 'content', plainText: 'plain_text', color: 'color', isPinned: 'is_pinned' };
      const sets = Object.keys(columns).filter((k) => changes[k] !== undefined).map((k) => `${columns[k]} = :${k}`);
      const params = { ...changes, id, userId, ...(changes.isPinned !== undefined && { isPinned: changes.isPinned ? 1 : 0 }) };
      const updated = await inTransaction(async (conn) => {
        if (sets.length) {
          const [result] = await conn.execute(`UPDATE notes SET ${sets.join(', ')} WHERE id = :id AND user_id = :userId`, params);
          if (result.affectedRows === 0) return false;
        }
        if (changes.tags) await syncTags(conn, userId, id, changes.tags);
        return true;
      });
      return updated ? this.findById(userId, id) : null;
    },

    async delete(userId, id) {
      const [result] = await db.execute('DELETE FROM notes WHERE id = :id AND user_id = :userId', { id, userId });
      return result.affectedRows > 0;
    },

    async listTags(userId) {
      const [rows] = await db.execute(
        `SELECT t.name, COUNT(nt.note_id) AS count FROM tags t
         JOIN note_tags nt ON nt.tag_id = t.id
         WHERE t.user_id = :userId GROUP BY t.id ORDER BY count DESC, t.name ASC`,
        { userId },
      );
      return rows.map((r) => ({ name: r.name, count: Number(r.count) }));
    },

    async statsForUser(userId) {
      const [rows] = await db.execute(
        `SELECT COUNT(*) AS total, COALESCE(SUM(is_pinned), 0) AS pinned,
                MAX(updated_at) AS lastEditedAt,
                COALESCE(SUM(LENGTH(plain_text) - LENGTH(REPLACE(plain_text, ' ', '')) + (plain_text <> '')), 0) AS words
         FROM notes WHERE user_id = :userId`,
        { userId },
      );
      const r = rows[0] || {};
      return { total: Number(r.total || 0), pinned: Number(r.pinned || 0), words: Number(r.words || 0), lastEditedAt: r.lastEditedAt || null };
    },
  };
};
