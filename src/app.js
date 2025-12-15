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
            logoutBtn: document.getElementById('logout-btn'),
            connectionStatus: document.getElementById('connection-status'),
            errorModal: document.getElementById('permission-error-modal'),
            errorTitle: document.getElementById('error-title'),
            errorMessage: document.getElementById('error-message'),
            errorInstructions: document.getElementById('error-instructions'),
            instructionSteps: document.getElementById('instruction-steps'),
            errorTechnicalDetails: document.getElementById('error-technical-details'),
            retryPermissionBtn: document.getElementById('retry-permission-btn'),
            closeErrorBtn: document.getElementById('close-error-btn'),
            httpsWarning: document.getElementById('https-warning'),
            partialPermissionNotice: document.getElementById('partial-permission-notice'),
            createInviteBtn: document.getElementById('create-invite-btn'),
            inviteModal: document.getElementById('invite-modal'),
            inviteLinkInput: document.getElementById('invite-link-input'),
            copyInviteBtn: document.getElementById('copy-invite-btn'),
            closeInviteBtn: document.getElementById('close-invite-btn')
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
        
        // Auto-join default room on page load
        window.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => this.joinRoom(), 500);
        });
        
        this.elements.sendBtn.addEventListener('click', () => this.sendMessage());
        this.elements.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        this.elements.muteBtn.addEventListener('click', () => this.toggleAudio());
        this.elements.videoBtn.addEventListener('click', () => this.toggleVideo());
        this.elements.leaveBtn.addEventListener('click', () => this.leaveRoom());
        this.elements.logoutBtn.addEventListener('click', () => this.logout());
        
        if (this.elements.createInviteBtn) {
            this.elements.createInviteBtn.addEventListener('click', () => this.createInviteLink());
        }
        if (this.elements.copyInviteBtn) {
            this.elements.copyInviteBtn.addEventListener('click', () => this.copyInviteLink());
        }
        if (this.elements.closeInviteBtn) {
            this.elements.closeInviteBtn.addEventListener('click', () => this.closeInviteModal());
        }
        
        if (this.elements.retryPermissionBtn) {
            this.elements.retryPermissionBtn.addEventListener('click', () => this.retryPermission());
        }
        if (this.elements.closeErrorBtn) {
            this.elements.closeErrorBtn.addEventListener('click', () => this.closeError());
        }
        
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.elements.errorModal && 
                !this.elements.errorModal.classList.contains('hidden')) {
                this.closeError();
            }
        });
    }

    detectBrowser() {
        const ua = navigator.userAgent;
        const isIOS = /iPhone|iPad|iPod/.test(ua);
        const isSafari = /Safari/.test(ua) && !/Chrome/.test(ua);
        const isChrome = /Chrome/.test(ua);
        const isFirefox = /Firefox/.test(ua);
        
        return {
            name: isIOS && isSafari ? 'Safari iOS' : 
                  isChrome ? 'Chrome' : 
                  isFirefox ? 'Firefox' : 'Unknown',
            isIOS,
            isMobile: /iPhone|iPad|iPod|Android/i.test(ua),
            supportsPermissionsAPI: !!navigator.permissions,
            isSecureContext: location.protocol === 'https:' || 
                            location.hostname === 'localhost' ||
                            location.hostname === '127.0.0.1',
            userAgent: ua
        };
    }

    validateSecureContext() {
        const isLocalhost = location.hostname === 'localhost' || 
                           location.hostname === '127.0.0.1' ||
                           location.hostname === '[::1]';
        const isHTTPS = location.protocol === 'https:';
        
        if (!isHTTPS && !isLocalhost) {
            return {
                valid: false,
                error: 'Camera and microphone access requires a secure (HTTPS) connection. ' +
                       'Please access this site using https:// instead of http://'
            };
        }
        
        return { valid: true };
    }

    async checkPermissions() {
        if (!navigator.permissions) {
            return {
                camera: 'prompt',
                microphone: 'prompt',
                lastChecked: Date.now(),
                browserSupportsPermissionsAPI: false,
                hasActiveStream: !!this.localStream
            };
        }
        
        try {
            const [cameraResult, micResult] = await Promise.all([
                navigator.permissions.query({ name: 'camera' }).catch(() => null),
                navigator.permissions.query({ name: 'microphone' }).catch(() => null)
            ]);
            
            return {
                camera: cameraResult?.state || 'unknown',
                microphone: micResult?.state || 'unknown',
                lastChecked: Date.now(),
                browserSupportsPermissionsAPI: true,
                hasActiveStream: !!this.localStream
            };
        } catch (error) {
            console.warn('Permission check failed:', error);
            return {
                camera: 'unknown',
                microphone: 'unknown',
                lastChecked: Date.now(),
                browserSupportsPermissionsAPI: false,
                hasActiveStream: !!this.localStream
            };
        }
    }

    getMediaConstraints(minimal = false) {
        if (minimal) {
            return { video: true, audio: true };
        }
        
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        
        return {
            video: {
                facingMode: 'user',
                width: { ideal: isMobile ? 640 : 1280 },
                height: { ideal: isMobile ? 480 : 720 },
                frameRate: { ideal: isMobile ? 24 : 30 }
            },
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        };
    }

    handlePermissionError(error) {
        const browser = this.detectBrowser();
        
        const errorMap = {
            'NotAllowedError': {
                name: 'Permission Denied',
                message: 'Camera and microphone access was denied. We need these permissions for video chat.',
                instructions: {
                    'Safari iOS': [
                        'Open iPhone Settings',
                        'Scroll down and tap Safari',
                        'Tap Camera or Microphone',
                        'Select "Allow" for this website'
                    ],
                    'Chrome': [
                        'Tap the lock icon in the address bar',
                        'Tap Site settings',
                        'Change Camera and Microphone to "Allow"',
                        'Reload the page'
                    ],
                    'Firefox': [
                        'Tap the menu button (three dots)',
                        'Tap Settings → Site permissions',
                        'Find this site and change permissions',
                        'Reload the page'
                    ]
                },
                isRecoverable: true,
                requiresHTTPS: false
            },
            'NotFoundError': {
                name: 'Device Not Found',
                message: 'No camera or microphone was found on your device.',
                instructions: {
                    'Safari iOS': [
                        'Check that your device has a working camera and microphone',
                        'Try closing other apps that might be using the camera',
                        'Restart your device if the issue persists'
                    ],
                    'Chrome': ['Check device hardware', 'Close other apps using camera/microphone'],
                    'Firefox': ['Check device hardware', 'Close other apps using camera/microphone']
                },
                isRecoverable: false,
                requiresHTTPS: false
            },
            'NotReadableError': {
                name: 'Device In Use',
                message: 'Your camera or microphone is being used by another application.',
                instructions: {
                    'Safari iOS': [
                        'Close other apps that might be using the camera or microphone',
                        'If in a call, end it and try again',
                        'Restart your browser if the issue persists'
                    ],
                    'Chrome': ['Close other tabs using camera/microphone', 'Close other apps'],
                    'Firefox': ['Close other tabs using camera/microphone', 'Close other apps']
                },
                isRecoverable: true,
                requiresHTTPS: false
            },
            'SecurityError': {
                name: 'Secure Connection Required',
                message: 'Camera and microphone access requires a secure HTTPS connection.',
                instructions: {
                    'Safari iOS': [
                        'Make sure the URL starts with "https://"',
                        'Contact the site administrator if HTTPS is not available'
                    ],
                    'Chrome': ['Change URL to https://', 'Contact site administrator'],
                    'Firefox': ['Change URL to https://', 'Contact site administrator']
                },
                isRecoverable: true,
                requiresHTTPS: true
            },
            'OverconstrainedError': {
                name: 'Settings Not Supported',
                message: 'Your device does not support the requested video/audio settings.',
                instructions: {
                    'Safari iOS': ['Lower quality settings will be used automatically'],
                    'Chrome': ['Lower quality settings will be used automatically'],
                    'Firefox': ['Lower quality settings will be used automatically']
                },
                isRecoverable: true,
                requiresHTTPS: false
            }
        };
        
        const errorInfo = errorMap[error.name] || {
            name: 'Unknown Error',
            message: 'An unexpected error occurred while accessing camera/microphone.',
            instructions: {
                'Safari iOS': ['Try reloading the page', 'Try a different browser'],
                'Chrome': ['Try reloading the page', 'Check browser permissions'],
                'Firefox': ['Try reloading the page', 'Check browser permissions']
            },
            isRecoverable: true,
            requiresHTTPS: false
        };
        
        return {
            type: error.name,
            name: errorInfo.name,
            message: errorInfo.message,
            technicalDetails: error.message,
            browserType: browser.name,
            browserInstructions: errorInfo.instructions[browser.name] || errorInfo.instructions['Chrome'],
            isRecoverable: errorInfo.isRecoverable,
            requiresHTTPS: errorInfo.requiresHTTPS,
            timestamp: Date.now()
        };
    }

    showError(errorContext) {
        if (!this.elements.errorModal) return;
        
        const icon = errorContext.requiresHTTPS ? '🔒' : '📷';
        const errorIcon = document.querySelector('.error-icon');
        if (errorIcon) errorIcon.textContent = icon;
        
        if (this.elements.errorTitle) {
            this.elements.errorTitle.textContent = errorContext.name || 'Error';
        }
        if (this.elements.errorMessage) {
            this.elements.errorMessage.textContent = errorContext.message;
        }
        
        if (errorContext.browserInstructions && errorContext.browserInstructions.length > 0) {
            if (this.elements.instructionSteps) {
                this.elements.instructionSteps.innerHTML = errorContext.browserInstructions
                    .map(step => `<li>${step}</li>`)
                    .join('');
            }
            if (this.elements.errorInstructions) {
                this.elements.errorInstructions.classList.remove('hidden');
            }
        } else if (this.elements.errorInstructions) {
            this.elements.errorInstructions.classList.add('hidden');
        }
        
        if (this.elements.errorTechnicalDetails && (errorContext.technicalDetails || errorContext.type)) {
            this.elements.errorTechnicalDetails.textContent = 
                `Error Type: ${errorContext.type || 'Unknown'}\n` +
                `Message: ${errorContext.technicalDetails || 'No additional details'}\n` +
                `Browser: ${errorContext.browserType || 'Unknown'}\n` +
                `Timestamp: ${new Date(errorContext.timestamp || Date.now()).toISOString()}`;
        }
        
        if (this.elements.retryPermissionBtn) {
            this.elements.retryPermissionBtn.style.display = 
                errorContext.isRecoverable ? 'block' : 'none';
        }
        
        this.elements.errorModal.classList.remove('hidden');
        
        this.previousActiveElement = document.activeElement;
        
        setTimeout(() => {
            if (errorContext.isRecoverable && this.elements.retryPermissionBtn) {
                this.elements.retryPermissionBtn.focus();
            } else if (this.elements.closeErrorBtn) {
                this.elements.closeErrorBtn.focus();
            }
        }, 100);
        
        if (errorContext.requiresHTTPS && this.elements.httpsWarning) {
            this.elements.httpsWarning.classList.remove('hidden');
        }
        
        this.currentError = errorContext;
        
        console.error('Permission error:', errorContext);
    }

    closeError() {
        if (this.elements.errorModal) {
            this.elements.errorModal.classList.add('hidden');
        }
        this.currentError = null;
        
        if (this.previousActiveElement) {
            this.previousActiveElement.focus();
            this.previousActiveElement = null;
        }
    }

    async retryPermission() {
        this.closeError();
        await this.joinRoom();
    }

    getStreamState() {
        if (!this.localStream) {
            return {
                stream: null,
                hasVideo: false,
                hasAudio: false,
                isVideoMuted: false,
                isAudioMuted: false,
                videoDeviceId: null,
                audioDeviceId: null,
                startTime: 0
            };
        }
        
        const videoTracks = this.localStream.getVideoTracks();
        const audioTracks = this.localStream.getAudioTracks();
        
        return {
            stream: this.localStream,
            hasVideo: videoTracks.length > 0 && videoTracks[0].readyState === 'live',
            hasAudio: audioTracks.length > 0 && audioTracks[0].readyState === 'live',
            isVideoMuted: this.isVideoMuted,
            isAudioMuted: this.isAudioMuted,
            videoDeviceId: videoTracks[0]?.getSettings().deviceId || null,
            audioDeviceId: audioTracks[0]?.getSettings().deviceId || null,
            startTime: Date.now()
        };
    }

    showPartialPermissionNotice(mode) {
        const message = mode === 'audio-only' 
            ? '⚠️ Camera is not available. Video will be disabled.'
            : '⚠️ Microphone is not available. Audio will be muted.';
        
        console.warn('Partial permissions:', message);
        
        if (this.elements.partialPermissionNotice) {
            this.elements.partialPermissionNotice.textContent = message;
            this.elements.partialPermissionNotice.classList.remove('hidden');
            
            setTimeout(() => {
                if (this.elements.partialPermissionNotice) {
                    this.elements.partialPermissionNotice.classList.add('hidden');
                }
            }, 5000);
        }
    }

    async joinRoom() {
        const roomId = this.elements.roomInput.value.trim();
        if (!roomId) {
            this.showError({ 
                name: 'Room Name Required',
                message: 'Please enter a room name',
                isRecoverable: true,
                requiresHTTPS: false,
                browserInstructions: []
            });
            return;
        }

        this.roomId = roomId;
        this.userName = this.elements.nameInput.value.trim() || 'Anonymous';
        this.elements.localName.textContent = this.userName;

        const browser = this.detectBrowser();
        console.log('Browser detected:', browser);

        const secureCheck = this.validateSecureContext();
        console.log('Secure context:', secureCheck);
        
        if (!secureCheck.valid) {
            this.showError({ 
                name: 'Secure Connection Required',
                message: secureCheck.error,
                requiresHTTPS: true,
                isRecoverable: true,
                browserType: browser.name,
                browserInstructions: [
                    'Use https:// instead of http://',
                    'Contact the site administrator for HTTPS setup'
                ]
            });
            return;
        }

        const permissionState = await this.checkPermissions();
        console.log('Permission state:', permissionState);

        this.elements.joinBtn.disabled = true;
        this.elements.joinBtn.textContent = 'Requesting permissions...';

        try {
            const result = await this.startLocalStream();
            console.log('Stream started:', this.getStreamState());
            
            this.connectSignaling();
            this.switchScreen('chat');
        } catch (error) {
            console.error('Error joining room:', error);
            const errorContext = this.handlePermissionError(error);
            this.showError(errorContext);
        } finally {
            this.elements.joinBtn.disabled = false;
            this.elements.joinBtn.textContent = 'Join Room';
        }
    }

    async startLocalStream() {
        const constraints = this.getMediaConstraints();
        console.log('Requesting media with constraints:', constraints);
        
        try {
            this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
            this.elements.localVideo.srcObject = this.localStream;
            return { success: true, stream: this.localStream };
        } catch (error) {
            console.error('getUserMedia error:', error.name, error.message);
            
            if (error.name === 'OverconstrainedError') {
                console.log('Trying minimal constraints...');
                const minimalConstraints = this.getMediaConstraints(true);
                try {
                    this.localStream = await navigator.mediaDevices.getUserMedia(minimalConstraints);
                    this.elements.localVideo.srcObject = this.localStream;
                    return { success: true, stream: this.localStream };
                } catch (minimalError) {
                    throw minimalError;
                }
            }
            
            if (error.name === 'NotAllowedError') {
                console.log('Trying partial permissions...');
                
                try {
                    this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    this.elements.localVideo.srcObject = this.localStream;
                    this.showPartialPermissionNotice('audio-only');
                    return { success: true, stream: this.localStream, partial: 'audio-only' };
                } catch (audioError) {
                    try {
                        this.localStream = await navigator.mediaDevices.getUserMedia({ 
                            video: constraints.video 
                        });
                        this.elements.localVideo.srcObject = this.localStream;
                        this.showPartialPermissionNotice('video-only');
                        return { success: true, stream: this.localStream, partial: 'video-only' };
                    } catch (videoError) {
                        throw error;
                    }
                }
            }
            
            throw error;
        }
    }

    connectSignaling() {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProtocol}//${window.location.host}`;
        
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

    async logout() {
        try {
            await fetch('/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            window.location.href = '/login';
        }
    }

    async createInviteLink() {
        try {
            const response = await fetch('/api/create-invite', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error('Failed to create invite link');
            }
            
            const data = await response.json();
            if (data.success) {
                this.elements.inviteLinkInput.value = data.inviteUrl;
                this.elements.inviteModal.classList.remove('hidden');
            }
        } catch (error) {
            console.error('Error creating invite link:', error);
            alert('Failed to create invite link. Please try again.');
        }
    }

    copyInviteLink() {
        this.elements.inviteLinkInput.select();
        this.elements.inviteLinkInput.setSelectionRange(0, 99999);
        
        navigator.clipboard.writeText(this.elements.inviteLinkInput.value).then(() => {
            const originalText = this.elements.copyInviteBtn.textContent;
            this.elements.copyInviteBtn.textContent = 'Copied!';
            setTimeout(() => {
                this.elements.copyInviteBtn.textContent = originalText;
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy:', err);
            alert('Failed to copy to clipboard. Please copy manually.');
        });
    }

    closeInviteModal() {
        this.elements.inviteModal.classList.add('hidden');
    }
}

const app = new VideoChat();
