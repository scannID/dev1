# Quick Deployment Guide - Scanny

## 🚀 Fastest Way to Deploy (VPS Method)

This guide will get your app running on a VPS in under 30 minutes.

---

## Prerequisites

- A VPS with at least 4GB RAM (Recommended: Hetzner, Contabo, DigitalOcean)
- Domain name (e.g., `kodte.com`)
- SSH access to your server

---

## Step 1: Prepare Your Server (5 minutes)

```bash
# SSH into your server
ssh root@your-server-ip

# Update system
apt update && apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh

# Install Docker Compose V2
apt-get install docker-compose-plugin

# Verify installation
docker --version
docker compose version

# Create app directory
mkdir -p /opt/scanny
```

---

## Step 2: Upload Your Code (2 minutes)

**From your local machine:**

```bash
# Navigate to your project
cd C:\Users\Alsek\Desktop\scanny

# Upload to server (excludes heavy files)
scp -r -C \
  --exclude='node_modules' \
  --exclude='target' \
  --exclude='.git' \
  --exclude='backend/data' \
  ./* root@your-server-ip:/opt/scanny/
```

*Alternative: Use Git*
```bash
# On server
cd /opt/scanny
git clone https://github.com/your-username/scanny.git .
```

---

## Step 3: Configure Environment (5 minutes)

```bash
# On server
cd /opt/scanny

# Create production environment file
nano .env.production
```

**Paste this (replace values):**

```env
# PostgreSQL - Use strong passwords
POSTGRES_DB=scanny_prod
POSTGRES_USER=scanny
POSTGRES_PASSWORD=CHANGE_ME_STRONG_PASSWORD_1234

# Redis - Use strong password
REDIS_PASSWORD=CHANGE_ME_STRONG_PASSWORD_5678

# Keycloak Admin
KEYCLOAK_ADMIN_USERNAME=admin
KEYCLOAK_ADMIN_PASSWORD=CHANGE_ME_STRONG_PASSWORD_9012
KEYCLOAK_REALM=scanny

# Backend Client (get this after Keycloak setup)
KEYCLOAK_BACKEND_CLIENT_SECRET=will-set-later

# Resource Limits (for 8GB VPS)
API_MEM_LIMIT=768m
POSTGRES_MEM_LIMIT=1280m
REDIS_MEM_LIMIT=192m
KEYCLOAK_MEM_LIMIT=1280m
UI_MEM_LIMIT=192m

# Java Settings (3 API instances, limit each)
JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=75.0 -Xms256m -Xmx512m
HIKARI_MAX_POOL_SIZE=10

# Optional Features
WHATSAPP_ENABLED=false
SCANNY_HSTS_ENABLED=true
```

Save (`Ctrl+X`, then `Y`, then `Enter`)

---

## Step 4: Configure DNS (5 minutes)

Go to your domain registrar (e.g., Namecheap, GoDaddy, Cloudflare) and add these A records:

| Hostname | Type | Value (IP Address) |
|----------|------|-------------------|
| @ | A | your-server-ip |
| www | A | your-server-ip |
| admin | A | your-server-ip |
| api | A | your-server-ip |
| auth | A | your-server-ip |

**Wait 5-10 minutes for DNS propagation.**

---

## Step 5: Update Caddyfile (3 minutes)

```bash
# On server
nano /opt/scanny/deploy/Caddyfile
```

**Replace all instances of `kodte.com` with your domain:**

```
# Example: If your domain is example.com
:%s/kodte.com/example.com/g
```

Then save.

---

## Step 6: Build & Start (10 minutes)

```bash
# On server
cd /opt/scanny

# Build all Docker images (takes 5-10 mins)
docker compose -f docker-compose.prod.yml build

# Start all services
docker compose -f docker-compose.prod.yml up -d

# Check status
docker compose -f docker-compose.prod.yml ps

# Watch logs
docker compose -f docker-compose.prod.yml logs -f
```

**Wait for all services to be healthy (2-3 minutes).**

---

## Step 7: Configure Keycloak (5 minutes)

1. **Access Keycloak Admin Console:**
   - Visit: `https://auth.your-domain.com`
   - Login with credentials from `.env.production`

2. **Create Realm:**
   - Click dropdown (top-left) → "Create Realm"
   - Name: `scanny`
   - Click "Create"

3. **Create Backend Client:**
   - Go to `Clients` → "Create client"
   - **Client ID**: `scanny-backend`
   - **Client Protocol**: `openid-connect`
   - Click "Next"
   - **Client authentication**: ON
   - **Authorization**: OFF
   - **Authentication flow**: Enable "Service accounts roles"
   - Click "Save"
   - Go to `Credentials` tab → Copy the `Client Secret`

4. **Update Backend Config:**
   ```bash
   # On server
   nano /opt/scanny/.env.production
   
   # Add the secret:
   KEYCLOAK_BACKEND_CLIENT_SECRET=paste-the-secret-here
   
   # Restart backend
   docker compose -f docker-compose.prod.yml restart api-1 api-2 api-3
   ```

5. **Create Frontend Clients:**

   **For Merchant App:**
   - `Clients` → "Create client"
   - **Client ID**: `scanny-client`
   - **Client Protocol**: `openid-connect`
   - Click "Next"
   - **Client authentication**: OFF (public client)
   - Click "Save"
   - Settings tab:
     - **Valid redirect URIs**: `https://your-domain.com/*`
     - **Web origins**: `https://your-domain.com`
   - Click "Save"

   **For Admin App:**
   - `Clients` → "Create client"
   - **Client ID**: `scanny-admin`
   - Repeat same steps but use `https://admin.your-domain.com/*`

