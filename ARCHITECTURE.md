# Scanny Architecture & Deployment Guide

## 📋 Table of Contents
1. [System Overview](#system-overview)
2. [Application Components](#application-components)
3. [Dependencies & Tech Stack](#dependencies--tech-stack)
4. [Deployment Architecture](#deployment-architecture)
5. [Hosting Options](#hosting-options)
6. [Building & Packaging](#building--packaging)
7. [Environment Configuration](#environment-configuration)

---

## 🏗️ System Overview

Scanny is a **monorepo** containing multiple applications:

```
scanny/
├── backend/              # Spring Boot API (Java 21)
├── src/                  # Merchant/Customer frontend (React + Vite)
├── admin-console/        # Admin dashboard (React + Vite)
├── og-server/           # SSR server for social previews (Node.js)
├── keycloak-theme/      # Custom Keycloak theme
└── docker-compose.yml   # Local development infrastructure
```

**Architecture Pattern**: Microservices with separate frontends
- **Backend**: RESTful API + WebSocket
- **Frontends**: SPAs (Single Page Applications)
- **Authentication**: Keycloak (OAuth2 + JWT)
- **Database**: PostgreSQL
- **Cache**: Redis
- **Reverse Proxy**: Caddy (production) / Nginx (containers)

---

## 🧩 Application Components

### 1. **Backend API** (`backend/`)
**Technology**: Spring Boot 3.4.1 + Java 21

**Purpose**: Core business logic, REST API, WebSocket notifications

**Key Features**:
- Multi-tenant QR ordering system
- Property rental management
- Accounting & invoicing
- Payment processing (MTN, Airtel Money)
- EFRIS integration (Uganda tax system)
- WhatsApp notifications

**Runs on**: Port 4000

**Database**: PostgreSQL (multi-schema: public, accounting)

**Build Output**: `target/scanny-backend-0.1.0.jar` (executable JAR, ~100MB)

---

### 2. **Merchant Frontend** (`src/`)
**Technology**: React 19 + Vite + TypeScript

**Purpose**: Main customer-facing app for merchants and customers

**Key Features**:
- QR code menu scanning
- Online ordering
- Ticket purchasing
- Property rental tenant portal
- Merchant dashboard

**Runs on**: Port 5173 (dev) / 3000 (production via og-server)

**Build Output**: `dist/` (static HTML/CSS/JS, ~5MB)

---

### 3. **Admin Console** (`admin-console/`)
**Technology**: React 19 + Vite + TypeScript

**Purpose**: Platform administration interface

**Key Features**:
- User management
- Merchant onboarding
- System metrics & analytics
- Property management
- Broadcast notifications

**Runs on**: Port 5174 (dev) / 80 (production via nginx)

**Build Output**: `admin-console/dist/` (static HTML/CSS/JS, ~3MB)

---

### 4. **OG Server** (`og-server/`)
**Technology**: Node.js + Express

**Purpose**: Server-side rendering for social media previews (OpenGraph)

**Why Needed**: Crawlers (Facebook, Twitter, WhatsApp) need server-rendered HTML with meta tags

**Runs on**: Port 3000

**Build Output**: Node.js server + merchant frontend dist

---

### 5. **Keycloak** (External)
**Technology**: Keycloak 26.0.7

**Purpose**: Authentication & authorization (SSO)

**Runs on**: Port 8080

**Database**: PostgreSQL (separate `keycloak` schema)

---

### 6. **Infrastructure Services**
- **PostgreSQL 16**: Primary database
- **Redis 7**: Session cache, rate limiting, real-time features
- **Caddy**: Reverse proxy with automatic HTTPS
- **Adminer**: Database GUI (dev only)

---

## 📦 Dependencies & Tech Stack

### Backend Dependencies (Java/Maven)
```xml
Spring Boot 3.4.1
├── Spring Web (REST API)
├── Spring Security + OAuth2 (Keycloak integration)
├── Spring Data JPA (Database ORM)
├── Spring WebSocket (Real-time notifications)
├── Spring Mail (Email notifications)
├── Flyway (Database migrations)
├── PostgreSQL Driver
├── Redis (Caching)
├── Keycloak Admin Client
├── Apache PDFBox (PDF generation)
├── Google ZXing (QR code generation)
├── Caffeine (In-memory cache)
└── H2 Database (Dev/testing)
```

**Build Tool**: Maven 3.9+  
**Java Version**: 21+

### Frontend Dependencies (React)
```json
React 19
├── React Router (Navigation)
├── Tailwind CSS 4 (Styling)
├── Lucide React (Icons)
├── Recharts (Charts/graphs)
├── Keycloak-js (Authentication)
├── Sonner (Toast notifications)
├── React Konva (Canvas manipulation)
├── date-fns (Date utilities)
├── QR Code libraries (jsqr, qrcode, qr-code-styling)
└── Radix UI (Accessible components)
```

**Build Tool**: Vite 8  
**Package Manager**: npm

### OG Server Dependencies (Node.js)
```json
Express (Web server)
├── Helmet (Security headers)
└── Static file serving
```

**Node Version**: 22+

---

## 🚀 Deployment Architecture

### Production Setup (docker-compose.prod.yml)

```
                    Internet
                       │
                       ↓
        ┌──────────────────────────┐
        │  Caddy (Reverse Proxy)   │
        │  - HTTPS termination      │
        │  - Load balancing         │
        └──────────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        │                             │
        ↓                             ↓
┌───────────────┐           ┌────────────────┐
│  Admin Console │          │  OG Server     │
│  (Nginx:80)    │          │  (Node:3000)   │
│  admin.kodte.com │        │  kodte.com     │
└───────────────┘           └────────────────┘
                                     │
                    ┌────────────────┴─────────────┐
                    │                              │
                    ↓                              ↓
        ┌─────────────────────┐       ┌─────────────────────┐
        │  API Cluster (3x)   │       │  Keycloak           │
        │  - api-1:4000       │       │  - 8080             │
        │  - api-2:4000       │       │  - auth.kodte.com   │
        │  - api-3:4000       │       └─────────────────────┘
        └─────────────────────┘                 │
                    │                            │
        ┌───────────┴───────────┐    ┌──────────┴──────────┐
        ↓                       ↓    ↓                     ↓
┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│  PostgreSQL  │      │    Redis     │      │  Volumes     │
│  (Port 5432) │      │  (Port 6379) │      │  - caddy     │
└──────────────┘      └──────────────┘      │  - postgres  │
                                             │  - redis     │
                                             └──────────────┘
```

### Request Flow

1. **User visits `kodte.com`**
   - Caddy → OG Server → Serves React merchant app
   - If crawler: OG Server fetches data from API and renders HTML

2. **User visits `admin.kodte.com`**
   - Caddy → Admin Console (Nginx) → Serves React admin app

3. **API calls from frontend**
   - Browser → Caddy → API Load Balancer (api-1, api-2, api-3)
   - API → PostgreSQL/Redis

4. **Authentication**
   - Frontend → Keycloak → Returns JWT token
   - Frontend → API (with JWT) → Validates against Keycloak

---

## 🌐 Hosting Options

### Option 1: **Cloud Platforms** (Recommended for Production)

#### **AWS (Amazon Web Services)**
**Services**:
- **ECS Fargate** or **EKS**: Run Docker containers
- **RDS PostgreSQL**: Managed database
- **ElastiCache Redis**: Managed Redis
- **ALB**: Application Load Balancer
- **Route 53**: DNS
- **ACM**: SSL certificates
- **S3 + CloudFront**: Static assets (optional)

**Monthly Cost Estimate**: $150-500 (depending on traffic)

**Pros**: Auto-scaling, managed services, high reliability
**Cons**: Complex, expensive for small projects

---

#### **Google Cloud Platform (GCP)**
**Services**:
- **Cloud Run**: Serverless containers (easiest)
- **GKE**: Kubernetes (for complex setups)
- **Cloud SQL PostgreSQL**: Managed database
- **Memorystore Redis**: Managed Redis
- **Cloud Load Balancer**: Load balancing
- **Cloud DNS**: DNS

**Monthly Cost Estimate**: $120-450

**Pros**: Simple with Cloud Run, good free tier
**Cons**: Learning curve for GKE

---

#### **Azure**
**Services**:
- **Azure Container Instances** or **AKS**: Containers
- **Azure Database for PostgreSQL**: Managed DB
- **Azure Cache for Redis**: Managed Redis
- **Application Gateway**: Load balancer
- **Azure DNS**: DNS

**Monthly Cost Estimate**: $140-500

**Pros**: Good Microsoft integration
**Cons**: Interface can be confusing

---

#### **DigitalOcean** (Best for Small-Medium Projects)
**Services**:
- **App Platform**: PaaS (like Heroku)
- **Managed PostgreSQL**: Database
- **Managed Redis**: Cache
- **Load Balancers**: Built-in
- **Spaces + CDN**: Static assets

**Monthly Cost Estimate**: $50-200

**Pros**: Simple, affordable, good documentation
**Cons**: Less features than AWS/GCP

---

### Option 2: **VPS (Virtual Private Server)** - Current Setup

#### **Contabo** (Your current choice)
**Specs**: 8GB RAM VPS (~€5-10/month)

**Setup**:
1. Install Docker + Docker Compose
2. Upload code
3. Run `docker-compose -f docker-compose.prod.yml up -d`
4. Configure DNS A records

**Pros**: Very cheap, full control
**Cons**: Manual scaling, you manage everything, single point of failure

**Other VPS Providers**:
- **Hetzner**: €4-20/month (Germany, great performance)
- **Linode/Akamai**: $5-100/month
- **Vultr**: $5-80/month
- **OVH**: €3-50/month

---

### Option 3: **Serverless** (For Heavy Traffic)

#### **Vercel** (Frontends only)
- Deploy React apps with zero config
- Edge CDN, automatic HTTPS
- Cannot run Spring Boot backend

**Use case**: Deploy `src/` and `admin-console/` to Vercel, host backend elsewhere

---

#### **Railway.app / Render.com**
- PaaS like Heroku
- Deploy from Git
- PostgreSQL + Redis included
- $5-50/month

**Pros**: Zero DevOps, easy deploys
**Cons**: Less control, can get expensive

---

## 🔨 Building & Packaging

### Building the Backend

```bash
cd backend
mvn clean package -DskipTests

# Output: target/scanny-backend-0.1.0.jar
```

**To run standalone**:
```bash
java -jar target/scanny-backend-0.1.0.jar
```

**Docker image**:
```bash
cd backend
docker build -t scanny-backend:latest .
```

---

### Building the Merchant Frontend

```bash
# From root
npm ci
npm run build

# Output: dist/
```

**Docker image (with OG server)**:
```bash
docker build -t scanny-merchant:latest -f Dockerfile .
```

---

### Building the Admin Console

```bash
cd admin-console
npm ci
npm run build

# Output: admin-console/dist/
```

**Docker image**:
```bash
cd admin-console
docker build -t scanny-admin:latest .
```

---

### Building All (Production)

```bash
# From root
docker-compose -f docker-compose.prod.yml build
```

This builds:
- 3x API instances (from same image)
- Merchant frontend + OG server
- Admin console

---

## ⚙️ Environment Configuration

### Local Development (.env.local)
```env
# PostgreSQL
POSTGRES_DB=scanny
POSTGRES_USER=scanny
POSTGRES_PASSWORD=scanny-local
POSTGRES_PORT=5432

# Redis
REDIS_PASSWORD=scanny-local
REDIS_PORT=6379

# Keycloak
KEYCLOAK_PORT=8080
KEYCLOAK_ADMIN_USERNAME=admin
KEYCLOAK_ADMIN_PASSWORD=admin
```

### Production (.env.production)
```env
# Required - PostgreSQL
POSTGRES_DB=scanny_prod
POSTGRES_USER=scanny
POSTGRES_PASSWORD=<strong-random-password>

# Required - Redis
REDIS_PASSWORD=<strong-random-password>

# Required - Keycloak
KEYCLOAK_ADMIN_USERNAME=admin
KEYCLOAK_ADMIN_PASSWORD=<strong-random-password>
KEYCLOAK_REALM=scanny
KEYCLOAK_BACKEND_CLIENT_SECRET=<from-keycloak-admin>

# Optional - Resource Limits
API_MEM_LIMIT=768m
POSTGRES_MEM_LIMIT=1280m
REDIS_MEM_LIMIT=192m
KEYCLOAK_MEM_LIMIT=1280m
UI_MEM_LIMIT=192m

# Optional - Java Tuning
JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=75.0 -Xms256m -Xmx512m
HIKARI_MAX_POOL_SIZE=10
HIKARI_MIN_IDLE=2

# Optional - Features
WHATSAPP_ENABLED=false
SCANNY_HSTS_ENABLED=true
RATE_LIMIT_FAIL_CLOSED=true
```

---

## 🚦 Deployment Steps

### Option A: VPS Deployment (Contabo/Hetzner)

**1. Prepare VPS**
```bash
# SSH into server
ssh root@your-server-ip

# Install Docker
curl -fsSL https://get.docker.com | sh

# Install Docker Compose
apt-get install docker-compose-plugin
```

**2. Upload Code**
```bash
# From local machine
rsync -avz --exclude 'node_modules' --exclude 'target' \
  ./ root@your-server-ip:/opt/scanny/
```

**3. Configure Environment**
```bash
# On server
cd /opt/scanny
nano .env.production  # Set all required variables
```

**4. Build & Deploy**
```bash
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d
```

**5. Configure DNS**
- Point `kodte.com` to server IP
- Point `admin.kodte.com` to server IP
- Point `auth.kodte.com` to server IP
- Point `api.kodte.com` to server IP

**6. SSL Certificates**
Caddy handles this automatically via Let's Encrypt.

---

### Option B: Cloud Deployment (DigitalOcean App Platform)

**1. Create Databases**
- PostgreSQL managed database
- Redis managed database

**2. Push Docker Images**
```bash
docker tag scanny-backend:latest registry.digitalocean.com/your-registry/scanny-backend:latest
docker push registry.digitalocean.com/your-registry/scanny-backend:latest

docker tag scanny-merchant:latest registry.digitalocean.com/your-registry/scanny-merchant:latest
docker push registry.digitalocean.com/your-registry/scanny-merchant:latest

docker tag scanny-admin:latest registry.digitalocean.com/your-registry/scanny-admin:latest
docker push registry.digitalocean.com/your-registry/scanny-admin:latest
```

**3. Create Apps**
- Backend API (3 instances, load balanced)
- Merchant frontend
- Admin console

**4. Configure environment variables** in DigitalOcean UI

**5. Set up custom domains** and SSL

---

### Option C: AWS ECS Deployment

**1. Push to ECR (Elastic Container Registry)**
```bash
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin your-account.dkr.ecr.us-east-1.amazonaws.com

docker tag scanny-backend:latest your-account.dkr.ecr.us-east-1.amazonaws.com/scanny-backend:latest
docker push your-account.dkr.ecr.us-east-1.amazonaws.com/scanny-backend:latest
```

**2. Create RDS PostgreSQL & ElastiCache Redis**

**3. Create ECS Cluster & Task Definitions**

**4. Create Application Load Balancer**

**5. Create ECS Services** (backend: 3 tasks, frontends: 1 each)

**6. Configure Route 53** for DNS

**7. Use ACM** for SSL certificates

---

## 📊 Resource Requirements

### Minimum (Dev/Testing)
- **CPU**: 2 cores
- **RAM**: 4GB
- **Storage**: 20GB
- **Cost**: $5-10/month (Contabo, Hetzner)

### Production (Small - 100 concurrent users)
- **CPU**: 4 cores
- **RAM**: 8GB
- **Storage**: 50GB SSD
- **Bandwidth**: 1TB/month
- **Cost**: $10-50/month (VPS) or $150-300/month (Cloud)

### Production (Medium - 500 concurrent users)
- **CPU**: 8 cores
- **RAM**: 16GB
- **Storage**: 100GB SSD
- **Bandwidth**: 3TB/month
- **Cost**: $50-100/month (VPS) or $300-800/month (Cloud)

### Production (Large - 2000+ concurrent users)
- **Auto-scaling cloud setup required**
- **Multiple availability zones**
- **CDN for static assets**
- **Cost**: $500-2000+/month

---

## 🔐 Security Checklist

- [ ] Use strong passwords for PostgreSQL, Redis, Keycloak
- [ ] Enable HTTPS (Caddy does this automatically)
- [ ] Set `SCANNY_HSTS_ENABLED=true`
- [ ] Configure firewall (allow only 80, 443, SSH)
- [ ] Keep secrets in `.env` files (never commit)
- [ ] Enable rate limiting (`RATE_LIMIT_FAIL_CLOSED=true`)
- [ ] Regularly update Docker images
- [ ] Set up database backups
- [ ] Configure Redis password
- [ ] Use JWT token expiration
- [ ] Enable CORS only for trusted domains

---

## 📈 Monitoring & Logs

### Logs
```bash
# View all logs
docker-compose -f docker-compose.prod.yml logs -f

# Backend logs
docker-compose -f docker-compose.prod.yml logs -f api-1

# Frontend logs
docker-compose -f docker-compose.prod.yml logs -f merchant
```

### Health Checks
- Backend: `http://your-domain/api/health`
- Caddy: Check container health
- PostgreSQL: `pg_isready`
- Redis: `redis-cli ping`

### Recommended Monitoring Tools
- **Uptime monitoring**: UptimeRobot (free)
- **Application Performance**: Sentry.io (errors)
- **Server monitoring**: Netdata (free, open-source)
- **Logs**: ELK stack or Grafana Loki

---

## 🔄 CI/CD Pipeline Recommendation

### Using GitHub Actions

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Build Backend
        run: cd backend && mvn package -DskipTests
      
      - name: Build Frontend
        run: npm ci && npm run build
      
      - name: Build Admin
        run: cd admin-console && npm ci && npm run build
      
      - name: Deploy to Server
        uses: appleboy/scp-action@master
        with:
          host: ${{ secrets.SERVER_IP }}
          username: root
          key: ${{ secrets.SSH_KEY }}
          source: "."
          target: "/opt/scanny"
      
      - name: Restart Containers
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.SERVER_IP }}
          username: root
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /opt/scanny
            docker-compose -f docker-compose.prod.yml pull
            docker-compose -f docker-compose.prod.yml up -d --build
```

---

## 🎯 Recommended Hosting for Your Use Case

Based on your setup, I recommend:

### **For Startup/Testing** (Cheapest)
→ **Hetzner Cloud VPS** (€4/month)
- Deploy with docker-compose.prod.yml
- Simple, cheap, good performance
- Located in Germany (good for Europe/Africa)

### **For Production** (Best Balance)
→ **DigitalOcean App Platform** ($50-150/month)
- Managed PostgreSQL + Redis
- Easy scaling
- Automatic deployments from Git
- Good documentation

### **For Enterprise** (Most Reliable)
→ **AWS ECS + RDS** ($200-500/month)
- Auto-scaling
- Multiple availability zones
- Highest uptime
- Enterprise support

---

## 📝 Summary

**Your application is composed of:**
1. **Backend**: Java Spring Boot (heavyweight, needs ~512MB RAM)
2. **Merchant Frontend**: React SPA (lightweight, ~100MB RAM)
3. **Admin Console**: React SPA (lightweight, ~100MB RAM)
4. **OG Server**: Node.js (lightweight, ~50MB RAM)
5. **Keycloak**: Authentication (heavyweight, ~768MB RAM)
6. **PostgreSQL**: Database (medium, ~512MB RAM)
7. **Redis**: Cache (lightweight, ~128MB RAM)

**Total minimum RAM needed**: ~2.5GB (tight), comfortable with 4-8GB

**Deployment complexity**: Medium
- VPS: You manage everything (cheapest)
- Cloud PaaS: Managed services (balanced)
- Enterprise cloud: Fully managed (expensive)

**Next steps**:
1. Choose hosting provider
2. Configure `.env.production` with real credentials
3. Build Docker images
4. Deploy infrastructure (PostgreSQL, Redis)
5. Deploy applications
6. Configure DNS
7. Test & monitor
