# Collaborative Whiteboard Application

Real-time collaborative whiteboard web application developed for Graduation Project (Student ID: 22120862).

## Overview

The application allows multiple users to draw, add shapes with text labels, insert images, write rich text and sticky notes, customize canvas backgrounds, manage boards, and collaborate in real time. It supports both Turkish and English interfaces.

## Features

- **Drawing & Editing:** Pen, marker, highlighter, object eraser, 16+ shapes with inline text labels, connectors/arrows, rich text boxes, and sticky notes.
- **Images & Export:** Image upload (`I`), drag-and-drop and clipboard paste (`Ctrl+V`) with client-side resizing, full-board PNG export (with background pattern), and JSON backup/restore.
- **Real-Time Collaboration:** Live cursors, active user presence, role-based access (`owner`, `editor`, `viewer` / read-only mode), pinned comments (`C`) with replies and resolve status, live room chat drawer, laser pointer (`L`), and follow-user viewport sync.
- **Productivity Tools:** Multi-select copy/paste/duplicate (`Ctrl+C`, `Ctrl+V`, `Ctrl+D`), undo/redo (`Ctrl+Z`, `Ctrl+Y`), element locking and grouping (`Ctrl+G` / `Ctrl+Shift+G`), ready-to-use templates (Kanban, SWOT, Flowchart, Mind Map, Sprint Retrospective), interactive minimap, smart alignment guides, and snap-to-grid.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, Konva (`react-konva`), Tiptap, Zustand, Socket.IO Client
- **Backend:** Node.js, Express, Socket.IO, Mongoose
- **Database:** MongoDB Atlas (with local JSON fallback during development)

## Repository Structure

- `source/` - Application source code (`frontend/`, `backend/`, and dev startup scripts)
- `database/` - MongoDB collection schemas (`schema.json`) and initialization script (`init_mongodb.js`)
- `documents/` - Project reports, diagrams, and documentation

## Setup & Running Locally

1. Install backend dependencies:
   ```bash
   cd source/backend
   npm install
   ```

2. Configure environment variables:
   - Copy `source/backend/.env.example` to `source/backend/.env`
   - Fill in `MONGO_URI` and `JWT_SECRET`

3. Install frontend dependencies:
   ```bash
   cd ../frontend
   npm install
   ```

4. Start both servers from `source/`:
   ```bash
   cd ..
   npm run dev
   ```

- Frontend runs on `http://localhost:3000`
- Backend API & Socket.IO server runs on `http://localhost:5000`
