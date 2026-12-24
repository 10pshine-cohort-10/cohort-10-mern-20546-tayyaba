/** Data-access layer for the `users` table. */
export const mapUser = (row) => row && ({
  id: row.id,
  name: row.name,
  email: row.email,
  bio: row.bio ?? '',
  passwordHash: row.password_hash,
  lastLoginAt: row.last_login_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const createUserRepository = ({ db }) => ({
  async findByEmail(email) {
    const [rows] = await db.execute('SELECT * FROM users WHERE email = :email LIMIT 1', { email });
    return mapUser(rows[0]) || null;
  },

  async findById(id) {
    const [rows] = await db.execute('SELECT * FROM users WHERE id = :id LIMIT 1', { id });
    return mapUser(rows[0]) || null;
  },

  async create({ name, email, passwordHash }) {
    const [result] = await db.execute(
      'INSERT INTO users (name, email, password_hash) VALUES (:name, :email, :passwordHash)',
      { name, email, passwordHash },
    );
    return this.findById(result.insertId);
  },

  async update(id, { name, bio }) {
    const fields = [];
    if (name !== undefined) fields.push('name = :name');
    if (bio !== undefined) fields.push('bio = :bio');
    if (fields.length) await db.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = :id`, { id, name, bio });
    return this.findById(id);
  },

  async touchLastLogin(id) {
    await db.execute('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = :id', { id });
  },
});
