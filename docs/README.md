# Agora

Agora is a self-hosted personal productivity platform: plain-text notes, LaTeX notes, a todo list, and music management served by your own backend and editable from a web app or a desktop/mobile client. Fully under your control, running on your own machine or Raspberry Pi.

## Components

| Folder | Description | Stack |
|--------|-------------|-------|
| `AgoraServer/` | REST API and database layer | Kotlin, Ktor (Netty), Exposed, MariaDB/MySQL |
| `web-app/` | Browser frontend (desktop & mobile) | React 19, Vite, Tailwind, Monaco, KaTeX |
| `AgoraFrontend/` | Multiplatform native client | Kotlin Multiplatform / Compose (Desktop/JVM, Android, iOS) |
| `agora_boostrap.sql` | Database bootstrap script | MySQL/MariaDB |
| `scripts/` | Utility scripts for music management | Python 3 |

## Features

- User registration and login, with all data scoped per user
- Plain-text notes: create, update, delete
- LaTeX notes: create, update, list, delete, with a dedicated editor
- Todo list, including an Emacs-oriented export endpoint
- Music library management: import, organize, and play music
  - Import music from YouTube URLs or playlists
  - Create and manage playlists
  - On-device caching for offline playback
  - Music player with queue management
- Multiple clients (web and native) against the same backend
- Responsive web interface: works on desktop, tablet, and mobile
- Run everything on your own machine, Raspberry Pi, or private network
- Optional remote access via Tailscale tunneling

## Architecture

1. `AgoraServer` exposes a REST API (users, notes, LaTeX notes, todos, music) and stores data in MariaDB/MySQL.
2. `web-app` calls the API, proxied by Vite in development or served behind a reverse proxy in production.
3. `AgoraFrontend` calls the API directly over HTTP.
4. Music files are cached locally on each client for offline access.
5. Music can be imported via Python scripts that handle YouTube downloads and playlist management.

## Installation

### Prerequisites

- **JDK 17+** (Java Development Kit)
- **Node.js 18+** and npm
- **MariaDB or MySQL** (5.7+)
- **Python 3.9+** (optional, for music import scripts)

### Quick Start

#### 1. Get the code

```bash
git clone https://github.com/your-username/Agora.git
cd Agora
```

#### 2. Set up the database

```bash
# Start your database service (example for Linux)
sudo systemctl start mariadb

# Create the database
mariadb -u root -p < agora_boostrap.sql

# Create a dedicated DB user (recommended)
mariadb -u root -p <<EOF
CREATE USER 'agora'@'localhost' IDENTIFIED BY 'secure_password_here';
GRANT ALL PRIVILEGES ON AgoraDB.* TO 'agora'@'localhost';
FLUSH PRIVILEGES;
EOF
```

> The `agora_boostrap.sql` script **drops and recreates** `AgoraDB`. Do not run it on a database you want to keep.

#### 3. Configure the server

The server reads configuration from an XML file outside the repository. Create the file at one of these locations (pick one):

- `$HOME/.config/agora/settings.xml`
- `/etc/agora/settings.xml`
- `./settings.xml` (current directory)

You can edit the paths in `AgoraServer/src/main/kotlin/configuration/ReadXMLConfiguration.kt`.

Create your configuration file:

```xml
<Configuration>
  <Database>
    <DBConnectionString>jdbc:mariadb://localhost:3306/AgoraDB</DBConnectionString>
    <DBDriver>org.mariadb.jdbc.Driver</DBDriver>
    <DBUser>agora</DBUser>
    <DBPassword>secure_password_here</DBPassword>
  </Database>
  <Server>
    <Host>0.0.0.0</Host>
    <Port>8080</Port>
  </Server>
</Configuration>
```

> **Never commit this file.** Add it to `.gitignore` to prevent accidents.

#### 4. Start the server

```bash
cd AgoraServer
./gradlew run

# Or build a standalone JAR (recommended for production)
./gradlew shadowJar
java -jar build/libs/AgoraServer.jar
```

#### 5. Set up and run a client

**Web app** (works on desktop, tablet, mobile):

```bash
cd web-app
npm install
npm run dev          # Development mode
npm run build        # Production build in dist/
```

Update `web-app/vite.config.ts` to point to your server:

```typescript
proxy: {
  '/api': 'http://localhost:8080'  // Change to your server address
}
```

**Desktop client** (Kotlin Multiplatform):

```bash
cd AgoraFrontend
./gradlew :composeApp:run
```

Update the server URL in `AgoraFrontend/composeApp/src/commonMain/kotlin/org/example/agora/server/ServerRequests.kt`.

### Installation on Raspberry Pi

Agora runs well on Raspberry Pi (tested on Pi 4 and Pi 5):

#### 1. Install dependencies

```bash
sudo apt update && sudo apt upgrade
sudo apt install openjdk-17-jdk nodejs npm mariadb-server git
sudo systemctl enable --now mariadb
```

#### 2. Clone and configure

Follow steps 1–4 above.

#### 3. Run as a systemd service (recommended)

Create `/etc/systemd/system/agora.service`:

```ini
[Unit]
Description=Agora Server
After=mariadb.service
Wants=mariadb.service

[Service]
Type=simple
User=agora
WorkingDirectory=/home/agora/Agora/AgoraServer
ExecStart=/usr/bin/java -jar build/libs/AgoraServer.jar
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Then enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable agora
sudo systemctl start agora
```

