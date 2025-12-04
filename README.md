# FaceHour - Simple Video Chat Application

A simple peer-to-peer video chat application that allows two users to have a video call with text messaging. Built with plain JavaScript, HTML, and CSS, optimized for Safari mobile browser.

## Features

- 📹 Real-time video chat between two users
- 💬 Text messaging with chat history
- 🎤 Mute/unmute audio
- 📷 Turn video on/off
- 📱 Mobile-friendly (Safari iOS optimized)
- 🔒 Room-based connections (share room name to connect)
- 🌐 Uses WebRTC for peer-to-peer connections
- 📡 WebSocket signaling server for connection establishment

## Requirements

- Node.js (v12 or higher)
- Modern web browser with WebRTC support
- HTTPS recommended for production (required for camera/microphone access on mobile)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
npm start
```

3. Open your browser and navigate to:
```
http://localhost:8080
```

## How to Use

1. **Join a Room:**
   - Enter a room name (e.g., "my-meeting-room")
   - Optionally enter your name
   - Click "Join Room"
   - Grant camera and microphone permissions when prompted

2. **Connect with Another User:**
   - Share the same room name with another user
   - Both users should join the same room
   - Video connection will establish automatically

3. **During the Call:**
   - Use the microphone button to mute/unmute audio
   - Use the video button to turn camera on/off
   - Type messages in the text input to chat
   - Click "Leave" to exit the room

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
- **Signaling:** WebSocket-based signaling for WebRTC negotiation
- **Media:** WebRTC for peer-to-peer audio/video streaming

## Deployment Notes

For production deployment:
1. Use HTTPS (required for camera/microphone access)
2. Consider using a TURN server for better connectivity (when direct P2P fails)
3. Set appropriate PORT environment variable
4. Configure firewall to allow WebSocket connections

## Browser Support

- ✅ Chrome/Edge (Desktop & Mobile)
- ✅ Safari (Desktop & iOS)
- ✅ Firefox (Desktop & Mobile)
- ✅ Opera (Desktop & Mobile)

## Limitations

- Supports only 2 users per room
- Requires stable internet connection
- Camera/microphone permissions required
- HTTPS required for mobile browsers in production

## License

MIT
