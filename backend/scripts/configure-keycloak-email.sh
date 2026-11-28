#!/bin/bash
# Script to configure Keycloak email settings via Admin REST API
# This automates the email configuration that would normally be done manually in the Admin Console

set -e

# Configuration
KEYCLOAK_URL="${KEYCLOAK_SERVER_URL:-http://localhost:8080}"
REALM="${KEYCLOAK_REALM:-scanny}"
ADMIN_USERNAME="${KEYCLOAK_ADMIN_USERNAME:-admin}"
ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:-admin}"

# SMTP Configuration (override via environment variables)
SMTP_HOST="${MAIL_HOST:-localhost}"
SMTP_PORT="${MAIL_PORT:-1025}"
SMTP_FROM="${MAIL_FROM:-noreply@scanny.app}"
SMTP_FROM_DISPLAY_NAME="${MAIL_FROM_DISPLAY_NAME:-Scanny}"
SMTP_USERNAME="${MAIL_USERNAME:-}"
SMTP_PASSWORD="${MAIL_PASSWORD:-}"
SMTP_SSL="${MAIL_SMTP_SSL:-false}"
SMTP_STARTTLS="${MAIL_SMTP_STARTTLS:-false}"
SMTP_AUTH="${MAIL_SMTP_AUTH:-false}"

echo "================================================"
echo "Keycloak Email Configuration Script"
echo "================================================"
echo "Keycloak URL: $KEYCLOAK_URL"
echo "Realm: $REALM"
echo "SMTP Host: $SMTP_HOST:$SMTP_PORT"
echo "From: $SMTP_FROM_DISPLAY_NAME <$SMTP_FROM>"
echo "================================================"

# Get admin access token
echo "🔐 Authenticating with Keycloak..."
TOKEN_RESPONSE=$(curl -s -X POST "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=$ADMIN_USERNAME" \
  -d "password=$ADMIN_PASSWORD" \
  -d "grant_type=password" \
  -d "client_id=admin-cli")

ACCESS_TOKEN=$(echo "$TOKEN_RESPONSE" | grep -o '"access_token":"[^"]*' | sed 's/"access_token":"//')

if [ -z "$ACCESS_TOKEN" ]; then
  echo "❌ Failed to authenticate with Keycloak"
  echo "Response: $TOKEN_RESPONSE"
  exit 1
fi

echo "✅ Authentication successful"

# Get current realm configuration
echo "📥 Fetching current realm configuration..."
REALM_CONFIG=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json")

# Update realm with email configuration
echo "📧 Configuring email settings..."

# Build SMTP config JSON
SMTP_CONFIG=$(cat <<EOF
{
  "smtpServer": {
    "host": "$SMTP_HOST",
    "port": "$SMTP_PORT",
    "from": "$SMTP_FROM",
    "fromDisplayName": "$SMTP_FROM_DISPLAY_NAME",
    "replyTo": "",
    "replyToDisplayName": "",
    "envelopeFrom": "",
    "ssl": "$SMTP_SSL",
    "starttls": "$SMTP_STARTTLS",
    "auth": "$SMTP_AUTH"
EOF
)

# Add authentication if enabled
if [ "$SMTP_AUTH" = "true" ] && [ -n "$SMTP_USERNAME" ]; then
  SMTP_CONFIG="$SMTP_CONFIG,
    \"user\": \"$SMTP_USERNAME\",
    \"password\": \"$SMTP_PASSWORD\""
fi

SMTP_CONFIG="$SMTP_CONFIG
  },
  \"emailTheme\": \"scanny\",
  \"verifyEmail\": true,
  \"loginWithEmailAllowed\": true,
  \"duplicateEmailsAllowed\": false
}"

# Update realm
UPDATE_RESPONSE=$(curl -s -w "\n%{http_code}" -X PUT "$KEYCLOAK_URL/admin/realms/$REALM" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "$SMTP_CONFIG")

HTTP_CODE=$(echo "$UPDATE_RESPONSE" | tail -n1)

if [ "$HTTP_CODE" -eq 204 ]; then
  echo "✅ Email configuration updated successfully"
else
  echo "❌ Failed to update email configuration (HTTP $HTTP_CODE)"
  echo "Response: $UPDATE_RESPONSE"
  exit 1
fi

# Enable email event listeners
echo "📨 Configuring email event listeners..."

EVENT_CONFIG=$(cat <<EOF
{
  "eventsEnabled": true,
  "eventsExpiration": 2592000,
  "eventsListeners": ["jboss-logging", "email"],
  "enabledEventTypes": [
    "LOGIN_ERROR",
    "UPDATE_PASSWORD",
    "REMOVE_TOTP",
    "UPDATE_TOTP",
    "SEND_RESET_PASSWORD",
    "SEND_VERIFY_EMAIL"
  ],
  "adminEventsEnabled": true,
  "adminEventsDetailsEnabled": true
}
EOF
)

curl -s -X PUT "$KEYCLOAK_URL/admin/realms/$REALM/events/config" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "$EVENT_CONFIG" > /dev/null

echo "✅ Event listeners configured"

# Test email configuration (optional)
echo ""
read -p "🧪 Would you like to send a test email? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
  read -p "Enter email address to send test to: " TEST_EMAIL
  
  echo "📤 Sending test email to $TEST_EMAIL..."
  
  # Create a temporary test user
  TEST_USER_ID=$(curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM/users" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"username\": \"test-$(date +%s)\",
      \"email\": \"$TEST_EMAIL\",
      \"enabled\": true,
      \"emailVerified\": false
    }" -D - | grep -i location | sed 's/.*\///' | tr -d '\r\n')
  
  if [ -n "$TEST_USER_ID" ]; then
    # Send test email
    curl -s -X PUT "$KEYCLOAK_URL/admin/realms/$REALM/users/$TEST_USER_ID/send-verify-email" \
      -H "Authorization: Bearer $ACCESS_TOKEN" > /dev/null
    
    echo "✅ Test email sent! Check $TEST_EMAIL"
    
    # Clean up test user
    curl -s -X DELETE "$KEYCLOAK_URL/admin/realms/$REALM/users/$TEST_USER_ID" \
      -H "Authorization: Bearer $ACCESS_TOKEN" > /dev/null
  else
    echo "❌ Failed to create test user"
  fi
fi

echo ""
echo "================================================"
echo "✨ Keycloak email configuration complete!"
echo "================================================"
echo ""
echo "Next steps:"
echo "1. Restart Keycloak to apply theme changes"
echo "2. Test by registering a new merchant"
echo "3. Check MailHog at http://localhost:8025 (dev)"
echo "4. Review logs: backend/keycloak-26.0.7/data/log/keycloak.log"
echo ""
