const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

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

const server = http.createServer((req, res) => {
    let filePath = '.' + req.url;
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

const wss = new WebSocket.Server({ server });

const rooms = new Map();

wss.on('connection', (ws) => {
    console.log('Client connected');
    let currentRoom = null;
    let clientName = 'Anonymous';

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            switch (data.type) {
                case 'join':
                    currentRoom = data.room;
                    clientName = data.name || 'Anonymous';
                    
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
