# Mini Jira (Angular 19)

A ticket-tracking board built with Angular 19 standalone components and signals.

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18.19+ |
| npm | 9+ |

---

## Quick Start

```bash
cd frontend/mini-jira-angular
npm install
npm start
```

App available at **http://localhost:4200**

> Backend must be running at `http://localhost:8080/api/v1` before starting the frontend.

---

## Production Build

```bash
npm run build
```

Output goes to `dist/mini-jira-angular/browser`.

### Nginx deployment

Copy the build output to your nginx web root and add this config (handles Angular routing + proxies API calls to the backend):

```nginx
server {
    listen 80;
    server_name your-domain.com;

    root /var/www/mini-jira;
    index index.html;

    # Angular routing — fallback to index.html for all non-file routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API calls to Spring Boot backend
    location /api/ {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

> If backend runs on a separate server, change `proxy_pass` to point to its host/IP.

---

## Stack

- Angular 19, standalone components (no NgModules)
- Signals (`signal()`, `computed()`) for state via `TicketStoreService`
- Angular CDK `DragDropModule` for drag-and-drop columns
- Tailwind CSS for styling
- Spring Boot REST API for persistence (JWT auth)

---

## Features

| Feature | Notes |
|---------|-------|
| Kanban board | Drag cards between Backlog / In Progress / Review / Done |
| Multiple projects | Filter by project, week, or assignee |
| Ticket detail | Edit title, description, DoD, assignee, priority, story points, % complete, week, parent/child |
| % Complete | Manual slider on child/standalone tickets; parent shows avg of children (read-only) |
| Week assignment | Tickets must have a week assigned before moving to Done — enforced in drag-drop and ticket detail |
| Week filter | Toolbar dropdown filters the board to a specific work week |
| Audit trail | Full change history per ticket |
| Team panel | Link members to projects; see open ticket counts |
| Velocity panel | Month/week story points chart — open and close months and weeks |
| Project summary | Per-project progress and member breakdown |
| Export | XLSX accomplishment report per developer — filter by project and date range |
| User Management | ADMIN-only panel — create/edit/delete users, set display names, change roles |
| Password | Self-service change password (⚙ button in header); ADMIN can reset any user's password |
| Role guards | VIEWER = read-only; DEVELOPER = create/edit tickets; PM/ADMIN = full access |

---

## Project Structure

```
src/app/
├── admin/
│   └── user-management.component   ADMIN user management panel
├── board/
│   ├── board.component              Kanban columns + drag-and-drop
│   ├── ticket-card.component        Kanban card
│   ├── ticket-detail.component      Slide-over ticket editor
│   ├── ticket-store.service         Signals state + API sync
│   └── new-ticket-modal.component   New ticket form
├── core/
│   ├── auth.service                 JWT auth, role helpers
│   └── ticket-api.service           All HTTP calls to backend
├── export/
│   └── export-panel.component       XLSX export panel
├── project-summary/
│   └── project-summary.component    ADMIN project summary
├── shared/
│   ├── models.ts                    All TypeScript interfaces
│   ├── utils.ts                     Avatar color/initials helpers
│   ├── icon.component               Inline SVG icons
│   └── change-password.component    Change password modal
├── team/
│   └── team-panel.component         Team member management
├── velocity/
│   └── velocity-panel.component     Month/week velocity chart with open/close controls
└── app.component                    Root — header, week filter, routing, panel hosts
```