6. **Create Admin User:**
   - Go to `Users` → "Create new user"
   - **Username**: `admin`
   - **Email**: your-email@example.com
   - Click "Create"
   - Go to `Credentials` tab:
     - Set password
     - **Temporary**: OFF
   - Go to `Role mapping` tab:
     - Assign `realm-admin` role

---

## Step 8: Verify Deployment (2 minutes)

**Check all endpoints:**

1. **Merchant App**: https://your-domain.com
2. **Admin Console**: https://admin.your-domain.com
3. **API Health**: https://api.your-domain.com/health
4. **Keycloak**: https://auth.your-domain.com

**Check logs:**
```bash
# Backend logs
docker compose -f docker-compose.prod.yml logs -f api-1

# All services status
docker compose -f docker-compose.prod.yml ps
```

All services should show "healthy" status.

---

## 🎉 You're Done!

Your app is now running at:
- **Customer/Merchant**: https://your-domain.com
- **Admin Dashboard**: https://admin.your-domain.com
- **API**: https://api.your-domain.com

---

## 🔧 Common Commands

**View logs:**
```bash
docker compose -f docker-compose.prod.yml logs -f [service-name]
# Services: api-1, api-2, api-3, merchant, admin, postgres, redis, keycloak
```

**Restart a service:**
```bash
docker compose -f docker-compose.prod.yml restart api-1
```

**Stop everything:**
```bash
docker compose -f docker-compose.prod.yml down
```

**Start everything:**
```bash
docker compose -f docker-compose.prod.yml up -d
```

**Update after code changes:**
```bash
# Upload new code (from local machine)
scp -r backend/src root@your-server-ip:/opt/scanny/backend/

# Rebuild and restart (on server)
cd /opt/scanny
docker compose -f docker-compose.prod.yml build api-1
docker compose -f docker-compose.prod.yml up -d
```

**Database backup:**
```bash
docker compose -f docker-compose.prod.yml exec postgres pg_dump -U scanny scanny_prod > backup.sql
```

**Database restore:**
```bash
cat backup.sql | docker compose -f docker-compose.prod.yml exec -T postgres psql -U scanny scanny_prod
```

---

## 🐛 Troubleshooting

### Services won't start
```bash
# Check Docker resources
docker stats

# Check logs for errors
docker compose -f docker-compose.prod.yml logs

# Restart everything
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d
```

### SSL certificates not working
- Wait 2-3 minutes for Caddy to get certificates
- Check DNS is pointing to your server: `nslookup your-domain.com`
- Check Caddy logs: `docker compose -f docker-compose.prod.yml logs caddy`

### Backend can't connect to Keycloak
- Check Keycloak is healthy: `docker compose -f docker-compose.prod.yml ps keycloak`
- Verify `KEYCLOAK_BACKEND_CLIENT_SECRET` in `.env.production`
- Restart backend: `docker compose -f docker-compose.prod.yml restart api-1 api-2 api-3`

### Out of memory
```bash
# Check memory usage
free -h
docker stats

# Reduce API instances from 3 to 2 (edit docker-compose.prod.yml)
# Or reduce memory limits in .env.production
```

### Can't access admin console
- Check DNS: `nslookup admin.your-domain.com`
- Check admin container: `docker compose -f docker-compose.prod.yml logs admin`
- Check Caddy routing: `docker compose -f docker-compose.prod.yml logs caddy`

---

## 📊 Monitoring

**Check health of all services:**
```bash
curl https://your-domain.com/health
curl https://admin.your-domain.com/
curl https://api.your-domain.com/health
```

**Check resource usage:**
```bash
docker stats
htop  # or top
```

**Setup uptime monitoring:**
- Use [UptimeRobot](https://uptimerobot.com) (free)
- Monitor: https://your-domain.com and https://api.your-domain.com/health

---

## 🔐 Security Checklist

- [x] Changed all default passwords in `.env.production`
- [x] HTTPS enabled (Caddy does this)
- [x] Firewall configured (only ports 80, 443, 22 open)
- [x] SSH key authentication (disable password login)
- [x] Regular backups scheduled
- [x] Monitoring setup

**Configure firewall:**
```bash
# Allow SSH, HTTP, HTTPS
ufw allow 22
ufw allow 80
ufw allow 443
ufw enable
```

---

## 🚀 Next Steps

1. **Setup backups**: Schedule daily PostgreSQL backups
2. **Monitoring**: Install Netdata or Grafana
3. **CI/CD**: Setup GitHub Actions for automatic deployments
4. **CDN**: Add Cloudflare for faster static asset delivery
5. **Email**: Configure SMTP for notifications
6. **WhatsApp**: Enable WhatsApp API integration

---

## 💰 Cost Breakdown (Monthly)

**VPS Deployment:**
- **Hetzner CX21** (2 vCPU, 4GB RAM): €4.90 (~$5)
- **Hetzner CPX31** (4 vCPU, 8GB RAM): €13.90 (~$15)
- **Domain**: ~$12/year (~$1/month)
- **Total**: **$6-16/month**

**Cloud Deployment (DigitalOcean):**
- **App Platform** (Basic): $12/month
- **PostgreSQL** (1GB): $15/month
- **Redis**: $15/month
- **Total**: **~$42/month**

**Recommendation**: Start with Hetzner VPS ($15/month) → Scale to Cloud later if needed.

---

## 📞 Support

If you encounter issues:
1. Check logs: `docker compose logs [service]`
2. Restart services: `docker compose restart [service]`
3. Check GitHub issues
4. Review ARCHITECTURE.md for detailed explanations
