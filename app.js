class VideoChat {
    constructor() {
        this.localStream = null;
        this.peerConnection = null;
        this.signalingSocket = null;
        this.roomId = null;
        this.userName = 'Anonymous';
        this.dataChannel = null;
        this.isAudioMuted = false;
        this.isVideoMuted = false;

        this.config = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };

        this.initializeElements();
        this.attachEventListeners();
    }

    initializeElements() {
        this.elements = {
            setupScreen: document.getElementById('setup-screen'),
            chatScreen: document.getElementById('chat-screen'),
            roomInput: document.getElementById('room-input'),
            nameInput: document.getElementById('name-input'),
            joinBtn: document.getElementById('join-btn'),
            localVideo: document.getElementById('local-video'),
            remoteVideo: document.getElementById('remote-video'),
            localName: document.getElementById('local-name'),
            remoteName: document.getElementById('remote-name'),
            messageInput: document.getElementById('message-input'),
            sendBtn: document.getElementById('send-btn'),
            chatMessages: document.getElementById('chat-messages'),
            muteBtn: document.getElementById('mute-btn'),
            videoBtn: document.getElementById('video-btn'),
            leaveBtn: document.getElementById('leave-btn'),
            connectionStatus: document.getElementById('connection-status')
        };
    }

    attachEventListeners() {
        this.elements.joinBtn.addEventListener('click', () => this.joinRoom());
        this.elements.roomInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.joinRoom();
        });
        this.elements.nameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.joinRoom();
        });
        this.elements.sendBtn.addEventListener('click', () => this.sendMessage());
        this.elements.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        this.elements.muteBtn.addEventListener('click', () => this.toggleAudio());
        this.elements.videoBtn.addEventListener('click', () => this.toggleVideo());
        this.elements.leaveBtn.addEventListener('click', () => this.leaveRoom());
    }

    async joinRoom() {
        const roomId = this.elements.roomInput.value.trim();
        if (!roomId) {
            alert('Please enter a room name');
            return;
        }

        this.roomId = roomId;
        this.userName = this.elements.nameInput.value.trim() || 'Anonymous';
        this.elements.localName.textContent = this.userName;

        try {
            await this.startLocalStream();
            this.connectSignaling();
            this.switchScreen('chat');
        } catch (error) {
            console.error('Error joining room:', error);
            alert('Failed to access camera/microphone. Please grant permissions and try again.');
        }
    }

    async startLocalStream() {
        const constraints = {
            video: {
                facingMode: 'user',
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        };

        this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
        this.elements.localVideo.srcObject = this.localStream;
    }

    connectSignaling() {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProtocol}//${window.location.hostname}:${window.location.port || 8080}`;
        
        this.signalingSocket = new WebSocket(wsUrl);
        
        this.signalingSocket.onopen = () => {
            this.updateConnectionStatus('connecting');
            this.signalingSocket.send(JSON.stringify({
                type: 'join',
                room: this.roomId,
                name: this.userName
            }));
        };

        this.signalingSocket.onmessage = (event) => {
            this.handleSignalingMessage(JSON.parse(event.data));
        };

        this.signalingSocket.onerror = (error) => {
            console.error('WebSocket error:', error);
            this.showMessage('Connection error. Using peer-to-peer mode.', 'system');
            this.updateConnectionStatus('disconnected');
        };

        this.signalingSocket.onclose = () => {
            this.updateConnectionStatus('disconnected');
        };
    }

    async handleSignalingMessage(message) {
        switch (message.type) {
            case 'ready':
                this.updateConnectionStatus('connected');
                await this.createPeerConnection(true);
                break;
            
            case 'offer':
                await this.createPeerConnection(false);
                await this.peerConnection.setRemoteDescription(new RTCSessionDescription(message.offer));
                const answer = await this.peerConnection.createAnswer();
                await this.peerConnection.setLocalDescription(answer);
                this.signalingSocket.send(JSON.stringify({
                    type: 'answer',
                    answer: answer,
                    room: this.roomId
                }));
                break;
            
            case 'answer':
                await this.peerConnection.setRemoteDescription(new RTCSessionDescription(message.answer));
                break;
            
            case 'ice-candidate':
                if (message.candidate) {
                    await this.peerConnection.addIceCandidate(new RTCIceCandidate(message.candidate));
                }
                break;
            
            case 'user-info':
                this.elements.remoteName.textContent = message.name;
                break;
            
            case 'peer-left':
                this.showMessage('Peer left the room', 'system');
                this.elements.remoteName.textContent = 'Waiting for peer...';
                this.elements.remoteVideo.srcObject = null;
                break;
        }
    }

    async createPeerConnection(isInitiator) {
        this.peerConnection = new RTCPeerConnection(this.config);

        this.localStream.getTracks().forEach(track => {
            this.peerConnection.addTrack(track, this.localStream);
        });

        this.peerConnection.ontrack = (event) => {
            this.elements.remoteVideo.srcObject = event.streams[0];
            this.updateConnectionStatus('connected');
        };

        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate && this.signalingSocket.readyState === WebSocket.OPEN) {
                this.signalingSocket.send(JSON.stringify({
                    type: 'ice-candidate',
                    candidate: event.candidate,
                    room: this.roomId
                }));
            }
        };

        this.peerConnection.onconnectionstatechange = () => {
            console.log('Connection state:', this.peerConnection.connectionState);
            if (this.peerConnection.connectionState === 'connected') {
                this.updateConnectionStatus('connected');
            } else if (this.peerConnection.connectionState === 'disconnected' || 
                       this.peerConnection.connectionState === 'failed') {
                this.updateConnectionStatus('disconnected');
            }
        };

        if (isInitiator) {
            this.dataChannel = this.peerConnection.createDataChannel('chat');
            this.setupDataChannel();

            const offer = await this.peerConnection.createOffer();
            await this.peerConnection.setLocalDescription(offer);
            this.signalingSocket.send(JSON.stringify({
                type: 'offer',
                offer: offer,
                room: this.roomId
            }));
        } else {
            this.peerConnection.ondatachannel = (event) => {
                this.dataChannel = event.channel;
                this.setupDataChannel();
            };
        }
    }

    setupDataChannel() {
        this.dataChannel.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this.showMessage(data.text, 'remote', data.sender, data.time);
        };

        this.dataChannel.onopen = () => {
            console.log('Data channel opened');
        };

        this.dataChannel.onerror = (error) => {
            console.error('Data channel error:', error);
        };
    }

    sendMessage() {
        const text = this.elements.messageInput.value.trim();
        if (!text) return;

        const message = {
            sender: this.userName,
            text: text,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        if (this.dataChannel && this.dataChannel.readyState === 'open') {
            this.dataChannel.send(JSON.stringify(message));
            this.showMessage(message.text, 'local', message.sender, message.time);
            this.elements.messageInput.value = '';
        } else {
            alert('Not connected to peer yet');
        }
    }

    showMessage(text, type, sender = '', time = '') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        
        let html = '';
        if (sender && type !== 'system') {
            html += `<div class="message-sender">${sender}</div>`;
        }
        html += `<div class="message-text">${this.escapeHtml(text)}</div>`;
        if (time) {
            html += `<div class="message-time">${time}</div>`;
        }
        
        messageDiv.innerHTML = html;
        this.elements.chatMessages.appendChild(messageDiv);
        this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    toggleAudio() {
        if (!this.localStream) return;
        
        this.isAudioMuted = !this.isAudioMuted;
        this.localStream.getAudioTracks().forEach(track => {
            track.enabled = !this.isAudioMuted;
        });
        
        this.elements.muteBtn.classList.toggle('muted', this.isAudioMuted);
        this.elements.muteBtn.querySelector('.icon').textContent = this.isAudioMuted ? '🔇' : '🎤';
    }

    toggleVideo() {
        if (!this.localStream) return;
        
        this.isVideoMuted = !this.isVideoMuted;
        this.localStream.getVideoTracks().forEach(track => {
            track.enabled = !this.isVideoMuted;
        });
        
        this.elements.videoBtn.classList.toggle('muted', this.isVideoMuted);
        this.elements.videoBtn.querySelector('.icon').textContent = this.isVideoMuted ? '📷' : '📹';
    }

    leaveRoom() {
        if (this.signalingSocket && this.signalingSocket.readyState === WebSocket.OPEN) {
            this.signalingSocket.send(JSON.stringify({
                type: 'leave',
                room: this.roomId
            }));
            this.signalingSocket.close();
        }

        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }

        this.elements.localVideo.srcObject = null;
        this.elements.remoteVideo.srcObject = null;
        this.elements.chatMessages.innerHTML = '';
        this.elements.messageInput.value = '';
        
        this.switchScreen('setup');
        this.updateConnectionStatus('disconnected');
    }

    switchScreen(screen) {
        this.elements.setupScreen.classList.remove('active');
        this.elements.chatScreen.classList.remove('active');
        
        if (screen === 'setup') {
            this.elements.setupScreen.classList.add('active');
        } else {
            this.elements.chatScreen.classList.add('active');
        }
    }

    updateConnectionStatus(status) {
        this.elements.connectionStatus.className = `status ${status}`;
        this.elements.connectionStatus.textContent = 
            status.charAt(0).toUpperCase() + status.slice(1);
    }
}

const app = new VideoChat();
