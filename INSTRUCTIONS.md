# Registre de Caisse - Technical Documentation & Self-Hosting Guide

## Table of Contents
1. [Tech Stack Overview](#tech-stack-overview)
2. [Dependencies & Versions](#dependencies--versions)
3. [System Requirements](#system-requirements)
4. [Self-Hosting Walkthrough](#self-hosting-walkthrough)

---

## Tech Stack Overview

### Architecture
**Monorepo Full-Stack Application** with unified development and production builds.

- **Frontend**: React 18 with TypeScript, Vite
- **Backend**: Express.js with Node.js
- **Database**: PostgreSQL with Drizzle ORM
- **Real-time**: WebSocket support for live updates
- **Styling**: Tailwind CSS with Shadcn UI components
- **State Management**: TanStack Query (React Query) for data fetching

### Core Technologies
| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend Framework** | React 18.3.1 | UI rendering |
| **Frontend Build** | Vite 7.3.1 | Fast bundling & HMR |
| **Backend Framework** | Express 5.2.1 | REST API server |
| **Database** | PostgreSQL | Data persistence |
| **ORM** | Drizzle 0.39.3 | Type-safe database access |
| **Runtime** | Node.js ≥20.11.0 | Server runtime |
| **Language** | TypeScript 5.6.3 | Type safety |
| **Real-time** | WebSocket (ws 8.19.0) | Live connections |
| **Styling** | Tailwind CSS 3.4.19 | Utility-first CSS |
| **UI Components** | Shadcn UI (via Radix UI) | Pre-built components |
| **Authentication** | bcrypt 6.0.0 + Sessions | User security |

---

## Dependencies & Versions

### Production Dependencies

#### React & UI (Frontend)
- `react`: 18.3.1 - Core React library
- `react-dom`: 18.3.1 - React DOM rendering
- `react-hook-form`: 7.55.0 - Form state management
- `@hookform/resolvers`: 3.10.0 - Form validation integration

#### Radix UI Components (Shadcn UI Base)
- `@radix-ui/react-accordion`: 1.2.4
- `@radix-ui/react-alert-dialog`: 1.1.7
- `@radix-ui/react-aspect-ratio`: 1.1.3
- `@radix-ui/react-avatar`: 1.1.4
- `@radix-ui/react-checkbox`: 1.1.5
- `@radix-ui/react-collapsible`: 1.1.4
- `@radix-ui/react-context-menu`: 2.2.7
- `@radix-ui/react-dialog`: 1.1.7
- `@radix-ui/react-dropdown-menu`: 2.1.7
- `@radix-ui/react-hover-card`: 1.1.7
- `@radix-ui/react-label`: 2.1.3
- `@radix-ui/react-menubar`: 1.1.7
- `@radix-ui/react-navigation-menu`: 1.2.6
- `@radix-ui/react-popover`: 1.1.7
- `@radix-ui/react-progress`: 1.1.3
- `@radix-ui/react-radio-group`: 1.2.4
- `@radix-ui/react-scroll-area`: 1.2.4
- `@radix-ui/react-select`: 2.1.7
- `@radix-ui/react-separator`: 1.1.3
- `@radix-ui/react-slider`: 1.2.4
- `@radix-ui/react-slot`: 1.2.0
- `@radix-ui/react-switch`: 1.1.4
- `@radix-ui/react-tabs`: 1.1.4
- `@radix-ui/react-toast`: 1.2.7
- `@radix-ui/react-toggle`: 1.1.3
- `@radix-ui/react-toggle-group`: 1.1.3
- `@radix-ui/react-tooltip`: 1.2.0

#### Data & Styling (Frontend)
- `tailwindcss-animate`: 1.0.7 - Tailwind CSS animations
- `tailwind-merge`: 2.6.0 - Merge Tailwind classes safely
- `tw-animate-css`: 1.2.5 - CSS animation helpers
- `class-variance-authority`: 0.7.1 - CSS class variants
- `clsx`: 2.1.1 - Conditional CSS classes
- `lucide-react`: 0.453.0 - Icon library
- `framer-motion`: 11.13.1 - Animation library
- `recharts`: 2.15.2 - Chart/visualization library
- `date-fns`: 3.6.0 - Date utilities
- `embla-carousel-react`: 8.6.0 - Carousel component
- `react-resizable-panels`: 2.1.7 - Resizable panel layout
- `react-day-picker`: 8.10.1 - Date picker
- `cmdk`: 1.1.1 - Command palette
- `input-otp`: 1.4.2 - OTP input component
- `vaul`: 1.1.2 - Drawer component

#### Routing & Data Fetching (Frontend)
- `wouter`: 3.9.0 - Client-side routing
- `@tanstack/react-query`: 5.90.21 - Server state management

#### Backend & Database
- `express`: 5.2.1 - Web framework
- `express-session`: 1.19.0 - Session middleware
- `connect-pg-simple`: 10.0.0 - PostgreSQL session store
- `express-rate-limit`: 8.2.1 - Rate limiting
- `pg`: 8.19.0 - PostgreSQL client
- `drizzle-orm`: 0.39.3 - ORM
- `drizzle-zod`: 0.7.0 - ORM + Zod validation

#### Validation & Security
- `zod`: 3.25.76 - Schema validation
- `zod-validation-error`: 3.4.0 - Better error messages
- `bcrypt`: 6.0.0 - Password hashing

#### WebSocket & Real-time
- `ws`: 8.19.0 - WebSocket library

#### Build & Runtime
- `@jridgewell/trace-mapping`: 0.3.25 - Source map utilities

### Development Dependencies

#### Build Tools
- `vite`: 7.3.1 - Frontend bundler
- `@vitejs/plugin-react`: 4.7.0 - React plugin for Vite
- `esbuild`: 0.25.0 - Server bundler
- `tsx`: 4.21.0 - TypeScript executor for Node

#### Styling Tools
- `tailwindcss`: 3.4.19 - CSS framework
- `@tailwindcss/vite`: 4.1.18 - Tailwind Vite plugin
- `@tailwindcss/typography`: 0.5.15 - Typography plugin
- `postcss`: 8.4.47 - CSS processor
- `autoprefixer`: 10.4.20 - CSS vendor prefixes

#### Database Tools
- `drizzle-kit`: 0.31.9 - ORM migration tools

#### Type Definitions
- `typescript`: 5.6.3 - TypeScript compiler
- `@types/node`: 20.19.27
- `@types/react`: 18.3.11
- `@types/react-dom`: 18.3.1
- `@types/express`: 5.0.0
- `@types/express-session`: 1.18.0
- `@types/bcrypt`: 6.0.0
- `@types/connect-pg-simple`: 7.0.3
- `@types/ws`: 8.5.13

#### Replit Plugins (Development Only)
- `@replit/vite-plugin-cartographer`: 0.4.4
- `@replit/vite-plugin-dev-banner`: 0.1.1
- `@replit/vite-plugin-runtime-error-modal`: 0.0.3

### Optional Dependencies
- `bufferutil`: 4.0.8 - WebSocket buffer optimization

### Special Configuration
- **Node Engine**: ≥20.11.0
- **Package Type**: ES Modules
- **Module Override**: drizzle-kit uses tsx 4.20.4

---

## System Requirements

### Minimum Requirements
- **Node.js**: v20.11.0 or higher
- **PostgreSQL**: v12 or higher
- **RAM**: 512MB minimum
- **Disk Space**: 2GB for dependencies and build artifacts
- **OS**: Linux, macOS, or Windows (with WSL2 recommended)

### Recommended Requirements
- **Node.js**: v20.20.0 or higher (latest in v20 LTS)
- **PostgreSQL**: v15 or higher
- **RAM**: 2GB+
- **CPU**: 2+ cores
- **Disk Space**: 5GB+

---

## Self-Hosting Walkthrough

### Step 1: Prerequisites & Environment Setup

#### 1.1 Install System Dependencies
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install -y curl wget git build-essential postgresql postgresql-contrib

# macOS (using Homebrew)
brew install postgresql node@20 git

# Verify installations
node --version      # Should be ≥20.11.0
npm --version
postgres --version  # Should be ≥12
```

#### 1.2 Install Node.js (if not installed)
```bash
# Using NVM (Node Version Manager) - Recommended
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install 20
nvm use 20
nvm alias default 20

# Verify
node --version
npm --version
```

#### 1.3 Clone or Download the Project
```bash
# Clone from repository
git clone <your-repo-url>
cd registre-de-caisse

# Or download and extract if using archive
unzip registre-de-caisse.zip
cd registre-de-caisse
```

---

### Step 2: Database Setup

#### 2.1 Create PostgreSQL Database
```bash
# Open PostgreSQL prompt
sudo -u postgres psql
# Or on macOS: psql postgres

# Inside PostgreSQL:
CREATE DATABASE registre_de_caisse;
CREATE USER caisse_user WITH PASSWORD 'secure_password_here';
ALTER ROLE caisse_user SET client_encoding TO 'utf8';
ALTER ROLE caisse_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE caisse_user SET default_transaction_deferrable TO on;
GRANT ALL PRIVILEGES ON DATABASE registre_de_caisse TO caisse_user;
\q
```

#### 2.2 Verify Database Connection
```bash
psql -U caisse_user -d registre_de_caisse -h localhost
# Type \q to exit if successful
```

---

### Step 3: Application Setup

#### 3.1 Install Dependencies
```bash
cd /path/to/registre-de-caisse
npm install
# This installs all production and development dependencies from package.json
```

#### 3.2 Configure Environment Variables
```bash
# Create a .env file in the root directory
cat > .env << EOF
# Database Configuration
DATABASE_URL="postgresql://caisse_user:secure_password_here@localhost:5432/registre_de_caisse"

# Session Configuration
SESSION_SECRET="generate_a_random_secret_here_min_32_chars_CHANGE_THIS"

# Server Configuration
PORT=5000
NODE_ENV=production

# Optional: For Replit environments only (remove for self-hosting)
# REPLIT_DEV_DOMAIN=your-domain.replit.dev
EOF
```

**Important Security Notes:**
- Replace `secure_password_here` with a strong database password
- Generate a SESSION_SECRET using: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Never commit `.env` to version control
- Use different secrets for production vs development

#### 3.3 Initialize Database Schema
```bash
# Push the Drizzle ORM schema to PostgreSQL
npm run db:push

# Output should show: "Changes applied" with a checkmark ✓
```

---

### Step 4: Build the Application

#### 4.1 Production Build
```bash
npm run build

# Output will be created in:
# - dist/public/    - Frontend static files
# - dist/index.cjs  - Bundled backend
```

#### 4.2 Verify Build Success
```bash
# Check that build artifacts exist
ls -la dist/
ls -la dist/public/
ls -lh dist/index.cjs

# Expected files:
# - dist/index.cjs (backend bundle, ~2-5MB)
# - dist/public/index.html (frontend)
# - dist/public/assets/ (frontend assets)
```

---

### Step 5: Start the Application

#### 5.1 Development Mode (for testing)
```bash
npm run dev

# Expected output:
# 7:42:57 PM [express] serving on port 5000
# Open browser to: http://localhost:5000
```

#### 5.2 Production Mode (recommended)
```bash
NODE_ENV=production npm start

# Or directly:
node dist/index.cjs

# Expected output:
# 7:42:57 PM [express] serving on port 5000
# Open browser to: http://your-server-ip:5000
```

---

### Step 6: Configure for Public Access (Reverse Proxy)

For hosting on a public server, use a reverse proxy like Nginx or Apache.

#### 6.1 Nginx Configuration Example
```bash
sudo nano /etc/nginx/sites-available/registre-de-caisse
```

```nginx
upstream express_backend {
    server localhost:5000;
}

server {
    listen 80;
    server_name your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL certificates (use Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    client_max_body_size 100M;

    location / {
        proxy_pass http://express_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket support
    location /vite-hmr {
        proxy_pass http://express_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

#### 6.2 Enable and Test Nginx
```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/registre-de-caisse /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx

# Verify
sudo systemctl status nginx
```

#### 6.3 SSL Certificate (Using Let's Encrypt)
```bash
# Install Certbot
sudo apt-get install -y certbot python3-certbot-nginx

# Get certificate
sudo certbot certonly --nginx -d your-domain.com

# Auto-renewal is set up automatically
sudo systemctl status certbot.timer
```

---

### Step 7: Process Management (Production)

Use PM2 or Systemd to keep the application running.

#### 7.1 Using PM2 (Recommended)
```bash
# Install PM2 globally
sudo npm install -g pm2

# Start application
cd /path/to/registre-de-caisse
pm2 start "npm start" --name "registre-de-caisse"

# Save PM2 process list
pm2 save

# Enable startup on reboot
pm2 startup
# Follow the instructions in the output

# View logs
pm2 logs registre-de-caisse

# View status
pm2 status
```

#### 7.2 Using Systemd (Alternative)
```bash
# Create service file
sudo nano /etc/systemd/system/registre-de-caisse.service
```

```ini
[Unit]
Description=Registre de Caisse Application
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/registre-de-caisse
Environment="NODE_ENV=production"
EnvironmentFile=/path/to/registre-de-caisse/.env
ExecStart=/usr/bin/node dist/index.cjs
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=registre-de-caisse

[Install]
WantedBy=multi-user.target
```

```bash
# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable registre-de-caisse
sudo systemctl start registre-de-caisse

# View logs
sudo journalctl -u registre-de-caisse -f

# View status
sudo systemctl status registre-de-caisse
```

---

### Step 8: Backup & Maintenance

#### 8.1 Database Backup
```bash
# Full backup
pg_dump -U caisse_user -d registre_de_caisse > backup_$(date +%Y%m%d_%H%M%S).sql

# Automated daily backup using cron
# Add to crontab: crontab -e
0 2 * * * pg_dump -U caisse_user -d registre_de_caisse > /backups/registre_$(date +\%Y\%m\%d).sql
```

#### 8.2 Database Restore
```bash
psql -U caisse_user -d registre_de_caisse < backup_20240101_000000.sql
```

#### 8.3 Update Application
```bash
cd /path/to/registre-de-caisse

# Pull latest code
git pull origin main

# Install any new dependencies
npm install

# Rebuild
npm run build

# Restart service
pm2 restart registre-de-caisse
# Or: sudo systemctl restart registre-de-caisse
```

---

### Step 9: Monitoring & Troubleshooting

#### 9.1 Check Application Status
```bash
# View process logs
pm2 logs registre-de-caisse
# Or: sudo journalctl -u registre-de-caisse -f

# Check port usage
lsof -i :5000
# Or: netstat -tlnp | grep 5000

# Check database connection
psql -U caisse_user -d registre_de_caisse -c "SELECT NOW();"
```

#### 9.2 Common Issues

**Port 5000 already in use:**
```bash
# Find and kill process
lsof -i :5000
kill -9 <PID>

# Or change PORT in .env and rebuild
```

**Database connection failed:**
```bash
# Verify database is running
sudo systemctl status postgresql

# Check .env DATABASE_URL format
cat .env | grep DATABASE_URL

# Test connection
psql -U caisse_user -d registre_de_caisse -h localhost
```

**Out of disk space:**
```bash
# Check disk usage
df -h

# Clean old logs
sudo journalctl --vacuum=time=7d

# Clean npm cache
npm cache clean --force
```

---

### Step 10: Security Hardening

#### 10.1 Firewall Configuration
```bash
# Allow only necessary ports
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

#### 10.2 Environment Security
```bash
# Set restrictive file permissions
chmod 600 /path/to/registre-de-caisse/.env
chmod 644 /path/to/registre-de-caisse/.env.example

# Ensure only app user can read
sudo chown www-data:www-data /path/to/registre-de-caisse/.env
```

#### 10.3 Database Security
```bash
# Disable PostgreSQL network access from non-localhost
sudo nano /etc/postgresql/*/main/postgresql.conf
# Set: listen_addresses = 'localhost'

# Restart PostgreSQL
sudo systemctl restart postgresql
```

#### 10.4 Application Secrets Rotation
- Rotate SESSION_SECRET every 30-90 days
- Use strong passwords (minimum 16 characters with mixed case, numbers, symbols)
- Never hardcode secrets in code or Docker images

---

## Post-Deployment Checklist

- [ ] Database backups are running automatically
- [ ] SSL certificate is valid and auto-renewing
- [ ] Application logs are being monitored
- [ ] Rate limiting is enabled for API endpoints
- [ ] CORS is configured if needed
- [ ] Environment variables are not exposed in logs
- [ ] Process manager is set to restart on failure
- [ ] Firewall rules are configured correctly
- [ ] Database password meets security requirements
- [ ] SESSION_SECRET is strong and unique

---

## API Endpoints & Features

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user

### Main Features (Protected Routes)
- Dashboard with statistics and real-time data
- Transaction management
- Invoice generation
- Salary tracking
- Parcel management
- Export functionality

---

## Support & Troubleshooting

For detailed troubleshooting, check:
1. Application logs: `pm2 logs` or `journalctl`
2. PostgreSQL logs: `/var/log/postgresql/`
3. Nginx/reverse proxy logs: `/var/log/nginx/`
4. Browser console for frontend errors (F12)

---

## License
MIT - See LICENSE file for details

**Last Updated**: March 27, 2026
**Project Version**: 1.0.0
**Node.js Minimum**: 20.11.0
