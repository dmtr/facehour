# Implementation Checklist: Admin User Authentication

**Feature ID**: 1-admin-auth  
**Plan Reference**: [plan.md](../plan.md)  
**Last Updated**: 2025-12-10

## Phase 1: Database Foundation

### Task 1.1: Set up SQLite database module
- [ ] Create `db.js` file
- [ ] Add better-sqlite3 dependency
- [ ] Initialize database connection
- [ ] Create users table schema
- [ ] Create sessions table schema
- [ ] Add index on users.username
- [ ] Add index on sessions.expires_at
- [ ] Export database connection
- [ ] Test: Database file created on first run
- [ ] Test: Tables created successfully

### Task 1.2: Implement session cleanup mechanism
- [ ] Add cleanup query in `db.js`
- [ ] Set up 60-second interval timer
- [ ] Test: Expired sessions deleted automatically
- [ ] Test: Active sessions not affected

## Phase 2: Authentication Core

### Task 2.1: Create authentication module
- [ ] Create `auth.js` file
- [ ] Add bcryptjs dependency
- [ ] Implement `createUser()` function
- [ ] Implement `verifyUser()` function
- [ ] Implement `createSession()` function with 24-hour expiry
- [ ] Implement `verifySession()` function
- [ ] Implement `deleteSession()` function
- [ ] Set bcrypt cost factor to 10
- [ ] Test: User creation with hashed password
- [ ] Test: Password verification works
- [ ] Test: Session creation returns valid token
- [ ] Test: Session verification checks expiry
- [ ] Test: Session deletion removes from DB

## Phase 3: CLI Tool

### Task 3.1: Create admin user CLI tool
- [ ] Create `create-admin.js` file
- [ ] Add shebang for Node.js execution
- [ ] Implement username prompt
- [ ] Implement hidden password prompt (raw mode)
- [ ] Implement password confirmation prompt
- [ ] Add 6-character minimum validation
- [ ] Add password match validation
- [ ] Add duplicate username error handling
- [ ] Display success message with username
- [ ] Display clear error messages
- [ ] Return exit code 1 on failure
- [ ] Add script to package.json (optional)
- [ ] Test: Creates admin user successfully
- [ ] Test: Rejects short passwords
- [ ] Test: Rejects mismatched passwords
- [ ] Test: Rejects duplicate usernames
- [ ] Test: Password not visible during input

## Phase 4: Server Integration

### Task 4.1: Add login endpoint
- [ ] Add POST /login route to `server.js`
- [ ] Parse username/password from request body
- [ ] Call auth.verifyUser()
- [ ] Create session on successful auth
- [ ] Set session cookie (httpOnly, secure)
- [ ] Return session token in response
- [ ] Return 401 on invalid credentials
- [ ] Use generic error message
- [ ] Test: Valid credentials create session
- [ ] Test: Invalid credentials return 401
- [ ] Test: Session cookie set correctly

### Task 4.2: Add logout endpoint
- [ ] Add POST /logout route to `server.js`
- [ ] Get session ID from cookie/header
- [ ] Call auth.deleteSession()
- [ ] Clear session cookie
- [ ] Return success response
- [ ] Test: Session deleted from database
- [ ] Test: Cookie cleared from client

### Task 4.3: Add authentication middleware
- [ ] Create auth middleware function
- [ ] Extract session token from cookie/header
- [ ] Call auth.verifySession()
- [ ] Check is_admin flag
- [ ] Return 401 if invalid/expired
- [ ] Call next() if valid admin
- [ ] Test: Valid session passes through
- [ ] Test: Invalid session returns 401
- [ ] Test: Expired session returns 401
- [ ] Test: Non-admin users blocked (future)

### Task 4.4: Protect video chat routes
- [ ] Apply middleware to GET / route
- [ ] Apply middleware to static file serving
- [ ] Validate session on WebSocket upgrade
- [ ] Redirect unauthenticated to /login
- [ ] Test: Root requires authentication
- [ ] Test: WebSocket requires authentication
- [ ] Test: Redirect works correctly

## Phase 5: User Interface

### Task 5.1: Create login page
- [ ] Create `login.html` file
- [ ] Add username input field
- [ ] Add password input field
- [ ] Add submit button
- [ ] Add error message container
- [ ] Create `login.css` file
- [ ] Style login form
- [ ] Create `login.js` file
- [ ] Handle form submission
- [ ] Call POST /login endpoint
- [ ] Display error on failure
- [ ] Redirect to / on success
- [ ] Test: Form submits correctly
- [ ] Test: Errors displayed
- [ ] Test: Successful login redirects

### Task 5.2: Add logout button to video chat
- [ ] Add logout button to `index.html`
- [ ] Style button in `styles.css`
- [ ] Add logout handler in `app.js`
- [ ] Call POST /logout endpoint
- [ ] Redirect to /login after logout
- [ ] Test: Logout button visible
- [ ] Test: Logout ends session
- [ ] Test: Redirect works

### Task 5.3: Add session validation on page load
- [ ] Add session check in `app.js`
- [ ] Validate session on page load
- [ ] Redirect to /login if invalid
- [ ] Allow video chat if valid
- [ ] Handle network errors gracefully
- [ ] Test: Valid session allows access
- [ ] Test: Invalid session redirects
- [ ] Test: Expired session redirects

## Phase 6: Testing & Documentation

### Task 6.1: Update README with setup instructions
- [ ] Add "Authentication" section to README.md
- [ ] Document creating first admin user
- [ ] Document login process
- [ ] Document HTTPS requirement for production
- [ ] Document database file location
- [ ] Add database to .gitignore
- [ ] Add security best practices

### Task 6.2: Manual testing checklist
- [ ] Create first admin user via CLI
- [ ] Login with valid credentials
- [ ] Verify video chat access
- [ ] Login with invalid username
- [ ] Login with invalid password
- [ ] Verify access denied without auth
- [ ] Test session persists across page reload
- [ ] Test logout functionality
- [ ] Create second admin user
- [ ] Test duplicate username rejected
- [ ] Test weak password rejected
- [ ] Test password mismatch rejected
- [ ] Test multiple simultaneous sessions
- [ ] Verify passwords not in plaintext (check DB)
- [ ] Verify error messages clear and timely

## Completion Criteria

All tasks marked complete AND:

- [ ] All success criteria from spec validated
- [ ] No plain-text passwords in database
- [ ] Session management working reliably
- [ ] CLI tool creates admin users successfully
- [ ] Login completes in under 10 seconds
- [ ] Error messages appear within 2 seconds
- [ ] Documentation complete and accurate

## Notes

- Update this checklist as tasks are completed
- Mark blockers or issues in comments below each task
- Re-test affected areas when making changes
