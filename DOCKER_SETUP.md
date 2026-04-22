# Docker Setup for Banking Management System

This guide explains how to run the Banking Management System using Docker containers.

## Why Use Docker?

- **Consistent Environment**: Same setup everywhere
- **No Local MySQL Required**: MySQL runs in container
- **Easy Setup**: One command to start everything
- **Database Management**: Includes phpMyAdmin for easy database access
- **Data Persistence**: Database data is saved in Docker volumes

## Quick Start

### Prerequisites
- Docker Desktop installed and running
- Docker Compose installed

### Start the System

1. **Stop any running server** (if you started it earlier):
   ```bash
   # Find and stop the Node.js process
   pkill -f "node server.js"
   ```

2. **Start with Docker Compose**:
   ```bash
   docker-compose up -d
   ```

3. **Wait for initialization** (first time takes 2-3 minutes):
   ```bash
   # Check logs to see when ready
   docker-compose logs -f
   ```

### Access the System

- **Banking System**: http://localhost:3000
- **phpMyAdmin**: http://localhost:8080
  - Username: `root`
  - Password: `root123`
  - Server: `mysql`

### Default Login Credentials
- **Username**: `admin`
- **Password**: `admin123`

## Docker Services

### 1. MySQL Database
- **Container**: `banking_mysql`
- **Version**: MySQL 8.0
- **Database**: `banking_system`
- **Credentials**:
  - Root: `root123`
  - App User: `banking_user` / `banking_pass`
- **Port**: 3306
- **Data Persistence**: Saved in Docker volume `mysql_data`

### 2. Node.js Application
- **Container**: `banking_app`
- **Port**: 3000
- **Environment**: Development
- **Depends On**: MySQL (waits for it to be healthy)

### 3. phpMyAdmin (Optional)
- **Container**: `banking_phpmyadmin`
- **Port**: 8080
- **Purpose**: Database management interface

## Docker Commands

### Start Services
```bash
docker-compose up -d
```

### Stop Services
```bash
docker-compose down
```

### View Logs
```bash
docker-compose logs -f
```

### View Specific Service Logs
```bash
docker-compose logs -f app
docker-compose logs -f mysql
```

### Restart Services
```bash
docker-compose restart
```

### Rebuild Application
```bash
docker-compose up -d --build
```

### Reset Everything
```bash
docker-compose down -v
docker-compose up -d --build
```

## Environment Variables

The Docker setup automatically configures these environment variables:

```env
DB_HOST=mysql
DB_USER=banking_user
DB_PASSWORD=banking_pass
DB_NAME=banking_system
DB_PORT=3306
JWT_SECRET=your_jwt_secret_key_here_change_in_production
JWT_EXPIRES_IN=24h
PORT=3000
NODE_ENV=development
```

## Database Initialization

The database schema is automatically imported when MySQL starts:
- File: `database/schema.sql`
- Location: `/docker-entrypoint-initdb.d/schema.sql` in container
- Runs only on first startup

## Troubleshooting

### 1. Port Conflicts
If ports 3000 or 8080 are already in use:
```bash
# Check what's using the ports
lsof -i :3000
lsof -i :8080

# Stop conflicting services or change ports in docker-compose.yml
```

### 2. Database Connection Issues
```bash
# Check MySQL container status
docker-compose ps mysql

# Check MySQL logs
docker-compose logs mysql

# Restart MySQL
docker-compose restart mysql
```

### 3. Application Not Starting
```bash
# Check application logs
docker-compose logs app

# Rebuild application
docker-compose up -d --build app
```

### 4. Permission Issues
```bash
# Reset permissions on Linux/Mac
sudo chown -R $USER:$USER .
```

### 5. Clean Reset
If something goes wrong, start fresh:
```bash
# Stop and remove everything
docker-compose down -v

# Remove images (optional)
docker system prune -a

# Start fresh
docker-compose up -d --build
```

## Development with Docker

### Hot Reload
The application files are mounted, so changes to:
- `public/` directory files will be reflected immediately
- Node.js files require rebuilding: `docker-compose up -d --build`

### Database Access
Use phpMyAdmin at http://localhost:8080 to:
- View database structure
- Run SQL queries
- Import/export data
- Manage users

### Logs
Monitor real-time logs:
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f app
```

## Production Considerations

For production deployment:

1. **Change Default Passwords**:
   - Update `MYSQL_ROOT_PASSWORD` in docker-compose.yml
   - Update `JWT_SECRET` environment variable

2. **Use Environment File**:
   ```bash
   # Create .env file
   cp .env.example .env.production
   # Update with production values
   docker-compose --env-file .env.production up -d
   ```

3. **Remove phpMyAdmin**:
   - Comment out the phpmyadmin service in docker-compose.yml

4. **Add HTTPS**:
   - Configure reverse proxy (nginx/traefik)
   - Add SSL certificates

5. **Backup Strategy**:
   ```bash
   # Backup database
   docker exec banking_mysql mysqldump -u root -proot123 banking_system > backup.sql
   
   # Restore database
   docker exec -i banking_mysql mysql -u root -proot123 banking_system < backup.sql
   ```

## Benefits of Docker Setup

1. **No Local MySQL Setup Required**
2. **Consistent Development Environment**
3. **Easy Database Management with phpMyAdmin**
4. **Data Persistence Across Restarts**
5. **Simple Deployment**
6. **Isolated from Host System**
7. **Easy Scaling and Load Balancing**

## Migration from Local Setup

If you were running the system locally:

1. **Stop local server**: `pkill -f "node server.js"`
2. **Backup existing data** (if any)
3. **Start Docker setup**: `docker-compose up -d`
4. **Access at same URL**: http://localhost:3000

The Docker setup provides the same functionality with better reliability and easier management.
