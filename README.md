# My Todo App

A professional, mobile-first to-do list powered by Supabase.

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Supabase
Edit `supabase.config.js` and replace the placeholder values with your credentials from:  
**Supabase Dashboard → Settings → API**

### 3. Create the database table
In **Supabase → SQL Editor**, run:
```sql
create table todos (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  completed boolean default false,
  created_at timestamptz default now(),
  priority text default 'normal'
);
```

### 4. Run locally
```bash
npm run dev
```
Then open the URL shown (usually http://localhost:5173) on your phone by connecting to the same Wi-Fi and using your computer's local IP address.

### 5. Build for production
```bash
npm run build
```
Upload the `dist/` folder to Vercel, Netlify, or any static host.

## Git Workflow (working from multiple PCs)

```bash
# Start of session — always pull first
git pull

# After making changes
git add .
git commit -m "Describe what you changed"
git push
```

## Deploying to Vercel (recommended for mobile access anywhere)
1. Go to vercel.com → New Project → Import your GitHub repo
2. Click Deploy — it's automatic!
3. Your app will be live at a public URL you can bookmark on your phone.
