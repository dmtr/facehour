const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const auth = require('./auth');
const url = require('url');

const PORT = process.env.PORT || 9080;
const HOSTNAME = process.env.HOSTNAME || '0.0.0.0';

const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

function parseCookies(cookieHeader) {
    const cookies = {};
    if (cookieHeader) {
        cookieHeader.split(';').forEach(cookie => {
            const parts = cookie.trim().split('=');
            if (parts.length === 2) {
                cookies[parts[0]] = parts[1];
            }
        });
    }
    return cookies;
}

function getSessionFromRequest(req) {
    const cookies = parseCookies(req.headers.cookie);
    return cookies.session || null;
}

function requireAuth(req, res, callback) {
    const sessionId = getSessionFromRequest(req);
    console.log('Session ID from request:', sessionId);	
    if (!sessionId) {
        return false;
    }
    
    const session = auth.verifySessionWithGuest(sessionId);
    if (!session) {
        return false;
    }
    
    callback(session);
    return true;
}

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    
    // Login endpoint - POST /login
    if (pathname === '/login' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            try {
                const { username, password } = JSON.parse(body);
                const user = auth.verifyUser(username, password);
                
                if (!user || !user.isAdmin) {
                    res.writeHead(401, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid credentials' }));
                    return;
                }
                
                const sessionId = auth.createSession(user.id);
                const isSecure = req.headers['x-forwarded-proto'] === 'https';
                
                res.writeHead(200, { 
                    'Content-Type': 'application/json',
                    'Set-Cookie': `session=${sessionId}; HttpOnly; Path=/; Max-Age=86400${isSecure ? '; Secure' : ''}`
                });

                res.end(JSON.stringify({ success: true, username: user.username }));
            } catch (error) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid request' }));
            }
        });
        return;
    }
    
    // Logout endpoint - POST /logout
    if (pathname === '/logout' && req.method === 'POST') {
        const sessionId = getSessionFromRequest(req);
        if (sessionId) {
            auth.deleteSession(sessionId);
        }
        
        res.writeHead(200, { 
            'Content-Type': 'application/json',
            'Set-Cookie': 'session=; HttpOnly; Path=/; Max-Age=0'
        });
        res.end(JSON.stringify({ success: true }));
        return;
    }
    
    // Create invite link - POST /api/create-invite
    if (pathname === '/api/create-invite' && req.method === 'POST') {
        const sessionId = getSessionFromRequest(req);
        if (!sessionId) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Unauthorized' }));
            return;
        }
        
        const session = auth.verifySession(sessionId);
        if (!session || !session.isAdmin) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Admin access required' }));
            return;
        }
        
        const linkId = auth.createInviteLink(session.userId);
        const protocol = req.headers['x-forwarded-proto'] || 'http';
        const host = req.headers.host;
        const inviteUrl = `${protocol}://${host}/invite/${linkId}`;
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, inviteUrl, linkId }));
        return;
    }
    
    // Login with invite link - GET /invite/:linkId
    if (pathname.startsWith('/invite/')) {
	console.log('Invite link accessed:', pathname);
        const linkId = pathname.substring('/invite/'.length);
        
        if (auth.verifyInviteLink(linkId)) {
            const sessionId = auth.createGuestSession(linkId);
            const isSecure = req.headers['x-forwarded-proto'] === 'https';
            
            res.writeHead(302, { 
                'Location': '/',
                'Set-Cookie': `session=${sessionId}; HttpOnly; Path=/; Max-Age=86400${isSecure ? '; Secure' : ''}`
            });
            res.end();
        } else {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Invalid Invite Link</title>
                    <link rel="stylesheet" href="/login.css">
                </head>
                <body>
                    <div class="login-container">
                        <h1>FaceHour</h1>
                        <p>This invite link is invalid or has expired.</p>
                        <a href="/login" class="btn">Go to Login</a>
                    </div>
                </body>
                </html>
            `);
        }
        return;
    }
    
    // Login page - accessible without auth
    if (pathname === '/login' || pathname === '/login.html') {
        fs.readFile('./login.html', (error, content) => {
            if (error) {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>');
            } else {
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end(content, 'utf-8');
            }
        });
        return;
    }
    
    // Login page assets - accessible without auth
    if (pathname === '/login.css' || pathname === '/login.js') {
        let filePath = '.' + pathname;
        const extname = String(path.extname(filePath)).toLowerCase();
        const contentType = mimeTypes[extname] || 'application/octet-stream';
        
        fs.readFile(filePath, (error, content) => {
            if (error) {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>');
            } else {
                res.writeHead(200, { 'Content-Type': contentType });
                res.end(content, 'utf-8');
            }
        });
        return;
    }
    
    // All other routes require authentication
    const authenticated = requireAuth(req, res, (session) => {
        let filePath = '.' + pathname;
        if (filePath === './') {
            filePath = './index.html';
        }

        const extname = String(path.extname(filePath)).toLowerCase();
        const contentType = mimeTypes[extname] || 'application/octet-stream';

        fs.readFile(filePath, (error, content) => {
            if (error) {
                if (error.code === 'ENOENT') {
                    res.writeHead(404, { 'Content-Type': 'text/html' });
                    res.end('<h1>404 Not Found</h1>', 'utf-8');
                } else {
                    res.writeHead(500);
                    res.end('Server Error: ' + error.code);
                }
            } else {
                res.writeHead(200, { 'Content-Type': contentType });
                res.end(content, 'utf-8');
            }
        });
    });
    
    if (!authenticated) {
        res.writeHead(302, { 'Location': '/login' });
        res.end();
    }
});

const wss = new WebSocket.Server({ 
    server,
    verifyClient: (info, callback) => {
        const cookies = parseCookies(info.req.headers.cookie);
        const sessionId = cookies.session;
        
        if (!sessionId) {
            callback(false, 401, 'Unauthorized');
            return;
        }
        
        const session = auth.verifySessionWithGuest(sessionId);
        if (!session) {
            callback(false, 401, 'Unauthorized');
            return;
        }
        
        info.req.session = session;
        callback(true);
    }
});

const rooms = new Map();

wss.on('connection', (ws, request) => {
    // Attach session information from the HTTP upgrade request
    ws.session = request && request.session ? request.session : null;
    console.log('Client connected');
    let currentRoom = null;
    let clientName = 'Anonymous';

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            switch (data.type) {
                case 'join':
                    currentRoom = data.room;
                    clientName = data.name || (ws.session && ws.session.username) || 'Anonymous';
                    
                    if (!rooms.has(currentRoom)) {
                        rooms.set(currentRoom, []);
                    }
                    
                    const room = rooms.get(currentRoom);
                    
                    room.forEach(client => {
                        if (client.readyState === WebSocket.OPEN) {
                            client.send(JSON.stringify({
                                type: 'user-info',
                                name: clientName
                            }));
                            
                            ws.send(JSON.stringify({
                                type: 'user-info',
                                name: client.userName || 'Anonymous'
                            }));
                        }
                    });
                    
                    ws.userName = clientName;
                    room.push(ws);
                    
                    if (room.length === 2) {
                        room[0].send(JSON.stringify({ type: 'ready' }));
                    }
                    
                    console.log(`Client joined room: ${currentRoom} (${room.length} users)`);
                    break;

                case 'offer':
                case 'answer':
                case 'ice-candidate':
                    if (currentRoom && rooms.has(currentRoom)) {
                        const room = rooms.get(currentRoom);
                        room.forEach(client => {
                            if (client !== ws && client.readyState === WebSocket.OPEN) {
                                client.send(JSON.stringify(data));
                            }
                        });
                    }
                    break;

                case 'leave':
                    if (currentRoom && rooms.has(currentRoom)) {
                        const room = rooms.get(currentRoom);
                        const index = room.indexOf(ws);
                        if (index > -1) {
                            room.splice(index, 1);
                        }
                        
                        room.forEach(client => {
                            if (client.readyState === WebSocket.OPEN) {
                                client.send(JSON.stringify({ type: 'peer-left' }));
                            }
                        });
                        
                        if (room.length === 0) {
                            rooms.delete(currentRoom);
                        }
                    }
                    break;
            }
        } catch (error) {
            console.error('Error processing message:', error);
        }
    });

    ws.on('close', () => {
        console.log('Client disconnected');
        if (currentRoom && rooms.has(currentRoom)) {
            const room = rooms.get(currentRoom);
            const index = room.indexOf(ws);
            if (index > -1) {
                room.splice(index, 1);
            }
            
            room.forEach(client => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(JSON.stringify({ type: 'peer-left' }));
                }
            });
            
            if (room.length === 0) {
                rooms.delete(currentRoom);
            }
        }
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

server.listen(PORT, HOSTNAME, () => {
    console.log(`Server running at http://localhost:${PORT}/`);
    console.log(`WebSocket server is ready`);
});