#### 4. Optimize for Raspberry Pi

- Use `export JAVA_OPTS="-Xmx512m"` before running to limit Java memory usage
- For the web app, serve it via a lightweight reverse proxy like `nginx`
- Disable unnecessary features or run them on a schedule

### Remote Access via Tailscale

Access Agora securely from anywhere using **Tailscale**:

#### 1. Install Tailscale

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

#### 2. Find your Tailscale IP

```bash
tailscale ip -4
```

#### 3. Connect from another device

On any device on your Tailscale network, point your client to:

- **Web app**: `http://<tailscale-ip>:8080`
- **Desktop/mobile client**: Configure the backend URL as `http://<tailscale-ip>:8080`

Tailscale encrypts all traffic end-to-end, so there's no need for additional VPN setup.

## Music Management

### Importing Music

Use the Python scripts in `scripts/` to import music from YouTube:

```bash
# Install dependencies
pip install yt-dlp requests

# Search for a song
python scripts/yt_search.py "artist name"

# Download a single song
python scripts/yt_download.py "https://www.youtube.com/watch?v=..."

# Download a playlist
python scripts/yt_playlist.py "https://www.youtube.com/playlist?list=..."
```

Downloaded files are stored in the server's music directory (configurable).

### Music Library

- **Browse**: View all songs, artists, and playlists in the web app or desktop client
- **Create playlists**: Organize music into custom playlists
- **Play music**: Built-in player with queue management, shuffle, and repeat modes
- **Now Playing**: See what's currently playing across all your devices

### Caching Strategy

Music files are cached on each client device:

- **Web app**: Uses browser storage (IndexedDB) for offline playback
- **Desktop/Mobile**: Local filesystem cache managed by the native client
- **Cache invalidation**: Automatic when playlists are updated on the server
- **Storage**: Configure cache size limits in client settings

This allows offline listening and reduces server bandwidth usage.

## Usage

### Quick Start

1. **Start order**: database → server → client
2. **Register**: Create a user account from any client
3. **Home** (`/`): Dashboard with quick access and todo widget

### Web App Navigation

- **Home** (`/`): Overview and todo quick-add
- **Notes** (`/notes`): List, create, and delete plain-text notes
- **Note Editor** (`/notes/editor/:id`): Edit note content (auto-saves)
- **LaTeX Notes** (`/latex`): Create and manage mathematical notes
- **LaTeX Editor** (`/latex/editor/:id`): Live preview with KaTeX
- **Convert** (`/notes/copy-to-latex`): Copy a plain note to LaTeX
- **Music** (`/music`): Browse songs, artists, and playlists
- **Player**: Global player at bottom of web app
- **Playlists** (`/playlists`): Create and edit custom playlists
- **Settings** (`/settings`): User preferences and cache management

### Todo List

- Create, check off, and delete todos
- Emacs integration: `GET /api/todo/emacs` returns todos in a standard format
- Todos sync across all your devices

### Multiple Devices

Point every client at the same server to keep all data in sync:

- Notes, todos, and playlists appear on every device
- Changes are reflected immediately
- Music is cached independently per device (saves storage)

## API Overview

| Area | Endpoints |
|------|-----------|
| **Users** | `GET/POST /api/user`, `GET /api/user/{id}`, `POST /api/login` |
| **Notes** | `GET/POST /api/note`, `GET/DELETE /api/note/{id}`, `POST /api/updateNote` |
| **Content** | `POST /api/content/{id}`, `GET /api/content/{id}` |
| **LaTeX** | `GET /api/latex/list/{userId}`, note endpoints with LaTeX support |
| **Todo** | `GET/POST /api/todo`, `DELETE /api/todo/{id}`, `GET /api/todo/emacs` |
| **Music** | `GET /api/music/songs`, `GET /api/music/playlists`, `POST /api/music/playlist` |

See `AgoraServer/src/main/kotlin/server/ServerConfig.kt` for complete routing.

## Docker

Build and run the server in a container:

```bash
docker build -f AgoraServer/DockerFile -t agora-server .

docker run -d \
  -p 8080:8000 \
  -v /path/to/settings.xml:/etc/agora/settings.xml \
  --name agora agora-server
```

The container expects the configuration file mounted as a volume.

## Security Considerations

- **Database credentials**: Store only in the external XML file, never in code or git history
- **Network**: Use Tailscale or a VPN for remote access; consider HTTPS behind a reverse proxy for untrusted networks
- **Updates**: Keep your JDK, Node.js, MariaDB, and dependencies up to date
- **Passwords**: The server stores passwords as configured; use strong, unique passwords
- **Backups**: Regularly back up your MariaDB database

## Troubleshooting

### Server won't start

- Check that MariaDB is running: `sudo systemctl status mariadb`
- Verify the configuration file path and permissions
- Review server logs for detailed error messages

### Web app can't connect to server

- Confirm the server is running and accessible: `curl http://localhost:8080/api/user`
- Update the proxy URL in `vite.config.ts`
- Check firewall rules if accessing from another machine

### Music not playing

- Verify music files are in the server's music directory
- Check client cache settings in `/settings`
- Restart the server and clear client cache

### Raspberry Pi performance

- Use `JAVA_OPTS="-Xmx512m"` to limit memory
- Disable features you don't need
- Consider adding a second Pi for music downloads/conversions
