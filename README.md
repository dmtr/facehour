# FaceHour - Simple Video Chat Application

A simple peer-to-peer video chat application that allows two users to have a video call with text messaging. Built with plain JavaScript, HTML, and CSS, optimized for Safari mobile browser.

## Features

- 📹 Real-time video chat between two users
- 💬 Text messaging with chat history
- 🎤 Mute/unmute audio
- 📷 Turn video on/off
- 🔐 **Admin-only authentication** for secure access
- 📱 Mobile-friendly (Safari iOS optimized)
- 🔒 Room-based connections (share room name to connect)
- 🌐 Uses WebRTC for peer-to-peer connections
- 📡 WebSocket signaling server for connection establishment
- 🚀 Auto-join feature for instant connections
- 🐳 Docker support with Caddy reverse proxy

## Requirements

- Node.js (v14 or higher)
- Modern web browser with WebRTC support
- **HTTPS required for production** (mandatory for camera/microphone access on mobile browsers)
- **SQLite** (for user authentication and session management)

## Mobile Browser Compatibility

This application is optimized for mobile browsers with robust permission handling:

- ✅ **Safari iOS 14+** (Primary support)
- ✅ **Chrome Mobile 90+** (Android)
- ✅ **Firefox Mobile 90+** (Android)

### Important: HTTPS Requirement

**Camera and microphone access requires HTTPS** (except on localhost). Mobile browsers will block media access over HTTP connections.

For local testing with mobile devices:
- Use ngrok: `ngrok http 8080` to get an HTTPS URL
- Or set up local SSL certificate (see Development section)

## Installation

### Option 1: Docker (Recommended)

1. Build and start with Docker Compose:
```bash
docker-compose up -d
```

2. Create the first admin user:
```bash
docker exec -it facehour node create-admin.js
```

3. Open your browser and navigate to:
```
http://localhost:80
```

The app runs behind a Caddy reverse proxy for production-ready deployment.

### Option 2: Node.js

1. Install dependencies:
```bash
npm install
```

2. Create the first admin user:
```bash
node create-admin.js
```

Follow the prompts to create an admin account with username and password.

3. Start the server:
```bash
npm start
```

4. Open your browser and navigate to:
```
http://localhost:9080
```

## Authentication

### Creating Admin Users

FaceHour requires authentication for access. Only admin users can log in and use the video chat.

**To create a new admin user:**

```bash
node create-admin.js
```

The tool will prompt you for:
- Username (required, must be unique)
- Password (minimum 6 characters)
- Password confirmation

**Example:**
```
=== FaceHour Admin User Creation ===

Enter admin username: admin
Enter password: ******
Confirm password: ******

✓ Admin user "admin" created successfully!
```

**Security Notes:**
- Passwords are securely hashed using bcrypt before storage
- Session tokens are cryptographically secure (64-character hex)
- Sessions expire after 24 hours
- Database file (`facehour.db`) stores user and session data
- **Important:** Use HTTPS in production to protect credentials in transit

### Logging In

1. Navigate to the application URL
2. You'll be automatically redirected to the login page
3. Enter your admin username and password
4. Click "Login" to access the video chat

### Logging Out

Click the "Logout" button in the top-right corner of the application to end your session.

## How to Use

1. **Login:**
   - Navigate to the application
   - Enter your admin username and password
   - Click "Login" to authenticate

2. **Join a Room:**
   - The app auto-joins a default room on page load
   - Alternatively, enter a custom room name (e.g., "my-meeting-room")
   - Optionally enter your name
   - Click "Join Room" (or wait for auto-join)
   - Grant camera and microphone permissions when prompted

3. **Connect with Another User:**
   - Share the same room name with another admin user
   - Both users should join the same room
   - Video connection will establish automatically

4. **During the Call:**
   - Use the microphone button to mute/unmute audio
   - Use the video button to turn camera on/off
   - Type messages in the text input to chat
   - Click "Leave" to exit the room
   - Click "Logout" to end your session

## Technical Details

### WebRTC
- Uses STUN servers for NAT traversal
- Peer-to-peer video/audio streaming
- Data channel for text messaging

### Safari iOS Compatibility
- `playsinline` attribute for inline video playback
- `autoplay` support without user interaction (for remote video)
- `-webkit-touch-callout` CSS for smooth video rendering
- Responsive design with mobile-first approach

