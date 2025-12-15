#!/usr/bin/env node

const readline = require('readline');
const auth = require('./auth');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(query) {
    return new Promise(resolve => rl.question(query, resolve));
}

function hiddenQuestion(query) {
    return new Promise(resolve => {
        process.stdout.write(query);
        process.stdin.setRawMode(true);
        process.stdin.resume();
        process.stdin.setEncoding('utf8');
        
        let password = '';
        
        const onData = (char) => {
            if (char === '\n' || char === '\r' || char === '\u0004') {
                process.stdin.setRawMode(false);
                process.stdin.pause();
                process.stdin.removeListener('data', onData);
                process.stdout.write('\n');
                resolve(password);
            } else if (char === '\u0003') {
                process.exit();
            } else if (char === '\u007f' || char === '\b') {
                if (password.length > 0) {
                    password = password.slice(0, -1);
                    process.stdout.write('\b \b');
                }
            } else {
                password += char;
                process.stdout.write('*');
            }
        };
        
        process.stdin.on('data', onData);
    });
}

async function main() {
    console.log('=== FaceHour Admin User Creation ===\n');
    
    try {
        const username = await question('Enter admin username: ');
        
        if (!username || username.trim().length === 0) {
            console.error('Error: Username cannot be empty');
            process.exit(1);
        }
        
        const password = await hiddenQuestion('Enter password: ');
        
        if (!password || password.length < 6) {
            console.error('Error: Password must be at least 6 characters long');
            process.exit(1);
        }
        
        const confirmPassword = await hiddenQuestion('Confirm password: ');
        
        if (password !== confirmPassword) {
            console.error('Error: Passwords do not match');
            process.exit(1);
        }
        
        const user = auth.createUser(username.trim(), password, true);
        console.log(`\n✓ Admin user "${user.username}" created successfully!`);
        process.exit(0);
        
    } catch (error) {
        console.error(`\nError: ${error.message}`);
        process.exit(1);
    } finally {
        rl.close();
    }
}

main();
