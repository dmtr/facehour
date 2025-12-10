# Implementation Plan: Admin User Authentication

**Feature ID**: 1-admin-auth  
**Planning Date**: 2025-12-10  
**Spec Reference**: [spec.md](spec.md)

## Implementation Overview

This plan breaks down the admin authentication feature into sequential, testable tasks. The implementation follows a bottom-up approach: database layer → authentication logic → CLI tool → server integration → UI components.

## Task Breakdown

### Phase 1: Database Foundation

**Task 1.1: Set up SQLite database module**
- **Requirement**: REQ-3.1
- **Description**: Create database initialization module with schema setup
- **Files to create/modify**:
  - `db.js` - Database initialization and schema
- **Acceptance**:
  - Database file created on first run
  - Users table with columns: id, username, password_hash, is_admin, created_at
  - Sessions table with columns: id, user_id, created_at, expires_at
  - Indexes on username and expires_at
  - Module exports database connection
- **Dependencies**: None
- **Estimated effort**: Small

**Task 1.2: Implement session cleanup mechanism**
- **Requirement**: REQ-3.3
- **Description**: Add background process to delete expired sessions
- **Files to create/modify**:
  - `db.js` - Add cleanup interval
- **Acceptance**:
  - Expired sessions removed every 60 seconds
  - Cleanup query executes automatically
  - No manual intervention required
- **Dependencies**: Task 1.1
- **Estimated effort**: Small

### Phase 2: Authentication Core

**Task 2.1: Create authentication module**
- **Requirement**: REQ-1.2, REQ-3.2
- **Description**: Build auth module with user creation and verification
- **Files to create/modify**:
  - `auth.js` - Authentication functions
- **Acceptance**:
  - Function to create user with bcrypt-hashed password
  - Function to verify username/password
  - Function to create session with 24-hour expiration
  - Function to verify session validity
  - Function to delete session
  - Bcrypt cost factor of 10 or higher
- **Dependencies**: Task 1.1
- **Estimated effort**: Medium

### Phase 3: CLI Tool

**Task 3.1: Create admin user CLI tool**
- **Requirement**: REQ-2.1, REQ-2.2, REQ-2.3, REQ-2.4
- **Description**: Build command-line interface for admin creation
- **Files to create/modify**:
  - `create-admin.js` - CLI tool script
  - `package.json` - Add CLI script entry
- **Acceptance**:
  - Executable from terminal with `node create-admin.js`
  - Prompts for username and password
  - Password input hidden (asterisks shown)
  - Password confirmation required
  - Minimum 6 character password enforced
  - Duplicate username rejected with error
  - Success/failure messages displayed
  - Non-zero exit code on errors
- **Dependencies**: Task 2.1
- **Estimated effort**: Medium

### Phase 4: Server Integration

**Task 4.1: Add login endpoint**
- **Requirement**: REQ-1.2
- **Description**: Add HTTP endpoint for authentication
- **Files to create/modify**:
  - `server.js` - Add login route handler
- **Acceptance**:
  - POST /login endpoint accepts username/password
  - Returns session token on success
  - Returns 401 on authentication failure
  - Sets session cookie (httpOnly, secure in production)
  - Error messages don't reveal username existence
- **Dependencies**: Task 2.1
- **Estimated effort**: Medium

**Task 4.2: Add logout endpoint**
- **Requirement**: REQ-1.5
- **Description**: Add HTTP endpoint for session termination
- **Files to create/modify**:
  - `server.js` - Add logout route handler
- **Acceptance**:
  - POST /logout endpoint available
  - Deletes session from database
  - Clears session cookie
  - Returns success response
- **Dependencies**: Task 4.1
- **Estimated effort**: Small

**Task 4.3: Add authentication middleware**
- **Requirement**: REQ-1.3
- **Description**: Protect routes with authentication check
- **Files to create/modify**:
  - `server.js` - Add middleware function
- **Acceptance**:
  - Middleware validates session token
  - Checks admin flag from database
  - Rejects requests with expired/invalid sessions
  - Allows authenticated admin requests to proceed
  - Returns 401 for unauthenticated requests
- **Dependencies**: Task 4.1
- **Estimated effort**: Small

**Task 4.4: Protect video chat routes**
- **Requirement**: REQ-1.3
- **Description**: Apply auth middleware to video chat endpoints
- **Files to create/modify**:
  - `server.js` - Apply middleware to routes
- **Acceptance**:
  - GET / (index.html) requires authentication
  - WebSocket connections require valid session
  - Unauthenticated requests redirected to login
  - All video chat features blocked without auth
- **Dependencies**: Task 4.3
- **Estimated effort**: Small

### Phase 5: User Interface