### Architecture
- **Frontend:** Plain HTML, CSS, and JavaScript (no frameworks)
- **Backend:** Node.js HTTP server + WebSocket server
- **Database:** SQLite for user and session management
- **Authentication:** Bcrypt password hashing, session-based auth with 24-hour expiry
- **Signaling:** WebSocket-based signaling for WebRTC negotiation
- **Media:** WebRTC for peer-to-peer audio/video streaming

## Deployment Notes

### Docker Deployment (Recommended)

The application includes Docker support with Caddy as a reverse proxy:

```bash
# Build and start the containers
docker-compose up -d

# View logs
docker-compose logs -f

# Stop the containers
docker-compose down
```

**Docker Configuration:**
- App runs on internal port 9080
- Caddy reverse proxy on ports 80/443
- Automatic HTTPS with Caddy (configure domain in Caddyfile)
- Persistent SSL certificate storage via Docker volumes

**To enable HTTPS with your domain:**
1. Update `Caddyfile` with your domain name
2. Ensure DNS points to your server
3. Caddy will automatically obtain SSL certificates from Let's Encrypt

### Manual Deployment

For production deployment without Docker:

1. **HTTPS is MANDATORY** - Camera/microphone access requires secure context:
   ```bash
   # Option 1: Use a reverse proxy (nginx, Apache, Caddy)
   # Option 2: Update server.js to use HTTPS directly
   # Option 3: Deploy to platforms with automatic HTTPS (Heroku, Vercel, etc.)
   ```

2. **Environment Configuration:**
   ```bash
   export PORT=9080  # Set your port
   export NODE_ENV=production
   ```

3. **Consider using a TURN server** for better connectivity when direct P2P fails:
   - Update `config.iceServers` in app.js
   - Add TURN server credentials for NAT traversal

4. **Firewall Configuration:**
   - Allow WebSocket connections on your server port
   - Allow HTTPS traffic (port 443)
   - Configure CORS if needed

5. **Security Considerations:**
   - Use strong SSL/TLS certificates
   - Implement rate limiting for WebSocket connections
   - ✅ **Admin authentication implemented** - only authorized users can access
   - Monitor for abuse and implement room expiration
   - **Database security:** Ensure `facehour.db` file has appropriate file permissions
   - **Password policy:** Enforce strong passwords (minimum 6 characters currently)
   - **Session management:** Sessions auto-expire after 24 hours

### Local HTTPS Setup for Testing

**Option 1: Using ngrok (easiest):**
```bash
npm install -g ngrok
npm start
# In another terminal:
ngrok http 8080
# Use the https:// URL provided by ngrok on your mobile device
```

**Option 2: Self-signed certificate:**
```bash
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
# Update server.js to use HTTPS with the generated certificates
```

## Browser Support

- ✅ Chrome/Edge (Desktop & Mobile)
- ✅ Safari (Desktop & iOS 14+)
- ✅ Firefox (Desktop & Mobile)
- ✅ Opera (Desktop & Mobile)

## Troubleshooting

### Camera/Microphone Permissions

If you're having trouble accessing your camera or microphone:

**On Safari iOS:**
1. Open iPhone Settings
2. Scroll down and tap Safari
3. Tap Camera or Microphone
4. Select "Allow" for this website
5. Reload the page and try again

**On Chrome Mobile:**
1. Tap the lock icon in the address bar
2. Tap Site settings
3. Change Camera and Microphone to "Allow"
4. Reload the page

**On Firefox Mobile:**
1. Tap the menu button (three dots)
2. Tap Settings → Site permissions
3. Find this site and change permissions
4. Reload the page

### Common Issues

**"Secure Connection Required" Error:**
- Make sure you're accessing the site via `https://` not `http://`
- Use ngrok or SSL certificate for local testing on mobile devices

**"Device Not Found" Error:**
- Check that your device has a working camera and microphone
- Close other apps that might be using the camera
- Restart your device if the issue persists

**"Device In Use" Error:**
- Close other browser tabs using camera/microphone
- Close other applications that might be using the camera (FaceTime, Zoom, etc.)
- Restart your browser

**Video doesn't start:**
- Make sure you're on HTTPS (required for mobile)
- Check browser permissions are granted
- Try a different browser
- Clear browser cache and reload

**Connection issues:**
- Check your internet connection
- Ensure both users are in the same room
- Try refreshing the page
- Check that WebSocket connection isn't blocked by firewall

## Limitations

- Supports only 2 users per room
- Requires stable internet connection
- Camera/microphone permissions required
- HTTPS required for mobile browsers in production

## License

MIT
