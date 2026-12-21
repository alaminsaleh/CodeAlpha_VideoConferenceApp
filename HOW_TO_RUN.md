# LinkUp (Task 4): kivabe chalaben ar host korben

## 1. Database
Project 1 er MongoDB Atlas cluster tai use korun. Shudhu link er database naam bodlan:
`...mongodb.net/linkup`

## 2. Computer e chalan (VS Code)
**Terminal 1 (backend):**
```bash
cd backend
cp .env.example .env     # .env khule MONGO_URI ar JWT_SECRET din
npm install
npm run dev              # "MongoDB connected" dekhabe
```
**Terminal 2 (frontend):**
```bash
cd frontend
cp .env.example .env     # VITE_API_URL=http://localhost:5000
npm install
npm run dev              # http://localhost:5173
```

## 3. Nije nije test korun
1. Register korun, tarpor **Start meeting**.
2. Upore 🔗 button chepe link copy korun.
3. Arekta browser ba **Incognito window** e onno account diye login kore link ta khulun.
4. Video, chat, 📎 file, ✏️ whiteboard ar 🖥️ screen share test korun.

Camera ekta browser e use hole onno browser e camera na-o pete pare. Tokhon mic-only te join korbe, eta shadharon.

## 4. GitHub e push
Repo naam: `CodeAlpha_VideoConferenceApp`
```bash
git init
git add .
git commit -m "LinkUp video conferencing app"
git branch -M main
git remote add origin https://github.com/USERNAME/CodeAlpha_VideoConferenceApp.git
git push -u origin main
```

## 5. Backend → Render
- Root Directory: `backend`
- Build: `npm install`  ·  Start: `npm start`  ·  Free plan
- Environment: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (prothome `*`)

## 6. Frontend → Vercel
- Import → **frontend** e "Import single project"
- Environment: `VITE_API_URL` = Render er link (Type: **Config**, Secret na)
- Deploy

## 7. Jora lagan
Render e `CLIENT_URL` = Vercel er link → Save.

## Mone rakhben
- Ek meeting e shorbochcho **6 jon**.
- Kichu network (office, mobile data) e direct connection block thake. Tokhon TURN server lage: `frontend/.env` e `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` din.
- Camera ar screen share shudhu **https** ba **localhost** e kaj kore. Vercel https dey, tai live e kono somossa nai.