**Task 5.1: Create login page**
- **Requirement**: REQ-1.1
- **Description**: Build login UI with form
- **Files to create/modify**:
  - `login.html` - Login page markup
  - `login.css` - Login page styles
  - `login.js` - Login form handling
- **Acceptance**:
  - Username input field
  - Password input field (type=password)
  - Submit button
  - Error message display area
  - Form submits to /login endpoint
  - Shows error on authentication failure
  - Redirects to video chat on success
- **Dependencies**: Task 4.1
- **Estimated effort**: Medium

**Task 5.2: Add logout button to video chat**
- **Requirement**: REQ-1.5
- **Description**: Add logout functionality to main interface
- **Files to create/modify**:
  - `index.html` - Add logout button
  - `styles.css` - Style logout button
  - `app.js` - Add logout handler
- **Acceptance**:
  - Logout button visible in video chat UI
  - Clicking button calls /logout endpoint
  - Redirects to login page after logout
  - Session cleared from client
- **Dependencies**: Task 4.2, Task 5.1
- **Estimated effort**: Small

**Task 5.3: Add session validation on page load**
- **Requirement**: REQ-1.4
- **Description**: Check session validity when loading video chat
- **Files to create/modify**:
  - `app.js` - Add session check
- **Acceptance**:
  - Validates session on page load
  - Redirects to login if session invalid/expired
  - Allows video chat access if session valid
  - Handles session expiry gracefully
- **Dependencies**: Task 4.3, Task 5.1
- **Estimated effort**: Small

### Phase 6: Testing & Documentation

**Task 6.1: Update README with setup instructions**
- **Requirement**: N/A (Documentation)
- **Description**: Document admin creation and login process
- **Files to create/modify**:
  - `README.md` - Add authentication section
- **Acceptance**:
  - Instructions for creating first admin user
  - Instructions for logging in
  - Security notes about HTTPS requirement
  - Database file location documented
- **Dependencies**: All previous tasks
- **Estimated effort**: Small

**Task 6.2: Manual testing checklist**
- **Requirement**: All requirements
- **Description**: Test complete authentication flow
- **Test cases**:
  - Create admin user via CLI
  - Login with valid credentials
  - Login with invalid credentials
  - Access video chat while authenticated
  - Access video chat without authentication
  - Session expires after 24 hours
  - Logout terminates session
  - Multiple simultaneous sessions work
  - Duplicate username rejected
  - Weak password rejected
- **Dependencies**: All previous tasks
- **Estimated effort**: Medium

## Implementation Order

```
Phase 1: Database Foundation (Tasks 1.1, 1.2)
    ↓
Phase 2: Authentication Core (Task 2.1)
    ↓
Phase 3: CLI Tool (Task 3.1)
    ↓
Phase 4: Server Integration (Tasks 4.1 → 4.2 → 4.3 → 4.4)
    ↓
Phase 5: User Interface (Tasks 5.1 → 5.2 → 5.3)
    ↓
Phase 6: Testing & Documentation (Tasks 6.1, 6.2)
```

## Risk Assessment

### Technical Risks

**Risk 1: Session storage in SQLite**
- **Impact**: Medium
- **Mitigation**: SQLite is sufficient for single-server deployment; document scaling considerations for future

**Risk 2: WebSocket authentication**
- **Impact**: Medium
- **Mitigation**: Pass session token via WebSocket connection upgrade; validate before accepting connection

**Risk 3: Password reset not implemented**
- **Impact**: Low
- **Mitigation**: Admins locked out must have server access to create new account; document in README

### Implementation Risks

**Risk 1: Breaking existing functionality**
- **Impact**: High
- **Mitigation**: Test video chat still works after authentication added; keep old routes temporarily during migration

**Risk 2: CLI tool password input on Windows**
- **Impact**: Low
- **Mitigation**: Use readline with raw mode; test on multiple platforms; document platform-specific behavior

## Validation Checklist

After implementation, verify these success criteria from the spec:

- [ ] **Security**: 100% of video chat access requires valid admin authentication
- [ ] **Usability**: Admins can log in and access video chat within 10 seconds
- [ ] **Reliability**: Session management maintains state correctly with 99.9% accuracy
- [ ] **Tool Efficiency**: CLI tool creates admin accounts in under 30 seconds
- [ ] **Data Protection**: Zero plain-text passwords stored in database
- [ ] **Session Longevity**: Authenticated sessions remain valid for full 24-hour period
- [ ] **Error Clarity**: Login failures provide clear feedback within 2 seconds

## Notes

- Database file (`facehour.db`) should be added to `.gitignore`
- Consider adding database backup instructions to README
- Session cleanup interval (60s) can be adjusted based on traffic patterns
- Future enhancement: Add admin user management UI
