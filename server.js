// Import necessary modules
const express = require('express');
const app = express();
const http = require('http').Server(app);
const io = require('socket.io')(http);

// Serve the 'public' folder so the browser can see index.html and script.js
app.use(express.static('public'));

io.on('connection', (socket) => {
    console.log('User connected with ID:', socket.id);

    // When a user joins a specific room
    socket.on('join', (roomId) => {
        const roomSize = io.sockets.adapter.rooms.get(roomId)?.size || 0;

        if (roomSize < 2) { // Limit to 1-on-1 for the MVP
            socket.join(roomId);
            console.log(`User ${socket.id} joined room: ${roomId}`);
            
            // Tell the OTHER person in the room that someone joined
            socket.to(roomId).emit('user-joined');
        } else {
            socket.emit('full', roomId); // Room is full
        }
    });

    // This is the core "Relay" logic. 
    // It takes WebRTC data (Offers/Answers/ICE Candidates) from one person 
    // and sends it directly to the other person in the room.
    socket.on('signal', (data) => {
        // data.roomId identifies which room to send the signal to
        socket.to(data.roomId).emit('signal', {
            from: socket.id,
            signal: data.signal
        });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
});

const PORT = 3000;
http.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
});