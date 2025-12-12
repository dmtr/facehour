const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

const SESSION_DURATION_HOURS = 24;

const auth = {
    createUser(username, password, isAdmin = false) {
        const passwordHash = bcrypt.hashSync(password, 10);
        const stmt = db.prepare(`
            INSERT INTO users (username, password_hash, is_admin) 
            VALUES (?, ?, ?)
        `);
        
        try {
            const result = stmt.run(username, passwordHash, isAdmin ? 1 : 0);
            return { id: result.lastInsertRowid, username, isAdmin };
        } catch (error) {
            if (error.message && error.message.includes('UNIQUE constraint')) {
                throw new Error('Username already exists');
            }
            throw error;
        }
    },

    verifyUser(username, password) {
        const stmt = db.prepare(`
            SELECT id, username, password_hash, is_admin 
            FROM users 
            WHERE username = ?
        `);
        
        const user = stmt.get(username);
        if (!user) {
            return null;
        }
        
        const isValid = bcrypt.compareSync(password, user.password_hash);
        if (!isValid) {
            return null;
        }
        
        return {
            id: user.id,
            username: user.username,
            isAdmin: user.is_admin === 1
        };
    },

    createSession(userId) {
        const sessionId = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + SESSION_DURATION_HOURS);
        
        const stmt = db.prepare(`
            INSERT INTO sessions (id, user_id, expires_at) 
            VALUES (?, ?, ?)
        `);
        
        stmt.run(sessionId, userId, expiresAt.toISOString());
        return sessionId;
    },

    verifySession(sessionId) {
        const stmt = db.prepare(`
            SELECT s.id, s.user_id, u.username, u.is_admin
            FROM sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.id = ? AND s.expires_at > datetime('now')
        `);
        
        const session = stmt.get(sessionId);
        if (!session) {
            return null;
        }
        
        return {
            sessionId: session.id,
            userId: session.user_id,
            username: session.username,
            isAdmin: session.is_admin === 1
        };
    },

    deleteSession(sessionId) {
        const stmt = db.prepare(`DELETE FROM sessions WHERE id = ?`);
        stmt.run(sessionId);
    },

    hasAdminUsers() {
        const stmt = db.prepare(`SELECT COUNT(*) as count FROM users WHERE is_admin = 1`);
        const result = stmt.get();
        return result.count > 0;
    },

    createInviteLink(adminUserId) {
        const linkId = crypto.randomBytes(16).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);
        
        const stmt = db.prepare(`
            INSERT INTO invite_links (id, created_by, expires_at) 
            VALUES (?, ?, ?)
        `);
        
        stmt.run(linkId, adminUserId, expiresAt.toISOString());
        return linkId;
    },

    verifyInviteLink(linkId) {
        const stmt = db.prepare(`
            SELECT id, expires_at, used
            FROM invite_links
            WHERE id = ? AND expires_at > datetime('now') AND used = 0
        `);
        
        const link = stmt.get(linkId);
        return link ? true : false;
    },

    markInviteLinkUsed(linkId) {
        const stmt = db.prepare(`UPDATE invite_links SET used = 1 WHERE id = ?`);
        stmt.run(linkId);
    },

    createGuestSession(linkId) {
        const sessionId = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + SESSION_DURATION_HOURS);

        // Store guest sessions in the dedicated guest_sessions table
        const stmt = db.prepare(`
            INSERT INTO guest_sessions (id, expires_at)
            VALUES (?, ?)
        `);
        stmt.run(sessionId, expiresAt.toISOString());
        this.markInviteLinkUsed(linkId);
        return sessionId;
    },

    verifySessionWithGuest(sessionId) {
        // First attempt to find a regular session (linked to a user)
        let stmt = db.prepare(`
            SELECT s.id, s.user_id
            FROM sessions s
            WHERE s.id = ? AND s.expires_at > datetime('now')
        `);
        let session = stmt.get(sessionId);
        if (session && session.user_id != null) {
            const userStmt = db.prepare(`
                SELECT u.username, u.is_admin
                FROM users u
                WHERE u.id = ?
            `);
            const user = userStmt.get(session.user_id);
            if (user) {
                return {
                    sessionId: session.id,
                    userId: session.user_id,
                    username: user.username,
                    isAdmin: user.is_admin === 1
                };
            }
            return null; // user reference missing
        }
        // If not found, check guest_sessions table
        stmt = db.prepare(`
            SELECT id FROM guest_sessions WHERE id = ? AND expires_at > datetime('now')
        `);
        const guest = stmt.get(sessionId);
        if (guest) {
            return {
                sessionId: guest.id,
                userId: null,
                username: 'guest',
                isAdmin: false
            };
        }
        return null;
    }
};

module.exports = auth;
