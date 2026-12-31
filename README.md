# LinkUp: Real-Time Video Conferencing App (CodeAlpha Task 4)

A video conferencing and collaboration tool that runs in the browser.

**Live demo:** https://linkup-video.vercel.app/

## Features
- **Multi-user video calling** (up to 6 people, WebRTC mesh)
- **Screen sharing** with one click
- **File sharing** in the call (up to 25 MB, sent peer-to-peer)
- **Shared whiteboard** (colours, pen sizes, eraser, clear, save as PNG; people who join later see the drawing)
- **In-call chat** with unread badge
- **Data encryption**: video and audio use DTLS-SRTP, chat and files use encrypted WebRTC data channels (DTLS), passwords are hashed with bcrypt, and HTTPS/WSS in production
- **User authentication** (register / login with JWT); only logged-in users can join meetings
- Lobby to check camera and mic before joining, mute / camera toggles, invite link, recent meetings

## Tech
React (Vite) + Tailwind CSS · Node.js + Express · Socket.io (signaling) · WebRTC · MongoDB (Mongoose)

## How it works
```
Browser A  <── WebRTC (video, audio, chat, files, encrypted) ──>  Browser B
     \                                                            /
      └──── Socket.io: offers, answers, network info, whiteboard ──┘
                         (Express server)
```
The server never sees the video, audio, chat or files. It only helps browsers find each other.

## Folders
```
backend/   Express API + Socket.io (models: User, Room)
frontend/  React app (pages: Home, Login, Register, Room)
```

## API
| Method | Route | Login needed |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | no |
| POST | /api/rooms (new meeting) | yes |
| GET | /api/rooms/mine (recent meetings) | yes |
| GET | /api/rooms/:code (check a meeting) | yes |

## Run locally
Backend: `cd backend && cp .env.example .env && npm install && npm run dev`  
Frontend: `cd frontend && cp .env.example .env && npm install && npm run dev`

Note: some strict networks (some offices, mobile data) block direct connections. For those, add a TURN server in `frontend/.env` (`VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`).
