# Christmas Village — Stage 2

This stage adds the Vite website skeleton, Supabase client connection and organizer page. The organizer can choose 3–50 participants, create a game through `cv_create_game`, and copy the invitation link.

## 1. Get the two Supabase values
In Supabase open **Project Settings → API** (or **Connect** and find API keys). Copy:
- **Project URL**
- **Publishable key** (or legacy **anon/public** key)

Never use the `service_role` or secret key in this website.

## 2. Add your local settings
Unzip the project. In the root folder (next to `package.json`) create a file named `.env`. Copy the contents of `.env.example` and replace the placeholders:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_KEY
```

Keep `.env` private. It is excluded from Git by `.gitignore`. Do not send the keys in chat.

## 3. Run locally
Install Node.js LTS, open a terminal in the project folder and run:

```bash
npm install
npm run dev
```

Open the local address printed by Vite (usually `http://localhost:5173`).

## 4. Test
Choose the number of participants and click **Create Christmas Village**. A game invitation link should appear.

## Current stage boundary
This is only the stage-2 organizer skeleton. Participant registration, live house occupancy, the full responsive shelf layout, drawing and secret letters are later stages. The small houses shown are visual placeholders, not actual participant slots.

## GitHub
Create a new repository, for example `christmas-village`, and upload the project files. Do not upload `.env` or `node_modules`.
