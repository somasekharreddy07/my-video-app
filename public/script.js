const socket = io();
const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
let localStream;
let peerConnection;
let roomId;

// Standard Google STUN servers to help bypass basic firewalls
const iceServers = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

async function joinRoom() {
    roomId = document.getElementById('roomInput').value;
    if (!roomId) return alert("Please enter a room name");

    // 1. Get access to the Laptop's Camera and Microphone
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localVideo.srcObject = localStream;

    socket.emit('join', roomId);
}

// If the server says someone else joined, we (the first person) start the call
socket.on('user-joined', async () => {
    createPeerConnection();
    
    // Create an "Offer" - technical info about our media formats
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    
    // Send this offer to the other person through the Signaling Server
    socket.emit('signal', { roomId, signal: offer });
});

// Handling incoming signals (Offer, Answer, or ICE Candidates)
socket.on('signal', async (data) => {
    if (!peerConnection) createPeerConnection();

    if (data.signal.type === 'offer') {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.signal));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        socket.emit('signal', { roomId, signal: answer });
    } 
    else if (data.signal.type === 'answer') {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.signal));
    } 
    else if (data.signal.candidate) {
        // ICE Candidates are "network paths" - we add them as they arrive
        await peerConnection.addIceCandidate(new RTCIceCandidate(data.signal));
    }
});

function createPeerConnection() {
    peerConnection = new RTCPeerConnection(iceServers);

    // Push our local camera tracks into the connection
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));

    // When we receive the OTHER person's video stream, show it
    peerConnection.ontrack = (event) => {
        remoteVideo.srcObject = event.streams[0];
    };

    // When the browser finds a network path (ICE candidate), send it to the peer
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('signal', { roomId, signal: event.candidate });
        }
    };
}